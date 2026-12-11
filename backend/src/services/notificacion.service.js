import { dbNotificaciones } from '../config/baseDatos.js';
import { entorno } from '../config/entorno.js';
import { ESTADOS_PROCESO } from '../domain/constantes.js';
import { logger } from '../utils/logger.js';
import { enviarCorreoResend } from './resend.service.js';

const escapar = (valor) =>
  String(valor ?? '').replace(/[&<>"']/g, (caracter) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[caracter]));

const estadoDeEnvio = (resultado) => {
  if (resultado?.enviado) {
    return 'enviado';
  }
  return /no configurado|no tiene un correo|destinatario/i.test(String(resultado?.motivo ?? ''))
    ? 'omitido'
    : 'error';
};

const registrar = async (tipo, candidato, destinatario, asunto, resultado) => {
  const estado = estadoDeEnvio(resultado);
  try {
    await dbNotificaciones.registrar({
      tipo,
      destinatario,
      asunto,
      estado,
      error: estado === 'error' ? resultado?.motivo ?? 'Error desconocido' : null,
      candidatoId: candidato?.id ?? null,
    });
  } catch (error) {
    logger.warn('No se pudo registrar la notificación en base de datos', {
      tipo,
      error: error.message,
    });
  }
  if (estado === 'error') {
    logger.error('Notificación no enviada', {
      tipo,
      destinatario,
      motivo: resultado?.motivo,
    });
  } else {
    logger.info('Notificación procesada', { tipo, destinatario, estado });
  }
  return { tipo, estado, destinatario, enviado: estado === 'enviado', motivo: resultado?.motivo ?? null };
};

const enviarYRegistrar = async ({ tipo, candidato, to, subject, html }) => {
  const resultado = await enviarCorreoResend({ to, subject, html });
  return registrar(tipo, candidato, to, subject, resultado);
};

const parrafo = (texto) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;">${texto}</p>`;

const plantilla = (titulo, contenido) => `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:0;background:#f4f7fa;font-family:Arial,Helvetica,sans-serif;color:#16202b;">
    <div style="max-width:560px;margin:0 auto;padding:24px 16px;">
      <div style="background:#062b4e;border-radius:14px 14px 0 0;padding:24px 30px;color:#ffffff;">
        <div style="font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#b9def4;">AquaChile · Reclutamiento</div>
        <h1 style="margin:8px 0 0;font-size:24px;line-height:1.25;font-weight:700;">${titulo}</h1>
      </div>
      <div style="background:#ffffff;padding:30px;border-radius:0 0 14px 14px;">${contenido}</div>
      <p style="margin:18px 4px 0;font-size:12px;line-height:1.5;color:#6b7a8d;text-align:center;">
        Este es un mensaje automático; por favor no respondas a este correo.
      </p>
    </div>
  </body>
</html>`;

const datosCandidato = (candidato) => ({
  nombre: String(candidato?.nombre ?? '').trim() || 'postulante',
  cargo: String(candidato?.cargo ?? '').trim(),
  folio: String(candidato?.folio ?? '').trim(),
});

export const notificarConfirmacionPostulante = async (candidato) => {
  const { nombre, cargo, folio } = datosCandidato(candidato);
  const enlace = entorno.urlPublica ? `${entorno.urlPublica}/consulta` : '';
  const contenido = [
    parrafo(`Hola <strong>${escapar(nombre)}</strong>:`),
    parrafo(
      `Recibimos correctamente tu postulación${cargo ? ` al cargo <strong>${escapar(cargo)}</strong>` : ''} en AquaChile.`,
    ),
    folio
      ? parrafo(`Folio de seguimiento: <strong>${escapar(folio)}</strong>`)
      : '',
    parrafo('Guarda este folio para revisar el avance de tu proceso con tu RUT.'),
    enlace
      ? parrafo(`<a href="${escapar(enlace)}" style="color:#0f7bc4;">Consultar estado</a>`)
      : '',
    parrafo('La información enviada se usa exclusivamente para este proceso de selección.'),
  ].join('');
  return enviarYRegistrar({
    tipo: 'confirmacion_postulante',
    candidato,
    to: candidato?.correo,
    subject: `Recibimos tu postulación${cargo ? ` a ${cargo}` : ''} · AquaChile`,
    html: plantilla('Recibimos tu postulación', contenido),
  });
};

export const notificarNuevaPostulacionAnalista = async (candidato) => {
  const { nombre, cargo, folio } = datosCandidato(candidato);
  const contenido = [
    parrafo(`Se recibió una nueva postulación de <strong>${escapar(nombre)}</strong>.`),
    parrafo(`Cargo: ${escapar(cargo || 'no indicado')}`),
    parrafo(`Folio: ${escapar(folio || 'no indicado')}`),
    parrafo('Ingresa al panel de reclutamiento para revisar los antecedentes.'),
  ].join('');
  return enviarYRegistrar({
    tipo: 'nueva_postulacion_analista',
    candidato,
    to: entorno.analista.email || entorno.resend.encargadoEmail,
    subject: `Nueva postulación: ${cargo || 'sin cargo'} · ${folio || 'sin folio'}`,
    html: plantilla('Nueva postulación recibida', contenido),
  });
};

export const notificarPostulacionCreada = async (candidato) => {
  const [postulante, analista] = await Promise.all([
    notificarConfirmacionPostulante(candidato),
    notificarNuevaPostulacionAnalista(candidato),
  ]);
  return { postulante, analista };
};

export const notificarAsignacionEvaluador = async (candidato, evaluadorEmail) => {
  const { nombre, cargo, folio } = datosCandidato(candidato);
  const contenido = [
    parrafo(`Se te asignó la evaluación psicolaboral de <strong>${escapar(nombre)}</strong>.`),
    parrafo(`Cargo: ${escapar(cargo || 'no indicado')}`),
    parrafo(`Folio: ${escapar(folio || 'no indicado')}`),
    parrafo('Revisa la ficha y agenda la entrevista correspondiente.'),
  ].join('');
  return enviarYRegistrar({
    tipo: 'asignacion_evaluador',
    candidato,
    to: evaluadorEmail,
    subject: `Evaluación asignada: ${nombre} · ${folio || 'sin folio'}`,
    html: plantilla('Evaluación asignada', contenido),
  });
};

export const notificarAvanceProceso = async (candidato, estado = null) => {
  const { nombre, cargo, folio } = datosCandidato(candidato);
  const estadoActual = String(estado ?? candidato?.estado ?? 'actualizado');
  const contenido = [
    parrafo(`Hola <strong>${escapar(nombre)}</strong>:`),
    parrafo(
      `Tu proceso${cargo ? ` para el cargo <strong>${escapar(cargo)}</strong>` : ''} avanzó a la etapa <strong>${escapar(estadoActual)}</strong>.`,
    ),
    folio ? parrafo(`Folio de seguimiento: <strong>${escapar(folio)}</strong>`) : '',
    parrafo('El equipo de Reclutamiento continuará informándote los siguientes pasos.'),
  ].join('');
  return enviarYRegistrar({
    tipo: 'avance_proceso',
    candidato,
    to: candidato?.correo,
    subject: `Avance de tu proceso${cargo ? ` · ${cargo}` : ''} · AquaChile`,
    html: plantilla('Tu proceso avanzó', contenido),
  });
};

export const notificarCierreProceso = async (candidato, decision = null) => {
  const { nombre, cargo, folio } = datosCandidato(candidato);
  const resultado = String(decision ?? candidato?.estado ?? '');
  const aprobado = resultado === ESTADOS_PROCESO.APROBADO;
  const titulo = aprobado ? 'Tu postulación fue aceptada' : 'Gracias por participar';
  const contenido = [
    parrafo(`Hola <strong>${escapar(nombre)}</strong>:`),
    parrafo(
      aprobado
        ? `Nos alegra informarte que tu postulación${cargo ? ` al cargo <strong>${escapar(cargo)}</strong>` : ''} en AquaChile fue aceptada.`
        : `Agradecemos sinceramente tu interés en formar parte de AquaChile${cargo ? ` y el tiempo dedicado al proceso para el cargo <strong>${escapar(cargo)}</strong>` : ''}. En esta oportunidad el proceso se cerró sin avanzar con tu candidatura.`,
    ),
    folio ? parrafo(`Folio de seguimiento: <strong>${escapar(folio)}</strong>`) : '',
    parrafo(
      aprobado
        ? 'El equipo de Reclutamiento te contactará para coordinar la entrevista psicolaboral.'
        : 'Valoramos tu interés y te invitamos a postular a futuras oportunidades que se ajusten a tu perfil.',
    ),
  ].join('');
  return enviarYRegistrar({
    tipo: 'cierre_proceso',
    candidato,
    to: candidato?.correo,
    subject: aprobado
      ? `Tu postulación${cargo ? ` a ${cargo}` : ''} fue aceptada · AquaChile`
      : `Gracias por participar en el proceso${cargo ? ` · ${cargo}` : ''} · AquaChile`,
    html: plantilla(titulo, contenido),
  });
};
