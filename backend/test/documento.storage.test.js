import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const directorioPrueba = await mkdtemp(path.join(tmpdir(), 'aquachile-storage-'));

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'secreto-storage-aquachile';
process.env.DATABASE_URL = '';
process.env.SEED_DEMO = 'false';
process.env.STORAGE_PROVIDER = 'local';
process.env.DIRECTORIO_DATOS = path.join(directorioPrueba, 'data');
process.env.DIRECTORIO_UPLOADS = path.join(directorioPrueba, 'uploads');
process.env.SMTP_HOST = '';
process.env.RESEND_API_KEY = '';

const { inicializarBaseDatos } = await import('../src/services/seed.service.js');
const { cerrarBaseDatos } = await import('../src/config/sqlite.js');
const { prepararArchivo, normalizarNombreCarpeta } = await import('../src/services/documentos/documento.service.js');

await inicializarBaseDatos();

after(async () => {
  cerrarBaseDatos();
  await rm(directorioPrueba, { recursive: true, force: true });
});

test('normaliza nombre del postulante para carpeta', () => {
  assert.equal(normalizarNombreCarpeta('José García López'), 'jose_garcia_lopez');
  assert.equal(normalizarNombreCarpeta('María  Álvarez'), 'maria_alvarez');
  assert.equal(normalizarNombreCarpeta(''), 'postulante');
});

test('prepararArchivo genera ruta con nombre normalizado + id único', async () => {
  const candidatoId = 'cand-123';
  const { readFile } = await import('node:fs/promises');
  const buffer = await readFile(path.join(process.cwd(), 'uploads', 'documentos', 'cv', 'c2d8682cd0779e6c0d2db14ca1cf8ce5d35c9f7634ed19dab7f51dcbff1a3338.pdf'));
  const archivo = {
    originalname: 'cv.pdf',
    mimetype: 'application/pdf',
    buffer,
    path: null,
  };
  const preparado = await prepararArchivo('cv', archivo, candidatoId, [], 'Ana Pérez');
  assert.match(preparado.archivo.storageKey, /^postulantes\/ana_perez_cand-123\//);
});