import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as pg from 'pg';
import * as postgresModule from '../../src/config/postgres.js';

globalThis.consultasPostgres = [];

// Clase Pool falsa para pruebas (simula conexiones exitosas)
class PoolPruebas {
  query = async (query, values) => {
    globalThis.consultasPostgres.push({ query, values });
    const q = query.trim().toUpperCase();
    
    // COUNT queries
    if (q.includes('SELECT COUNT(*) AS total FROM USUARIOS')) {
      return { rows: [{ total: '42' }], rowCount: 1 };
    }
    if (q.includes('SELECT COUNT(*) AS total FROM CANDIDATOS')) {
      return { rows: [{ total: '0' }], rowCount: 1 };
    }
    if (q.includes('SELECT COUNT(*) AS total OFERTAS')) {
      return { rows: [{ total: '5' }], rowCount: 1 };
    }
    if (q.includes('SELECT COUNT(*) AS total ENTREVISTAS')) {
      return { rows: [{ total: '3' }], rowCount: 1 };
    }
    if (q.includes('SELECT COUNT(*) AS total ARCHIVO')) {
      return { rows: [{ total: '1' }], rowCount: 1 };
    }
    if (q.includes('SELECT COUNT(*) AS total HISTORIAL_ETAPAS')) {
      return { rows: [{ total: '1' }], rowCount: 1 };
    }
    
    // SELECT * FROM USUARIOS
    if (q.includes('SELECT * FROM USUARIOS') && q.includes('WHERE EMAIL')) {
      return { rows: [{ id: '1', email: 'test@test.com' }], rowCount: 1 };
    }
    
    // SELECT * FROM CANDIDATOS
    if (q.includes('SELECT * FROM CANDIDATOS') && q.includes('WHERE RUT')) {
      return { rows: [{ id: '1', folio: 'AQ-2024-001' }], rowCount: 1 };
    }
    
    // SELECT * OFERTAS
    if (q.includes('SELECT * OFERTAS')) {
      return { rows: [{ id: '1', titulo: 'Test Offer' }], rowCount: 1 };
    }
    
    // SELECT * FROM Entrevistas
    if (q.includes('SELECT * FROM ENTREVISTAS') && q.includes('WHERE CandidatoId')) {
      return { rows: [{ id: '1', candidatoId: '1', titulo: 'Test Interview' }], rowCount: 1 };
    }
    
    // SELECT * FROM Historial_Etapas
    if (q.includes('SELECT * FROM HISTORIAL_ETAPAS') && q.includes('WHERE CandidatoId')) {
      return { rows: [{ id: '1', candidatoId: '1', etapaAnterior: 'postulante', etapaNueva: 'seleccionado' }], rowCount: 1 };
    }
    
    // SELECT * FROM Archivo
    if (q.includes('SELECT * FROM ARCHIVO') && q.includes('WHERE NombreOriginal')) {
      return { rows: [{ id: '1', nombreOriginal: 'test.pdf' }], rowCount: 1 };
    }
    
    // Default: return empty result
    return { rows: [], rowCount: 0 };
  };
}

// Setear Pool de prueba global antes de importar módulos que usan obtenerPool
globalThis.poolMock = PoolPruebas;

test('el esquema asegura la tabla ofertas y sus columnas antes de crear índices', async () => {
  await postgresModule.dbUsuarios.contar();
  const consultas = globalThis.consultasPostgres.map((consulta) => consulta.query);
  const esquema = consultas.find((query) => query.includes('CREATE TABLE IF NOT EXISTS usuarios'));
  assert.ok(esquema, 'Debe ejecutarse el esquema base');
  assert.match(esquema, /CREATE TABLE IF NOT EXISTS ofertas/);

  const alterModalidad = consultas.findIndex((query) =>
    query.includes('ALTER TABLE ofertas ADD COLUMN IF NOT EXISTS modalidad'),
  );
  const indiceModalidad = consultas.findIndex((query) =>
    query.includes('CREATE INDEX IF NOT EXISTS idx_ofertas_modalidad'),
  );
  assert.ok(alterModalidad >= 0, 'Debe asegurar la columna modalidad en ofertas');
  assert.ok(indiceModalidad > alterModalidad, 'El índice debe crearse después de la columna');
});

test('dbUsuarios.contar cuenta usuarios', async () => {
  const count = await postgresModule.dbUsuarios.contar();
  assert.ok(typeof count === 'number');
  assert.ok(count >= 0);
});

test('dbUsuarios.buscarPorEmail busca un usuario', async () => {
  const user = await postgresModule.dbUsuarios.buscarPorEmail('test@test.com');
  assert.ok(user instanceof Object);
  assert.ok(user.email !== undefined);
});

test('dbCandidatos.contar cuenta candidatos', async () => {
  const count = await postgresModule.dbCandidatos.contar();
  assert.ok(typeof count === 'number');
  assert.ok(count >= 0);
});

test('dbCandidatos.buscarPorRut busca un candidato', async () => {
  const c = await postgresModule.dbCandidatos.buscarPorRut('12.345.678-5');
  assert.ok(c instanceof Object);
});

test('dbEntrevistas.listar lista entrevistas', async () => {
  const lista = await postgresModule.dbEntrevistas.listar({});
  assert.ok(Array.isArray(lista));
});

test('dbArchivos.insertar inserta un archivo', async () => {
  const r = await postgresModule.dbArchivos.insertar('1', { nombreOriginal: 'test.pdf', tipo: 'cv' });
  assert.ok(r instanceof Object);
});