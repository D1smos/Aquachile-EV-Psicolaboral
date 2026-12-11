import { dbCandidatos, dbHistorial, dbUsuarios } from '../config/baseDatos.js';
import {
  ESTADOS_KANBAN,
  ESTADOS_PROCESO,
  LISTA_ESTADOS_KANBAN,
} from '../domain/constantes.js';
import { ErrorHttp, noEncontrado } from '../utils/ErrorHttp.js';
import {
  notificarAsignacionEvaluador,
  notificarAvanceProceso,
} from './notificacion.service.js';

const normalizar = (valor) =>
  String(valor ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export const estadoKanbanDesdeProceso = (estado) => {
  if (estado === ESTADOS_PROCESO.APROBADO || estado === ESTADOS_PROCESO.RECHAZADO) {
    return ESTADOS_KANBAN.FINALIZADA;
  }
  if (estado === ESTADOS_PROCESO.EN_PROCESO) {
    return ESTADOS_KANBAN.EN_PROCESO;
  }
  return ESTADOS_KANBAN.PENDIENTE;
};

export const derivarEstadoKanban = (candidato, historial = []) => {
  const desdeProceso = estadoKanbanDesdeProceso(candidato?.estado);
  if (desdeProceso === ESTADOS_KANBAN.FINALIZADA) {
    return ESTADOS_KANBAN.FINALIZADA;
  }
  const eventosKanban = historial.filter((evento) =>
    LISTA_ESTADOS_KANBAN.includes(evento.etapaNueva),
  );
  const ultimo = eventosKanban[eventosKanban.length - 1];
  if (ultimo?.etapaNueva === ESTADOS_KANBAN.FINALIZADA) {
    return ESTADOS_KANBAN.FINALIZADA;
  }
  return desdeProceso;
};

export const resolverEvaluadorEmail = async (evaluadorId) => {
  const valor = String(evaluadorId ?? '').trim();
  if (!valor) {
    return null;
  }
  if (valor.includes('@')) {
    return valor.toLowerCase();
  }
  const usuario = await dbUsuarios.obtenerPorId(valor);
  if (!usuario?.email) {
    throw new ErrorHttp('El evaluador indicado no existe', 400, [
      { campo: 'evaluadorId', mensaje: 'Usa el correo o el identificador de un evaluador válido' },
    ]);
  }
  return String(usuario.email).trim().toLowerCase();
};

const construirTarjeta = (candidato, historial) => {
  const estado = derivarEstadoKanban(candidato, historial);
  const eventoKanban = [...historial]
    .reverse()
    .find((evento) => LISTA_ESTADOS_KANBAN.includes(evento.etapaNueva));
  return {
    id: candidato.id,
    folio: candidato.folio,
    candidato: candidato.nombre,
    oferta: candidato.cargo,
    cargo: candidato.cargo,
    evaluador: candidato.evaluadoPor || 'Sin asignar',
    evaluadorEmail: candidato.evaluadoPor || null,
    estado,
    estadoProceso: candidato.estado,
    actualizadoPor: eventoKanban?.responsable ?? candidato.evaluadoPor ?? null,
    actualizadoEn: eventoKanban?.creadoEn ?? candidato.fechaActualizacion ?? null,
  };
};

export const listarKanban = async ({ estado = null, evaluadorId = null, q = '' } = {}) => {
  const emailFiltro = evaluadorId ? await resolverEvaluadorEmail(evaluadorId) : null;
  const termino = normalizar(q).trim();
  const candidatos = await dbCandidatos.listarTodos();
  const tarjetas = [];

  for (const candidato of candidatos) {
    const historial = await dbHistorial.listarPorCandidato(candidato.id);
    const tarjeta = construirTarjeta(candidato, historial);
    if (estado && tarjeta.estado !== estado) {
      continue;
    }
    if (emailFiltro && String(candidato.evaluadoPor ?? '').toLowerCase() !== emailFiltro) {
      continue;
    }
    if (
      termino &&
      !normalizar(`${candidato.nombre} ${candidato.folio} ${candidato.cargo}`).includes(termino)
    ) {
      continue;
    }
    tarjetas.push(tarjeta);
  }

  const columnas = Object.fromEntries(LISTA_ESTADOS_KANBAN.map((nombre) => [nombre, []]));
  for (const tarjeta of tarjetas) {
    columnas[tarjeta.estado].push(tarjeta);
  }

  return {
    total: tarjetas.length,
    conteos: Object.fromEntries(
      LISTA_ESTADOS_KANBAN.map((nombre) => [nombre, columnas[nombre].length]),
    ),
    columnas,
    tarjetas,
  };
};

export const moverKanban = async (id, { estado, evaluadorId, motivo } = {}, usuario = {}) => {
  if (!LISTA_ESTADOS_KANBAN.includes(estado)) {
    throw new ErrorHttp('Estado Kanban no válido', 400, [
      {
        campo: 'estado',
        mensaje: `Usa uno de: ${LISTA_ESTADOS_KANBAN.join(', ')}`,
      },
    ]);
  }

  const candidato = await dbCandidatos.obtenerPorId(id);
  if (!candidato) {
    throw noEncontrado('Evaluación');
  }

  const historial = await dbHistorial.listarPorCandidato(id);
  const anterior = derivarEstadoKanban(candidato, historial);
  const evaluadorEmail =
    evaluadorId === undefined || evaluadorId === null
      ? null
      : await resolverEvaluadorEmail(evaluadorId);

  const cambios = { fechaActualizacion: new Date().toISOString() };
  if (evaluadorEmail) {
    cambios.evaluadoPor = evaluadorEmail;
  }
  if (estado === ESTADOS_KANBAN.PENDIENTE) {
    cambios.estado = ESTADOS_PROCESO.PENDIENTE;
  } else if (estado === ESTADOS_KANBAN.EN_PROCESO) {
    cambios.estado = ESTADOS_PROCESO.EN_PROCESO;
  }

  const actualizado = await dbCandidatos.actualizar(id, cambios);
  const evento = await dbHistorial.registrar({
    candidatoId: id,
    etapaAnterior: anterior,
    etapaNueva: estado,
    responsable: usuario?.email ?? usuario?.nombre ?? 'sistema',
    motivo: String(motivo ?? '').trim() || 'Movimiento en tablero Kanban',
  });

  const historialFinal = await dbHistorial.listarPorCandidato(id);
  const tarjeta = construirTarjeta(actualizado ?? candidato, historialFinal);

  if (evaluadorEmail) {
    void notificarAsignacionEvaluador(actualizado ?? candidato, evaluadorEmail).catch(() => {});
  }
  if (anterior !== estado && estado !== ESTADOS_KANBAN.FINALIZADA) {
    void notificarAvanceProceso(actualizado ?? candidato, estado).catch(() => {});
  }

  return { ...tarjeta, evento };
};
