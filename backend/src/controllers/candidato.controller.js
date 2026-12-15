import path from 'node:path';
import { stat } from 'node:fs/promises';
import { ErrorHttp } from '../utils/ErrorHttp.js';
import { envolver } from '../utils/envolver.js';
import { descartarArchivos } from '../utils/archivos.js';
import {
  cambiarEstado,
  crearPostulacion,
  editarCandidato,
  eliminarCandidato,
  fichaCandidato,
  guardarAsistencia,
  listarCandidatos,
  listarDocumentos,
  localizarArchivo,
  obtenerCandidato,
  obtenerHistorial,
  registrarEvaluacion,
  rutaLocalArchivo,
  urlArchivo,
} from '../services/candidato.service.js';
export { carpeta } from './documento.controller.js';
import { validarPostulacion } from '../validators/postulacion.validator.js';
import { estadoPorIdoneidad, evaluarRespuestas } from '../services/evaluacion.service.js';
import { generarAsistencia, compararPorCargo } from '../services/asistente.service.js';
import { generarCsv, generarInformePdf, filtrarParaExportar } from '../services/exportacion.service.js';
import { validarEstado, validarEvaluacion } from '../validators/evaluacion.validator.js';
import { ESTADOS_PROCESO } from '../domain/constantes.js';
import {
  notificarAvanceProceso,
  notificarCierreProceso,
} from '../services/notificacion.service.js';

const lanzarErrores = (errores, mensaje) => {
  if (errores.length > 0) {
    throw new ErrorHttp(mensaje, 400, errores);
  }
};

const cabeceraContenido = (nombreOriginal, modo = 'preview') => {
  const ascii = nombreOriginal.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
  const disposicion = modo === 'download' ? 'attachment' : 'inline';
  return `${disposicion}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nombreOriginal)}`;
};

const notificarCambio = async (anterior, actual) => {
  if (!actual || anterior?.estado === actual.estado) {
    return null;
  }
  try {
    if (
      actual.estado === ESTADOS_PROCESO.APROBADO ||
      actual.estado === ESTADOS_PROCESO.RECHAZADO
    ) {
      return await notificarCierreProceso(actual, actual.estado);
    }
    return await notificarAvanceProceso(actual, actual.estado);
  } catch {
    return null;
  }
};

export const listar = envolver(async (req, res) => {
  const candidatos = await listarCandidatos({
    minExperiencia: req.query?.minExperiencia,
    palabrasClave: req.query?.palabrasClave,
  });
  res.json({ ok: true, total: candidatos.length, candidatos });
});

export const crearManual = envolver(async (req, res) => {
  const errores = validarPostulacion(req.body ?? {});
  if (errores.length > 0) {
    await descartarArchivos(req.files);
    throw new ErrorHttp('Revisa los datos del candidato', 400, errores);
  }

  const candidato = await crearPostulacion(req.body, req.files, req.usuario.email);
  res.status(201).json({
    ok: true,
    mensaje: `Candidato ${candidato.nombre} registrado con folio ${candidato.folio}`,
    candidato,
  });
});

export const actualizar = envolver(async (req, res) => {
  const errores = validarPostulacion(req.body ?? {});
  lanzarErrores(errores, 'Revisa los datos del candidato');

  const candidato = await editarCandidato(req.params.id, req.body, req.usuario.email);
  res.json({ ok: true, mensaje: 'Ficha del candidato actualizada', candidato });
});

export const eliminar = envolver(async (req, res) => {
  const candidato = await eliminarCandidato(req.params.id);
  res.json({ ok: true, mensaje: `Candidato ${candidato.nombre} eliminado`, id: candidato.id });
});

export const obtener = envolver(async (req, res) => {
  const candidato = await obtenerCandidato(req.params.id);
  res.json({ ok: true, candidato });
});

export const actualizarEstado = envolver(async (req, res) => {
  const errores = validarEstado(req.body?.estado);
  lanzarErrores(errores, 'Estado de proceso no válido');

  const anterior = await obtenerCandidato(req.params.id);
  const candidato = await cambiarEstado(
    req.params.id,
    req.body.estado,
    req.usuario.email,
    String(req.body.motivo ?? '').trim() || 'Cambio de estado manual',
  );
  const correo = await notificarCambio(anterior, candidato);
  res.json({ ok: true, mensaje: `Estado actualizado a "${candidato.estado}"`, candidato, correo });
});

export const evaluar = envolver(async (req, res) => {
  const errores = validarEvaluacion(req.body ?? {});
  lanzarErrores(errores, 'Revisa las respuestas de la evaluación');

  const candidato = await obtenerCandidato(req.params.id);
  const resultado = evaluarRespuestas(req.body.respuestas);
  const estado = req.body.estado ?? estadoPorIdoneidad(resultado.idoneidad);

  const actualizado = await registrarEvaluacion(candidato.id, {
    ...resultado,
    respuestas: req.body.respuestas,
    observaciones: String(req.body.observaciones ?? '').trim() || null,
    evaluadoPor: req.usuario.email,
    estado,
  });

  const correo = await notificarCambio(candidato, actualizado);
  res.json({
    ok: true,
    mensaje: 'Evaluación registrada correctamente',
    candidato: actualizado,
    correo,
  });
});

export const asistir = envolver(async (req, res) => {
  const asistencia = await generarAsistencia(req.params.id, req.body ?? {});
  const candidato = await guardarAsistencia(req.params.id, asistencia);
  res.json({
    ok: true,
    mensaje: 'Asistencia generada a partir del perfil y los documentos',
    asistencia,
    candidato,
  });
});

export const exportarCsv = envolver(async (req, res) => {
  const candidatos = await listarCandidatos({
    minExperiencia: req.query?.minExperiencia,
    palabrasClave: req.query?.palabrasClave,
  });
  const filtrados = filtrarParaExportar(candidatos, req.query ?? {});
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="candidatos.csv"');
  res.send(generarCsv(filtrados));
});

export const informePdf = envolver(async (req, res) => {
  const candidato = await obtenerCandidato(req.params.id);
  const documento = await generarInformePdf(candidato.id);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="ficha-${candidato.folio}.pdf"`);
  res.send(documento);
});

export const comparar = envolver(async (req, res) => {
  const cargo = String(req.query.cargo ?? '').trim();
  if (!cargo) {
    throw new ErrorHttp('Indica el cargo a comparar', 400, [
      { campo: 'cargo', mensaje: 'Indica el cargo a comparar' },
    ]);
  }
  const resultado = await compararPorCargo(cargo, String(req.query.candidatoId ?? '') || null);
  res.json({ ok: true, ...resultado });
});

export const historial = envolver(async (req, res) => {
  const eventos = await obtenerHistorial(req.params.id);
  res.json({ ok: true, total: eventos.length, historial: eventos });
});

const servirArchivo = async (req, res, next, modo) => {
  const candidato = await obtenerCandidato(req.params.id);
  const { archivo } = localizarArchivo(candidato, req.params.archivoId);

  if (archivo.storageKey && archivo.proveedor === 'supabase') {
    const { url } = await urlArchivo(candidato.id, archivo.id, modo);
    res.redirect(302, url);
    return;
  }

  const rutaAbsoluta = rutaLocalArchivo(archivo);
  const informacion = await stat(rutaAbsoluta).catch(() => null);
  if (!informacion?.isFile()) {
    throw new ErrorHttp('El archivo ya no está disponible', 404);
  }

  res.setHeader('Content-Type', archivo.mimetype || 'application/octet-stream');
  res.setHeader('Content-Disposition', cabeceraContenido(archivo.nombreOriginal, modo));
  res.sendFile(path.resolve(rutaAbsoluta), { cacheControl: true, maxAge: '5m' }, (error) => {
    if (error && !res.headersSent) {
      next(error);
    }
  });
};

export const descargarArchivo = envolver(async (req, res, next) =>
  servirArchivo(req, res, next, 'download'),
);

export const previsualizarArchivo = envolver(async (req, res, next) =>
  servirArchivo(req, res, next, 'preview'),
);

export const ficha = envolver(async (req, res) => {
  const resultado = await fichaCandidato(req.params.id);
  res.json({ ok: true, ...resultado });
});

export const documentos = envolver(async (req, res) => {
  const resultado = await listarDocumentos(req.query ?? {});
  res.json({ ok: true, ...resultado });
});

export const urlDeArchivo = envolver(async (req, res) => {
  const modo = req.query.modo === 'download' ? 'download' : 'preview';
  const resultado = await urlArchivo(req.params.id, req.params.archivoId, modo);
  const base = `/api/candidatos/${encodeURIComponent(req.params.id)}/archivos/${encodeURIComponent(req.params.archivoId)}`;
  res.json({
    ok: true,
    url: resultado.url,
    expiraEn: resultado.expiraEn,
    local: resultado.local,
    previewUrl: `${base}/preview`,
    descargaUrl: base,
    archivo: resultado.archivo,
  });
});

export const descargarCv = envolver(async (req, res, next) => {
  const candidato = await obtenerCandidato(req.params.id);
  const cv = (candidato.archivos ?? []).find((archivo) => archivo.tipo === 'cv');
  if (!cv) {
    throw new ErrorHttp('El candidato no tiene un CV disponible', 404);
  }
  const { archivo } = localizarArchivo(candidato, cv.id);
  if (archivo.storageKey && archivo.proveedor === 'supabase') {
    const { url } = await urlArchivo(candidato.id, archivo.id, 'download');
    res.redirect(302, url);
    return;
  }
  const rutaAbsoluta = rutaLocalArchivo(archivo);
  const informacion = await stat(rutaAbsoluta).catch(() => null);
  if (!informacion?.isFile()) {
    throw new ErrorHttp('El CV ya no está disponible', 404);
  }
  res.setHeader('Content-Type', archivo.mimetype || 'application/octet-stream');
  res.setHeader('Content-Disposition', cabeceraContenido(archivo.nombreOriginal, 'download'));
  res.sendFile(path.resolve(rutaAbsoluta), { cacheControl: true, maxAge: '5m' }, (error) => {
    if (error && !res.headersSent) next(error);
  });
});
