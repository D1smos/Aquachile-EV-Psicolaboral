import { dbCandidatos, dbEntrevistas } from '../config/baseDatos.js';
import { ESTADOS_PROCESO } from '../domain/constantes.js';
import { resolverEvaluadorEmail } from './kanban.service.js';

export const DIAS_SLA = 7;

const DIA_MS = 24 * 60 * 60 * 1000;

const normalizar = (valor) =>
  String(valor ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const esFinal = (estado) =>
  estado === ESTADOS_PROCESO.APROBADO || estado === ESTADOS_PROCESO.RECHAZADO;

const limiteSuperior = (hasta) =>
  hasta && String(hasta).length === 10 ? `${hasta}T23:59:59.999Z` : hasta;

const dentroDeRango = (fecha, desde, hasta) => {
  const valor = String(fecha ?? '');
  if (desde && valor < String(desde)) {
    return false;
  }
  if (hasta && valor > limiteSuperior(hasta)) {
    return false;
  }
  return true;
};

const evaluadorDe = (candidato) => String(candidato.evaluadoPor ?? '').trim() || 'Sin asignar';

export const resumenJefatura = async ({
  evaluadorId = null,
  estado = null,
  desde = null,
  hasta = null,
} = {}) => {
  const emailFiltro = evaluadorId ? await resolverEvaluadorEmail(evaluadorId) : null;
  const estadoFiltro = estado ? normalizar(estado).trim() : '';
  const candidatos = await dbCandidatos.listarTodos();

  const filtrados = candidatos.filter((candidato) => {
    if (!dentroDeRango(candidato.fechaPostulacion, desde, hasta)) {
      return false;
    }
    if (emailFiltro && String(candidato.evaluadoPor ?? '').toLowerCase() !== emailFiltro) {
      return false;
    }
    if (estadoFiltro && normalizar(candidato.estado).trim() !== estadoFiltro) {
      return false;
    }
    return true;
  });

  const ids = new Set(filtrados.map((candidato) => candidato.id));
  const entrevistas = await dbEntrevistas.listar({ desde, hasta: limiteSuperior(hasta) });
  const entrevistasFiltradas = entrevistas.filter((entrevista) => {
    if (!ids.has(String(entrevista.candidatoId))) {
      return false;
    }
    if (emailFiltro && String(entrevista.evaluadorEmail ?? '').toLowerCase() !== emailFiltro) {
      return false;
    }
    return true;
  });

  const ahora = Date.now();
  const casosAtrasados = [];
  const carga = new Map();

  for (const candidato of filtrados) {
    const evaluador = evaluadorDe(candidato);
    if (!carga.has(evaluador)) {
      carga.set(evaluador, { evaluador, total: 0, pendientes: 0, enProceso: 0, finalizadas: 0 });
    }
    const fila = carga.get(evaluador);
    fila.total += 1;
    if (candidato.estado === ESTADOS_PROCESO.PENDIENTE) {
      fila.pendientes += 1;
    } else if (candidato.estado === ESTADOS_PROCESO.EN_PROCESO) {
      fila.enProceso += 1;
    } else if (esFinal(candidato.estado)) {
      fila.finalizadas += 1;
    }

    if (esFinal(candidato.estado)) {
      continue;
    }
    const fechaPostulacion = new Date(candidato.fechaPostulacion);
    if (Number.isNaN(fechaPostulacion.getTime())) {
      continue;
    }
    const fechaLimite = new Date(fechaPostulacion.getTime() + DIAS_SLA * DIA_MS);
    const diasAtraso = Math.floor((ahora - fechaLimite.getTime()) / DIA_MS);
    if (diasAtraso <= 0) {
      continue;
    }
    casosAtrasados.push({
      id: candidato.id,
      folio: candidato.folio,
      candidato: candidato.nombre,
      oferta: candidato.cargo,
      evaluador,
      estado: candidato.estado,
      fechaPostulacion: candidato.fechaPostulacion,
      fechaLimite: fechaLimite.toISOString(),
      diasAtraso,
    });
  }

  casosAtrasados.sort((a, b) => b.diasAtraso - a.diasAtraso);

  const totales = {
    postulaciones: filtrados.length,
    solicitudesPendientes: filtrados.filter(
      (candidato) => candidato.estado === ESTADOS_PROCESO.PENDIENTE,
    ).length,
    entrevistasAgendadas: entrevistasFiltradas.filter(
      (entrevista) => entrevista.estado === 'programada',
    ).length,
    procesosEnCurso: filtrados.filter(
      (candidato) => candidato.estado === ESTADOS_PROCESO.EN_PROCESO,
    ).length,
    evaluacionesFinalizadas: filtrados.filter(
      (candidato) => esFinal(candidato.estado) || candidato.puntaje !== null,
    ).length,
    casosAtrasados: casosAtrasados.length,
  };

  return {
    generadoEn: new Date().toISOString(),
    filtros: {
      evaluadorId: evaluadorId ?? null,
      evaluadorEmail: emailFiltro,
      estado: estado ?? null,
      desde: desde ?? null,
      hasta: hasta ?? null,
    },
    totales,
    cargaPorEvaluador: [...carga.values()].sort((a, b) => b.total - a.total),
    casosAtrasados,
  };
};
