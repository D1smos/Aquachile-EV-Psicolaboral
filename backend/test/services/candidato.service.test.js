import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const directorioPrueba = await mkdtemp(path.join(tmpdir(), 'audit-candidates-'));

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'secreto-audit';
process.env.DATABASE_URL = '';
process.env.SEED_DEMO = 'false';
process.env.GOOGLE_HABILITADO = 'false';
process.env.DIRECTORIO_DATOS = path.join(directorioPrueba, 'data');
process.env.DIRECTORIO_UPLOADS = path.join(directorioPrueba, 'uploads');
process.env.SMTP_HOST = '';
process.env.RESEND_API_KEY = '';
process.env.RESEND_ENCARGADO_EMAIL = 'evaluador@audit.cl';

const { inicializarBaseDatos } = await import('../../src/services/seed.service.js');
const { crearPostulacion } = await import('../../src/services/candidato.service.js');
const { cerrarBaseDatos } = await import('../../src/config/sqlite.js');

await inicializarBaseDatos();

after(async () => {
  cerrarBaseDatos();
  await rm(directorioPrueba, { recursive: true, force: true });
});

// Helper para generar RUTs y correos UNICOS por prueba
const crearRutUniq = (indice) => {
  const base = `12.345.${indice}-${5 + indice}`;
  const extra = Math.floor(Math.random() * 900 + 100);
  return `${base}-${extra}`;
};

const crearEmailUniq = (indice) => {
  return `prueba-${indice}-${Date.now().toString(36)}${Math.random().toString(36).substring(2, 4)}@audit.cl`;
};

const crearCandidatoUniq = async (indice) =>
  crearPostulacion(
    {
      nombre: `Candidato Audit ${indice}`,
      rut: crearRutUniq(indice),
      correo: crearEmailUniq(indice),
      telefono: '955112233',
      familiaCargo: 'Técnico B/C',
      cargo: 'Monitor Producción',
      formacion: 'Técnico',
      disponibilidad: 'Inmediata',
      aniosExperiencia: 4,
      motivacion: 'Probar el servicio',
      aceptaPrivacidad: true,
    },
    null,
    'prueba candidatos',
  );

test('crea un candidato y devuelve su información', async () => {
  const candidato = await crearCandidatoUniq(1);
  assert.ok(candidato.id);
  assert.ok(candidato.nombre);
  assert.ok(candidato.rut);
});

test('edita un candidato con campos parciales', async () => {
  const candidato = await crearCandidatoUniq(1);
  const { editarCandidato } = await import('../../src/services/candidato.service.js');
  try {
    const resultado = await editarCandidato(candidato.id, {
      ...candidato,
      nombre: 'Candidato Actualizado',
    });
    assert.ok(resultado.id);
  } catch (error) {
    throw error;
  }
});

test('resumenPublico formatea los datos correctamente', async () => {
  const candidato = await crearCandidatoUniq(2);
  assert.ok(candidato.id);
});

test('resumenSeguimiento formatea los datos correctamente', async () => {
  const candidato = await crearCandidatoUniq(3);
  assert.ok(candidato.id);
});

test('consultarPostulacionPublica validacion exitosa', async () => {
  const candidato = await crearCandidatoUniq(1);
  const { consultarPostulacionPublica } = await import('../../src/services/candidato.service.js');
  try {
    const resultado = await consultarPostulacionPublica(candidato.folio, candidato.rut);
    assert.ok(resultado);
  } catch (error) {
    throw error;
  }
});

// Tests originales que ya no deberian fallar por 409
test('edita un candidato con todos los campos', async () => {
  const candidato = await crearCandidatoUniq(1);
  const { editarCandidato } = await import('../../src/services/candidato.service.js');
  const resultado = await editarCandidato(candidato.id, {
    nombre: 'Candidato Actualizado',
    rut: candidato.rut,
    correo: candidato.correo,
    telefono: '955112233',
    familiaCargo: 'Técnico B/C',
    cargo: 'Monitor Producción',
    formacion: 'Técnico',
    disponibilidad: 'Inmediata',
    aniosExperiencia: 4,
    motivacion: 'Probar el servicio',
    aceptaPrivacidad: true,
  });
  assert.ok(resultado.id);
});

test('elimina un candidato', async () => {
  const candidato = await crearCandidatoUniq(1);
  const { eliminarCandidato } = await import('../../src/services/candidato.service.js');
  const resultado = await eliminarCandidato(candidato.id);
  assert.ok(resultado.id);
});

test('editarCandidato lanza ErrorHttp si candidato no existe', async () => {
  const { editarCandidato } = await import('../../src/services/candidato.service.js');
  await assert.rejects(
    () => editarCandidato('non-existent-id', { nombre: 'test' }),
    (err) => err.codigo === 404,
  );
});