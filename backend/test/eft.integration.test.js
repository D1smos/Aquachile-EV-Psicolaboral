import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import PDFDocument from 'pdfkit';

const directorioPrueba = await mkdtemp(path.join(tmpdir(), 'aquachile-eft-'));

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'secreto-eft-aquachile';
process.env.DATABASE_URL = '';
process.env.SEED_DEMO = 'false';
process.env.STORAGE_PROVIDER = 'local';
process.env.DIRECTORIO_DATOS = path.join(directorioPrueba, 'data');
process.env.DIRECTORIO_UPLOADS = path.join(directorioPrueba, 'uploads');
process.env.EVALUADOR_EMAIL = 'evaluador@aquachile.cl';
process.env.EVALUADOR_PASSWORD = 'ClaveEvaluador123!';
process.env.EVALUADOR_NOMBRE = 'Evaluador EFT';
process.env.ANALISTA_EMAIL = 'analista@aquachile.cl';
process.env.ANALISTA_PASSWORD = 'ClaveAnalista123!';
process.env.ANALISTA_NOMBRE = 'Analista EFT';
process.env.JEFATURA_EMAIL = 'jefatura@aquachile.cl';
process.env.JEFATURA_PASSWORD = 'ClaveJefatura123!';
process.env.JEFATURA_NOMBRE = 'Jefatura EFT';
process.env.RESEND_API_KEY = '';
process.env.SMTP_HOST = '';
process.env.GOOGLE_HABILITADO = 'false';

const { crearApp } = await import('../src/app.js');
const { inicializarBaseDatos } = await import('../src/services/seed.service.js');
const { crearPostulacion } = await import('../src/services/candidato.service.js');
const { dbCandidatos, dbNotificaciones, dbOfertas } = await import('../src/config/baseDatos.js');
const { cerrarBaseDatos } = await import('../src/config/sqlite.js');
const { construirEvento } = await import('../src/services/google/calendar.js');
const { resumenJefatura, DIAS_SLA } = await import('../src/services/jefatura.service.js');
const {
  derivarEstadoKanban,
  estadoKanbanDesdeProceso,
} = await import('../src/services/kanban.service.js');

await inicializarBaseDatos();

const servidor = await new Promise((resolver) => {
  const instancia = crearApp().listen(0, '127.0.0.1', () => resolver(instancia));
});
const baseUrl = `http://127.0.0.1:${servidor.address().port}/api`;
const baseRaiz = `http://127.0.0.1:${servidor.address().port}`;

after(async () => {
  await new Promise((resolver) => servidor.close(resolver));
  cerrarBaseDatos();
  await rm(directorioPrueba, { recursive: true, force: true });
});

const peticion = async (metodo, ruta, { token, cuerpo } = {}) => {
  const respuesta = await fetch(`${baseUrl}${ruta}`, {
    method: metodo,
    headers: {
      ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
  });
  const datos = respuesta.headers.get('content-type')?.includes('application/json')
    ? await respuesta.json()
    : null;
  return { respuesta, datos };
};

const iniciarSesion = async (email, password) => {
  const { respuesta, datos } = await peticion('POST', '/auth/login', { cuerpo: { email, password } });
  assert.equal(respuesta.status, 200);
  return datos.token;
};

const datosCandidato = (extra = {}) => ({
  nombre: 'Ana EFT',
  rut: '12.345.678-5',
  correo: 'ana@eft.cl',
  telefono: '912345678',
  familiaCargo: 'Técnico B/C',
  cargo: 'Monitor Producción',
  formacion: 'Técnico',
  disponibilidad: 'Inmediata',
  aniosExperiencia: 4,
  motivacion: 'Busco desarrollarme en producción.',
  aceptaPrivacidad: true,
  ...extra,
});

const generarPdf = (texto) =>
  new Promise((resolve, reject) => {
    const documento = new PDFDocument();
    const partes = [];
    documento.on('data', (parte) => partes.push(parte));
    documento.on('end', () => resolve(Buffer.concat(partes)));
    documento.on('error', reject);
    documento.fontSize(12).text(texto);
    documento.end();
  });

const candidato = await crearPostulacion(
  datosCandidato(),
  null,
  'prueba EFT',
);
const candidatoKanban = await crearPostulacion(
  datosCandidato({ nombre: 'Beto EFT', rut: '13.333.333-3', correo: 'beto@eft.cl' }),
  null,
  'prueba EFT',
);

const tokenEvaluador = await iniciarSesion('evaluador@aquachile.cl', 'ClaveEvaluador123!');
const tokenAnalista = await iniciarSesion('analista@aquachile.cl', 'ClaveAnalista123!');
const tokenJefatura = await iniciarSesion('jefatura@aquachile.cl', 'ClaveJefatura123!');

const subirDocumento = async (tipo, buffer, nombre, mime, extra = {}, idCandidato = candidato.id) => {
  const formulario = new FormData();
  formulario.append('tipo', tipo);
  Object.entries(extra).forEach(([campo, valor]) => formulario.append(campo, String(valor)));
  formulario.append('archivo', new Blob([buffer], { type: mime }), nombre);
  const respuesta = await fetch(`${baseUrl}/candidatos/${idCandidato}/documentos`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenEvaluador}` },
    body: formulario,
  });
  const datos = respuesta.headers.get('content-type')?.includes('application/json')
    ? await respuesta.json()
    : null;
  return { respuesta, datos };
};

test('Entra ID simulado valida dominio y autentica cuentas internas', async () => {
  const invalido = await peticion('POST', '/auth/entra-id', { cuerpo: { email: 'no-es-correo' } });
  assert.equal(invalido.respuesta.status, 400);

  const externo = await peticion('POST', '/auth/entra-id', {
    cuerpo: { email: 'persona@externo.example.com' },
  });
  assert.equal(externo.respuesta.status, 403);

  const desconocido = await peticion('POST', '/auth/entra-id', {
    cuerpo: { email: 'desconocido@aquachile.cl' },
  });
  assert.equal(desconocido.respuesta.status, 403);

  for (const email of ['jefatura@aquachile.cl', 'analista@aquachile.cl', 'psicologo@aquachile.cl']) {
    const { respuesta, datos } = await peticion('POST', '/auth/entra-id', { cuerpo: { email } });
    assert.equal(respuesta.status, 200, `Entra ID debe aceptar ${email}`);
    assert.equal(datos.authProvider, 'entra_id_simulado');
    assert.ok(datos.token);
  }
});

test('solo jefatura consulta métricas y su acceso es de solo lectura', async () => {
  const sinSesion = await peticion('GET', '/jefatura/resumen');
  assert.equal(sinSesion.respuesta.status, 401);

  const resumen = await peticion('GET', '/jefatura/resumen', { token: tokenJefatura });
  assert.equal(resumen.respuesta.status, 200);
  for (const clave of [
    'postulaciones',
    'solicitudesPendientes',
    'entrevistasAgendadas',
    'procesosEnCurso',
    'evaluacionesFinalizadas',
    'casosAtrasados',
  ]) {
    assert.equal(typeof resumen.datos.totales[clave], 'number', `Falta ${clave}`);
  }
  assert.ok(Array.isArray(resumen.datos.cargaPorEvaluador));
  assert.ok(Array.isArray(resumen.datos.casosAtrasados));

  const filtrado = await peticion(
    'GET',
    '/jefatura/resumen?estado=En%20Proceso&evaluadorId=evaluador@aquachile.cl',
    { token: tokenJefatura },
  );
  assert.equal(filtrado.respuesta.status, 200);
  assert.equal(filtrado.datos.filtros.evaluadorEmail, 'evaluador@aquachile.cl');

  const comoAnalista = await peticion('GET', '/jefatura/resumen', { token: tokenAnalista });
  assert.equal(comoAnalista.respuesta.status, 403);
  const comoEvaluador = await peticion('GET', '/jefatura/resumen', { token: tokenEvaluador });
  assert.equal(comoEvaluador.respuesta.status, 403);

  const prohibidas = [
    ['PATCH', `/candidatos/${candidato.id}/estado`, { estado: 'Aprobado' }],
    ['POST', `/candidatos/${candidato.id}/evaluacion`, { respuestas: { p1: 5 } }],
    ['POST', '/entrevistas', { candidatoId: candidato.id, fechaInicio: '2026-12-01T10:00:00Z' }],
    ['POST', '/ofertas', { titulo: 'No permitida' }],
    ['POST', `/candidatos/${candidato.id}/documentos`, {}],
    ['PATCH', `/kanban/${candidato.id}`, { estado: 'En proceso' }],
  ];
  for (const [metodo, ruta, cuerpo] of prohibidas) {
    const { respuesta } = await peticion(metodo, ruta, { token: tokenJefatura, cuerpo });
    assert.equal(respuesta.status, 403, `Jefatura no debe poder ${metodo} ${ruta}`);
  }
});

test('el tablero Kanban mueve evaluaciones con trazabilidad y valida sus estados', async () => {
  const tablero = await peticion('GET', '/kanban', { token: tokenJefatura });
  assert.equal(tablero.respuesta.status, 200);
  assert.ok(tablero.datos.tarjetas.length >= 2);
  assert.equal(
    tablero.datos.conteos.Pendiente +
      tablero.datos.conteos['En proceso'] +
      tablero.datos.conteos.Finalizada,
    tablero.datos.total,
  );

  const filtrado = await peticion('GET', '/kanban?q=beto', { token: tokenJefatura });
  assert.equal(filtrado.respuesta.status, 200);
  assert.ok(filtrado.datos.tarjetas.every((tarjeta) => /beto/i.test(tarjeta.candidato)));

  const invalido = await peticion('PATCH', `/kanban/${candidatoKanban.id}`, {
    token: tokenEvaluador,
    cuerpo: { estado: 'Aprobado' },
  });
  assert.equal(invalido.respuesta.status, 400);

  const evaluadorInvalido = await peticion('PATCH', `/kanban/${candidatoKanban.id}`, {
    token: tokenEvaluador,
    cuerpo: { estado: 'En proceso', evaluadorId: 'no-existe' },
  });
  assert.equal(evaluadorInvalido.respuesta.status, 400);

  const inexistente = await peticion('PATCH', '/kanban/no-existe', {
    token: tokenEvaluador,
    cuerpo: { estado: 'En proceso' },
  });
  assert.equal(inexistente.respuesta.status, 404);

  const movimiento = await peticion('PATCH', `/kanban/${candidatoKanban.id}`, {
    token: tokenEvaluador,
    cuerpo: {
      estado: 'En proceso',
      evaluadorId: 'evaluador@aquachile.cl',
      motivo: 'Asignación directa',
    },
  });
  assert.equal(movimiento.respuesta.status, 200);
  assert.equal(movimiento.datos.tarjeta.estado, 'En proceso');
  assert.equal(movimiento.datos.tarjeta.evaluador, 'evaluador@aquachile.cl');
  assert.equal(movimiento.datos.tarjeta.actualizadoPor, 'evaluador@aquachile.cl');
  assert.ok(movimiento.datos.tarjeta.evento.creadoEn);
  assert.equal(movimiento.datos.tarjeta.evento.etapaAnterior, 'Pendiente');

  const perfil = await peticion('GET', '/auth/perfil', { token: tokenEvaluador });
  const porId = await peticion('PATCH', `/kanban/${candidatoKanban.id}`, {
    token: tokenAnalista,
    cuerpo: { estado: 'Finalizada', evaluadorId: perfil.datos.usuario.id },
  });
  assert.equal(porId.respuesta.status, 200);
  assert.equal(porId.datos.tarjeta.estado, 'Finalizada');

  const volver = await peticion('PATCH', `/kanban/${candidatoKanban.id}`, {
    token: tokenEvaluador,
    cuerpo: { estado: 'Pendiente' },
  });
  assert.equal(volver.respuesta.status, 200);
  assert.equal(volver.datos.tarjeta.estado, 'Pendiente');
});

test('el cierre de ofertas exige motivo y excluye la oferta del listado público', async () => {
  const creacion = await peticion('POST', '/ofertas', {
    token: tokenAnalista,
    cuerpo: {
      titulo: 'Operador EFT',
      descripcion: 'Operación segura de la línea.',
      ubicacion: 'Puerto Montt',
      categoria: 'Operaciones',
      modalidad: 'Presencial',
      cupos: 1,
      estado: 'publicada',
    },
  });
  assert.equal(creacion.respuesta.status, 201);
  const ofertaId = creacion.datos.oferta.id;

  const sinMotivo = await peticion('PATCH', `/ofertas/${ofertaId}/estado`, {
    token: tokenAnalista,
    cuerpo: { estado: 'cerrada' },
  });
  assert.equal(sinMotivo.respuesta.status, 400);
  assert.ok(sinMotivo.datos.detalle.some((item) => item.campo === 'motivoCierre'));

  const motivoInvalido = await peticion('PATCH', `/ofertas/${ofertaId}/estado`, {
    token: tokenAnalista,
    cuerpo: { estado: 'cerrada', motivoCierre: 'otro' },
  });
  assert.equal(motivoInvalido.respuesta.status, 400);

  const observacionLarga = await peticion('PATCH', `/ofertas/${ofertaId}/estado`, {
    token: tokenAnalista,
    cuerpo: {
      estado: 'cerrada',
      motivoCierre: 'cupos_cubiertos',
      observacionCierre: 'x'.repeat(501),
    },
  });
  assert.equal(observacionLarga.respuesta.status, 400);

  const cierre = await peticion('PATCH', `/ofertas/${ofertaId}/estado`, {
    token: tokenAnalista,
    cuerpo: {
      estado: 'cerrada',
      motivoCierre: 'decision_administrativa',
      observacionCierre: 'Proceso congelado por presupuesto.',
    },
  });
  assert.equal(cierre.respuesta.status, 200);
  assert.equal(cierre.datos.oferta.motivoCierre, 'decision_administrativa');
  assert.equal(cierre.datos.oferta.cerradaPor, 'analista@aquachile.cl');
  assert.ok(cierre.datos.oferta.fechaCierre);

  const publicas = await peticion('GET', '/ofertas/publicas');
  assert.ok(!publicas.datos.ofertas.some((oferta) => oferta.id === ofertaId));

  const reapertura = await peticion('PATCH', `/ofertas/${ofertaId}/estado`, {
    token: tokenAnalista,
    cuerpo: { estado: 'publicada' },
  });
  assert.equal(reapertura.respuesta.status, 200);
  assert.equal(reapertura.datos.oferta.motivoCierre, null);
  assert.equal(reapertura.datos.oferta.fechaCierre, null);

  const despublicada = await peticion('PATCH', `/ofertas/${ofertaId}/estado`, {
    token: tokenAnalista,
    cuerpo: { estado: 'despublicada' },
  });
  assert.equal(despublicada.respuesta.status, 200);
  assert.equal(despublicada.datos.oferta.estado, 'despublicada');
  const publicasTrasDespublicar = await peticion('GET', '/ofertas/publicas');
  assert.ok(!publicasTrasDespublicar.datos.ofertas.some((oferta) => oferta.id === ofertaId));
});

test('descarga el CV almacenado en disco con cabecera de adjunto', async () => {
  const buffer = await generarPdf('Currículum vitae de prueba EFT con experiencia suficiente.');
  const subida = await subirDocumento('cv', buffer, 'cv-ana-eft.pdf', 'application/pdf');
  assert.equal(subida.respuesta.status, 201);

  const descarga = await fetch(`${baseUrl}/candidatos/${candidato.id}/cv`, {
    headers: { Authorization: `Bearer ${tokenEvaluador}` },
  });
  assert.equal(descarga.status, 200);
  assert.match(descarga.headers.get('content-type') ?? '', /application\/pdf/);
  assert.match(descarga.headers.get('content-disposition') ?? '', /attachment; filename="cv-ana-eft\.pdf"/);
  assert.ok(Buffer.from(await descarga.arrayBuffer()).length > 0);
});

test('persiste la oferta seleccionada en el candidato y la carpeta privada', async () => {
  const creacion = await peticion('POST', '/ofertas', {
    token: tokenAnalista,
    cuerpo: {
      titulo: 'Técnico de Mantención EFT',
      descripcion: 'Mantención preventiva de equipos.',
      ubicacion: 'Puerto Montt',
      familiaCargo: 'Operaciones',
      categoria: 'Operaciones',
      modalidad: 'Presencial',
      cupos: 1,
      estado: 'publicada',
    },
  });
  assert.equal(creacion.respuesta.status, 201);
  const ofertaId = creacion.datos.oferta.id;

  const vinculada = await crearPostulacion(
    datosCandidato({
      nombre: 'Carla Vinculada',
      rut: '15.555.555-5',
      correo: 'carla.vinculada@eft.cl',
      ofertaId,
      cargo: 'Cargo enviado que no debe prevalecer',
      familiaCargo: 'Familia enviada que no debe prevalecer',
    }),
    null,
    'prueba de asociación EFT',
  );
  assert.equal(vinculada.ofertaId, ofertaId);
  assert.equal(vinculada.cargo, 'Técnico de Mantención EFT');
  assert.equal(vinculada.familiaCargo, 'Operaciones');

  const recuperada = await dbCandidatos.obtenerPorId(vinculada.id);
  assert.equal(recuperada.ofertaId, ofertaId);
  const buffer = await generarPdf('Antecedente ficticio asociado a la carpeta de prueba.');
  const adjunto = await subirDocumento(
    'antecedentes',
    buffer,
    'antecedente-carla.pdf',
    'application/pdf',
    {},
    vinculada.id,
  );
  assert.equal(adjunto.respuesta.status, 201);

  const carpeta = await peticion('GET', `/candidatos/${vinculada.id}/carpeta`, {
    token: tokenEvaluador,
  });
  assert.equal(carpeta.respuesta.status, 200);
  assert.equal(carpeta.datos.candidato.ofertaId, ofertaId);
  assert.equal(carpeta.datos.documentos.antecedentes.length, 1);
  assert.equal(carpeta.datos.total, 1);

  await assert.rejects(
    () => crearPostulacion(
      datosCandidato({
        rut: '16.666.666-6',
        correo: 'oferta.inexistente@eft.cl',
        ofertaId: 'oferta-no-existente',
      }),
      null,
    ),
    (error) => error.codigo === 400 && error.detalle?.[0]?.campo === 'ofertaId',
  );

  await dbOfertas.actualizar(ofertaId, { estado: 'cerrada' });
  await assert.rejects(
    () => crearPostulacion(
      datosCandidato({
        rut: '17.777.777-7',
        correo: 'oferta-cerrada@eft.cl',
        ofertaId,
      }),
      null,
    ),
    (error) => error.codigo === 400 && error.detalle?.[0]?.campo === 'ofertaId',
  );
});

test('la carpeta privada guarda informe PDF y notas con autorización explícita', async () => {
  const buffer = await generarPdf('Informe psicolaboral de prueba con detalle suficiente.');
  const informe = await subirDocumento(
    'informe_psicolaboral',
    buffer,
    'informe-ana.pdf',
    'application/pdf',
  );
  assert.equal(informe.respuesta.status, 201);
  assert.equal(informe.datos.archivo.tipo, 'informe_psicolaboral');

  const informeInvalido = await subirDocumento(
    'informe_psicolaboral',
    Buffer.from('texto plano'),
    'informe-ana.docx',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  );
  assert.equal(informeInvalido.respuesta.status, 400);

  const sinAutorizacion = await subirDocumento(
    'notas_entrevista',
    buffer,
    'notas-ana.pdf',
    'application/pdf',
  );
  assert.equal(sinAutorizacion.respuesta.status, 400);
  assert.ok(
    sinAutorizacion.datos.detalle.some((item) => item.campo === 'autorizacionTranscripcion'),
  );

  const conAutorizacion = await subirDocumento(
    'notas_entrevista',
    buffer,
    'notas-ana.pdf',
    'application/pdf',
    { autorizacionTranscripcion: true },
  );
  assert.equal(conAutorizacion.respuesta.status, 201);
  assert.equal(conAutorizacion.datos.archivo.autorizacionTranscripcion, true);
  assert.ok(conAutorizacion.datos.archivo.fechaAutorizacion);

  const carpeta = await peticion('GET', `/candidatos/${candidato.id}/carpeta`, {
    token: tokenEvaluador,
  });
  assert.equal(carpeta.respuesta.status, 200);
  assert.equal(carpeta.datos.carpeta.codigo, candidato.folio);
  assert.equal(carpeta.datos.documentos.informe_psicolaboral.length, 1);
  assert.equal(carpeta.datos.documentos.notas_entrevista.length, 1);
});

test('registra en base de datos los cinco eventos de correo sin adjuntar CV', async () => {
  const { notificarPostulacionCreada } = await import('../src/services/notificacion.service.js');
  await notificarPostulacionCreada(candidato);
  let eventos = await dbNotificaciones.listarPorCandidato(candidato.id);
  assert.ok(eventos.some((evento) => evento.tipo === 'confirmacion_postulante'));
  assert.ok(eventos.some((evento) => evento.tipo === 'nueva_postulacion_analista'));
  assert.ok(eventos.every((evento) => evento.estado === 'omitido'));

  const avance = await peticion('PATCH', `/candidatos/${candidato.id}/estado`, {
    token: tokenEvaluador,
    cuerpo: { estado: 'En Proceso' },
  });
  assert.equal(avance.respuesta.status, 200);
  eventos = await dbNotificaciones.listarPorCandidato(candidato.id);
  assert.ok(eventos.some((evento) => evento.tipo === 'avance_proceso'));

  const cierre = await peticion('PATCH', `/candidatos/${candidato.id}/estado`, {
    token: tokenEvaluador,
    cuerpo: { estado: 'Rechazado' },
  });
  assert.equal(cierre.respuesta.status, 200);
  eventos = await dbNotificaciones.listarPorCandidato(candidato.id);
  assert.ok(eventos.some((evento) => evento.tipo === 'cierre_proceso'));

  const entrevista = await peticion('POST', '/entrevistas', {
    token: tokenEvaluador,
    cuerpo: {
      candidatoId: candidato.id,
      titulo: 'Entrevista psicolaboral EFT',
      fechaInicio: '2026-12-01T10:00:00-03:00',
      evaluadorEmail: 'evaluador@aquachile.cl',
    },
  });
  assert.equal(entrevista.respuesta.status, 201);
  eventos = await dbNotificaciones.listarPorCandidato(candidato.id);
  assert.ok(eventos.some((evento) => evento.tipo === 'asignacion_evaluador'));

  const total = await dbNotificaciones.contar();
  assert.ok(total >= 5);
});

test('el resumen incluye casos atrasados y el calendario arma invitaciones y Meet', async () => {
  await dbCandidatos.actualizar(candidatoKanban.id, {
    fechaPostulacion: new Date(Date.now() - (DIAS_SLA + 5) * 24 * 60 * 60 * 1000).toISOString(),
    estado: 'En Proceso',
  });
  const resumen = await resumenJefatura({ estado: 'En Proceso' });
  assert.ok(resumen.casosAtrasados.some((caso) => caso.id === candidatoKanban.id));
  const caso = resumen.casosAtrasados.find((item) => item.id === candidatoKanban.id);
  assert.ok(caso.diasAtraso >= 1);
  assert.ok(caso.fechaLimite);
  assert.ok(caso.oferta);

  const evento = construirEvento(
    {
      fechaInicio: '2026-12-01T13:00:00.000Z',
      fechaFin: '2026-12-01T14:00:00.000Z',
      timezone: 'America/Santiago',
      evaluadorEmail: 'evaluador@aquachile.cl',
      titulo: 'Entrevista EFT',
    },
    { nombre: 'Ana EFT', folio: 'AQ-2026-1', correo: 'ana@eft.cl', cargo: 'Monitor' },
  );
  assert.equal(evento.start.dateTime, '2026-12-01T13:00:00.000Z');
  assert.equal(evento.end.dateTime, '2026-12-01T14:00:00.000Z');
  assert.ok(evento.attendees.some((persona) => persona.email === 'ana@eft.cl'));
  assert.ok(evento.attendees.some((persona) => persona.email === 'evaluador@aquachile.cl'));
  assert.equal(evento.conferenceData.createRequest.conferenceSolutionKey.type, 'hangoutsMeet');

  assert.equal(estadoKanbanDesdeProceso('Aprobado'), 'Finalizada');
  assert.equal(estadoKanbanDesdeProceso('Rechazado'), 'Finalizada');
  assert.equal(estadoKanbanDesdeProceso('En Proceso'), 'En proceso');
  assert.equal(estadoKanbanDesdeProceso('Pendiente'), 'Pendiente');
  assert.equal(
    derivarEstadoKanban({ estado: 'En Proceso' }, [
      { etapaNueva: 'Finalizada' },
      { etapaNueva: 'En proceso' },
    ]),
    'En proceso',
  );
  assert.equal(
    derivarEstadoKanban({ estado: 'En Proceso' }, [{ etapaNueva: 'Finalizada' }]),
    'Finalizada',
  );
});

test('OpenAPI documenta los endpoints nuevos y modificados', async () => {
  const respuesta = await fetch(`${baseRaiz}/api-docs.json`);
  assert.equal(respuesta.status, 200);
  const documento = await respuesta.json();
  for (const ruta of [
    '/auth/entra-id',
    '/jefatura/resumen',
    '/kanban',
    '/kanban/{id}',
    '/candidatos/{id}/carpeta',
    '/candidatos/{id}/ficha',
    '/candidatos/{id}/analisis-ia',
    '/candidatos/{id}/analisis-ia/{analisisId}/revision',
    '/integraciones/google/callback',
  ]) {
    assert.ok(documento.paths[ruta], `Falta ${ruta} en OpenAPI`);
  }
  assert.equal(documento.paths['/candidatos/{id}/archivos'], undefined);
  assert.match(documento.paths['/jefatura/resumen'].get.summary, /exclusivo de jefatura/i);
  assert.equal(documento.paths['/jefatura/resumen'].get.responses[401].description, 'Autenticación requerida');
  assert.equal(documento.paths['/jefatura/resumen'].get.responses[403].description, 'Permisos insuficientes');
  assert.match(documento.paths['/ofertas'].post.description, /rol analista/i);
  assert.match(documento.paths['/ofertas/{id}'].put.summary, /analista/i);
  assert.ok(
    documento.paths['/postulaciones'].post.requestBody.content['multipart/form-data']
      .schema.properties.ofertaId,
  );
  assert.ok(documento.paths['/ofertas/{id}/estado'].patch.requestBody);
  assert.deepEqual(
    documento.paths['/kanban/{id}'].patch.requestBody.content['application/json'].schema.properties
      .estado.enum,
    ['Pendiente', 'En proceso', 'Finalizada'],
  );
});
