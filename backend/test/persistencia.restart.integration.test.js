import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const directorioPrueba = await mkdtemp(path.join(tmpdir(), 'aquachile-reinicio-'));

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'secreto-reinicio-aquachile';
process.env.DATABASE_URL = '';
process.env.SEED_DEMO = 'false';
process.env.STORAGE_PROVIDER = 'local';
process.env.DIRECTORIO_DATOS = path.join(directorioPrueba, 'data');
process.env.DIRECTORIO_UPLOADS = path.join(directorioPrueba, 'uploads');
process.env.EVALUADOR_EMAIL = 'evaluador@reinicio.cl';
process.env.EVALUADOR_PASSWORD = 'ClaveEvaluador123!';
process.env.EVALUADOR_NOMBRE = 'Evaluador de reinicio';
process.env.ANALISTA_EMAIL = 'analista@reinicio.cl';
process.env.ANALISTA_PASSWORD = 'ClaveAnalista123!';
process.env.ANALISTA_NOMBRE = 'Analista de reinicio';

const { crearApp } = await import('../src/app.js');
const { inicializarBaseDatos } = await import('../src/services/seed.service.js');
const { crearPostulacion } = await import('../src/services/candidato.service.js');
const { cerrarBaseDatos } = await import('../src/config/sqlite.js');

let servidor;

const iniciarServidor = () =>
  new Promise((resolver) => {
    servidor = crearApp().listen(0, '127.0.0.1', () => resolver(servidor));
  });

const cerrarServidor = async () => {
  if (!servidor) return;
  await new Promise((resolver, rechazar) => {
    servidor.close((error) => (error ? rechazar(error) : resolver()));
  });
  servidor = null;
};

after(async () => {
  await cerrarServidor();
  cerrarBaseDatos();
  await rm(directorioPrueba, { recursive: true, force: true });
});

test('la candidatura y su oferta sobreviven al reinicio del servidor y SQLite', async () => {
  await inicializarBaseDatos();
  await iniciarServidor();

  const { dbOfertas } = await import('../src/config/baseDatos.js');
  const oferta = await dbOfertas.insertar({
    id: 'oferta-reinicio',
    titulo: 'Técnico de Mantención',
    descripcion: 'Oferta ficticia para prueba de persistencia.',
    ubicacion: 'Puerto Montt',
    familiaCargo: 'Operaciones',
    categoria: 'Operaciones',
    modalidad: 'Presencial',
    fechaPublicacion: new Date().toISOString(),
    cupos: 1,
    estado: 'publicada',
    funciones: 'Mantención preventiva.',
    requisitos: 'Formación técnica.',
    beneficios: 'Capacitación.',
    sueldo: 'A convenir',
    creadoEn: new Date().toISOString(),
    actualizadoEn: new Date().toISOString(),
  });

  const candidato = await crearPostulacion({
    nombre: 'Postulante Ficticio',
    rut: '12.345.678-5',
    correo: 'postulante@reinicio.cl',
    telefono: '912345678',
    familiaCargo: 'Valor enviado por cliente',
    cargo: 'Valor enviado por cliente',
    ofertaId: oferta.id,
    formacion: 'Técnica',
    disponibilidad: 'Inmediata',
    aniosExperiencia: 3,
    motivacion: 'Postulación ficticia para prueba de persistencia.',
    aceptaPrivacidad: true,
  }, null, 'prueba de reinicio');

  await cerrarServidor();
  cerrarBaseDatos();

  await inicializarBaseDatos();
  await iniciarServidor();

  const { dbCandidatos: candidatosPersistidos } = await import('../src/config/baseDatos.js');
  const recuperado = await candidatosPersistidos.obtenerPorId(candidato.id);
  assert.ok(recuperado);
  assert.equal(recuperado.ofertaId, oferta.id);
  assert.equal(recuperado.cargo, oferta.titulo);

  const login = await fetch(`http://127.0.0.1:${servidor.address().port}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'evaluador@reinicio.cl',
      password: 'ClaveEvaluador123!',
    }),
  });
  assert.equal(login.status, 200);
  const { token } = await login.json();

  const ficha = await fetch(
    `http://127.0.0.1:${servidor.address().port}/api/candidatos/${candidato.id}/carpeta`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  assert.equal(ficha.status, 200);
  const datosCarpeta = await ficha.json();
  assert.equal(datosCarpeta.candidato.ofertaId, oferta.id);
});
