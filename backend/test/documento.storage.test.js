import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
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
  const directorioTemporal = path.join(directorioPrueba, 'pdf-temporal');
  await mkdir(directorioTemporal, { recursive: true });
  const rutaPdf = path.join(directorioTemporal, 'cv.pdf');
  const pdfMinimo = Buffer.from(
    '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n',
    'latin1',
  );
  await writeFile(rutaPdf, pdfMinimo);

  try {
    const buffer = await readFile(rutaPdf);
    const archivo = {
      originalname: 'cv.pdf',
      mimetype: 'application/pdf',
      buffer,
      path: null,
    };
    const preparado = await prepararArchivo('cv', archivo, candidatoId, [], 'Ana Pérez');
    assert.match(preparado.archivo.storageKey, /^postulantes\/ana_perez_cand-123\//);
    assert.equal(preparado.archivo.proveedor, 'local');

    const rutaAlmacenada = path.join(process.env.DIRECTORIO_UPLOADS, preparado.archivo.storageKey);
    const almacenado = await stat(rutaAlmacenada).catch(() => null);
    assert.ok(almacenado?.isFile(), 'El archivo preparado debe existir en el almacenamiento local');
    await rm(rutaAlmacenada, { force: true });
  } finally {
    await rm(directorioTemporal, { recursive: true, force: true });
  }
});