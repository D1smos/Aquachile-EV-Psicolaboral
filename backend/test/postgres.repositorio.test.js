import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as postgres from '../src/config/postgres.js';
const { Pool } = await import('pg');
const consultasEjecutadas = [];

// Mockear Pool.prototype.query UNA SOLA VEZ antes de cualquier test
// Esto afecta a todas las instancias de Pool creadas por postgres.js
Pool.prototype.query = async function(query, values) {
  consultasEjecutadas.push(String(query));
  const upperQuery = query.toUpperCase();

  // 1. SELECT COUNT(*) queries
  if (upperQuery.includes('SELECT') && upperQuery.includes('COUNT')) {
    return { rows: [{ total: '42' }], rowCount: 1 };
  }

  // 2. SELECT * FROM <table> queries
  const tableNames = [
    'USUARIOS', 'CANDIDATOS', 'ENTREVISTAS', 'ARCHIVOS',
    'ANALISIS_IA', 'GOOGLE_CREDENCIAL', 'OFERTAS', 'HISTORIAL_ETAPAS',
    'DOCUMENTO_TEXTOS'
  ];

  for (const table of tableNames) {
    const pattern = `SELECT * FROM ${table}`;
    if (upperQuery.includes(pattern)) {
      const mockRows = {
        USUARIOS: [{ id: '1', email: 'test@test.com', nombre: 'Test User' }],
         CANDIDATOS: [{ id: '1', folio: 'AQ-2024-001', nombre: 'Test Candidate', ofertaId: 'oferta-test' }],
        ENTREVISTAS: [{ id: '1', candidatoId: '1', titulo: 'Test Interview' }],
        ARCHIVOS: [{ id: '1', candidatoId: '1', nombreOriginal: 'test.pdf' }],
        ANALISIS_IA: [{ id: '1', candidatoId: '1', cargo: 'Analista' }],
        GOOGLE_CREDENCIAL: [{ id: '1', usuarioEmail: 'test@test.com' }],
        OFERTAS: [{ id: '1', titulo: 'Test Offer' }],
        HISTORIAL_ETAPAS: [{ id: '1', candidatoId: '1', etapaAnterior: 'postulante', etapaNueva: 'seleccionado' }],
        DOCUMENTO_TEXTOS: [{ id: '1', archivoId: '1', texto: 'Contenido de prueba' }],
      };
      const rows = mockRows[table] || [ { id: '1' } ];
      return { rows: [...rows], rowCount: rows.length };
    }
  }

  // 3. INSERT INTO <table> queries
  const insertMatch = query.match(/INSERT\s+INTO\s+(\w+)/i);
  if (insertMatch) {
    const tabla = insertMatch[1].toUpperCase();
    if (
      tabla === 'USUARIOS' ||
      tabla === 'CANDIDATOS' ||
      tabla === 'ENTREVISTAS' ||
      tabla === 'ARCHIVOS' ||
      tabla === 'ANALISIS_IA' ||
      tabla === 'GOOGLE_CREDENCIAL' ||
      tabla === 'OFERTAS' ||
      tabla === 'HISTORIAL_ETAPAS' ||
      tabla === 'DOCUMENTO_TEXTOS'
    ) {
      return { rows: [{ id: '1' }], rowCount: 1 };
    }
  }

  // 4. UPDATE <table> queries - deben retornar rows y rowCount
  if (upperQuery.includes('UPDATE')) {
    return { rows: [{ id: '1' }], rowCount: 1 };
  }

  // 5. DELETE FROM <table> queries - deben retornar rows y rowCount
  if (upperQuery.includes('DELETE')) {
    return { rows: [{ id: '1' }], rowCount: 1 };
  }

  // Default
  return { rows: [], rowCount: 0 };
};

process.env.DATABASE_URL = 'postgres://usuario:clave@localhost:5432/aquachile_test';

// === TESTS PARA dbUsuarios (4 funciones que existen) ===

test('dbUsuarios.contar', async () => {
  const count = await postgres.dbUsuarios.contar();
  assert.ok(typeof count === 'number');
  assert.ok(count >= 0);
});

test('dbUsuarios.buscarPorEmail', async () => {
  const user = await postgres.dbUsuarios.buscarPorEmail('test@test.com');
  assert.ok(user instanceof Object);
  assert.ok(user.email === 'test@test.com');
});

test('dbUsuarios.obtenerPorId', async () => {
  const user = await postgres.dbUsuarios.obtenerPorId('1');
  assert.ok(user instanceof Object);
  assert.ok(user.id === '1');
});

test('dbUsuarios.insertar', async () => {
  const u = { id: '1', nombre: 'Test', email: 'test@test.com', passwordHash: 'hash', rol: 'user', creadoEn: '2024' };
  const r = await postgres.dbUsuarios.insertar(u);
  assert.ok(r instanceof Object);
});

// === TESTS PARA dbCandidatos ===

test('dbCandidatos.contar', async () => {
  const count = await postgres.dbCandidatos.contar();
  assert.ok(typeof count === 'number');
  assert.ok(count >= 0);
});

test('el esquema de PostgreSQL migra ofertaId e indexa la relación', async () => {
  await postgres.dbCandidatos.contar();
  assert.ok(consultasEjecutadas.some((consulta) =>
    /ALTER TABLE candidatos ADD COLUMN IF NOT EXISTS ofertaId TEXT/i.test(consulta)));
  assert.ok(consultasEjecutadas.some((consulta) =>
    /CREATE INDEX IF NOT EXISTS idx_candidatos_oferta ON candidatos\(ofertaId\)/i.test(consulta)));
});

test('dbCandidatos.buscarPorRut', async () => {
  const c = await postgres.dbCandidatos.buscarPorRut('12.345.678-5');
  assert.ok(c instanceof Object);
});

test('dbCandidatos.buscarPorFolio', async () => {
  const c = await postgres.dbCandidatos.buscarPorFolio('AQ-2024-12345');
  assert.ok(c instanceof Object);
});

test('dbCandidatos.buscarPorEmail', async () => {
  const c = await postgres.dbCandidatos.buscarPorEmail('test@test.com');
  assert.ok(c instanceof Object);
});

test('dbCandidatos.obtenerPorId', async () => {
  const c = await postgres.dbCandidatos.obtenerPorId('1');
  assert.ok(c instanceof Object);
});

test('dbCandidatos.insertar', async () => {
  const c = {
    nombre: 'Test', rut: '12.345.678-5', correo: 'test@test.com',
    telefono: '955112233', familiaCargo: 'F', cargo: 'C',
    formacion: 'F', disponibilidad: 'I', aniosExperiencia: 1, ofertaId: 'oferta-test',
    motivacion: 'M', consentimiento: true,
  };
  const r = await postgres.dbCandidatos.insertar(c);
  assert.ok(r instanceof Object);
  assert.equal(r.ofertaId, 'oferta-test');
});

test('dbCandidatos.actualizar', async () => {
  const r = await postgres.dbCandidatos.actualizar('1', { cargo: 'Senior' });
  assert.ok(r instanceof Object);
});

// === TESTS PARA dbEntrevistas ===

test('dbEntrevistas.listar', async () => {
  const lista = await postgres.dbEntrevistas.listar({});
  assert.ok(Array.isArray(lista));
});

test('dbEntrevistas.obtenerPorId', async () => {
  const i = await postgres.dbEntrevistas.obtenerPorId('1');
  assert.ok(i instanceof Object);
});

test('dbEntrevistas.insertar', async () => {
  const i = await postgres.dbEntrevistas.insertar({
    id: '1', candidatoId: '1', evaluadorEmail: 't@t',
    titulo: 'Prueba', fechaInicio: '2024-01-01', fechaFin: '2024-01-02',
    timezone: 'America/Santiago', lugar: 'Sala', notas: 'N',
    estado: 'programada', estadoSync: 'pendiente',
  });
  assert.ok(i instanceof Object);
});

test('dbEntrevistas.actualizar', async () => {
  const r = await postgres.dbEntrevistas.actualizar('1', { estado: 'realizada' });
  assert.ok(r instanceof Object);
});

// === TESTS PARA dbArchivos ===

test('dbArchivos.listarPorCandidato', async () => {
  const a = await postgres.dbArchivos.listarPorCandidato('1');
  assert.ok(Array.isArray(a));
});

test('dbArchivos.buscarPorHash', async () => {
  const a = await postgres.dbArchivos.buscarPorHash('hash');
  assert.ok(a instanceof Object);
});

test('dbArchivos.contarPorStorageKey', async () => {
  const c = await postgres.dbArchivos.contarPorStorageKey('key');
  assert.ok(typeof c === 'number');
});

test('dbArchivos.insertar', async () => {
  const r = await postgres.dbArchivos.insertar('1', { nombreOriginal: 'test.pdf', tipo: 'cv', tamano: 1024 });
  assert.ok(r instanceof Object);
});

test('dbArchivos.actualizar', async () => {
  const r = await postgres.dbArchivos.actualizar('1', { nombreOriginal: 'updated.pdf' });
  assert.ok(r instanceof Object);
});

test('dbArchivos.obtenerPorId', async () => {
  const a = await postgres.dbArchivos.obtenerPorId('1');
  assert.ok(a instanceof Object);
});

test('dbArchivos.eliminar', async () => {
  const r = await postgres.dbArchivos.eliminar('1');
  assert.ok(typeof r === 'boolean');
});

test('dbArchivos.marcarEliminado', async () => {
  const r = await postgres.dbArchivos.marcarEliminado('1');
  assert.ok(r instanceof Object);
});

// === TESTS PARA dbDocumentosTexto ===

test('dbDocumentosTexto.obtenerPorArchivo', async () => {
  const d = await postgres.dbDocumentosTexto.obtenerPorArchivo('1');
  assert.ok(d instanceof Object);
});

test('dbDocumentosTexto.listarPorCandidato', async () => {
  const d = await postgres.dbDocumentosTexto.listarPorCandidato('1');
  assert.ok(Array.isArray(d));
});

// === TESTS PARA dbAnalisisIA ===

test('dbAnalisisIA.buscarCache', async () => {
  const a = await postgres.dbAnalisisIA.buscarCache({
    candidatoId: '1', textoHash: 'h', cargo: 'A', promptVersion: 'v1', modelo: 'm',
  });
  assert.ok(a instanceof Object);
});

test('dbAnalisisIA.insertar', async () => {
  const a = await postgres.dbAnalisisIA.insertar({
    candidatoId: '1', archivoId: '1', textoHash: 'h', cargo: 'A',
    promptVersion: 'v1', modelo: 'm',
  });
  assert.ok(a instanceof Object);
});

test('dbAnalisisIA.obtenerPorId', async () => {
  const a = await postgres.dbAnalisisIA.obtenerPorId('1');
  assert.ok(a instanceof Object);
});

test('dbAnalisisIA.ultimoPorCandidato', async () => {
  const a = await postgres.dbAnalisisIA.ultimoPorCandidato('1');
  assert.ok(a instanceof Object);
});

test('dbAnalisisIA.listarPorCandidato', async () => {
  const a = await postgres.dbAnalisisIA.listarPorCandidato('1');
  assert.ok(Array.isArray(a));
});

test('dbAnalisisIA.actualizar', async () => {
  const a = await postgres.dbAnalisisIA.actualizar('1', { estado: 'revisado' });
  assert.ok(a instanceof Object);
});

// === TESTS PARA dbGoogleCredenciales ===

test('dbGoogleCredenciales.obtenerPorUsuario', async () => {
  const c = await postgres.dbGoogleCredenciales.obtenerPorUsuario('test@test.com');
  assert.ok(c instanceof Object);
});

test('dbGoogleCredenciales.eliminar', async () => {
  const r = await postgres.dbGoogleCredenciales.eliminar('test@test.com');
  assert.ok(typeof r === 'boolean');
});

// === TESTS PARA dbOfertas ===

test('dbOfertas.listar', async () => {
  const o = await postgres.dbOfertas.listar({ q: 'test' });
  assert.ok(Array.isArray(o));
});

test('dbOfertas.listar por titulo', async () => {
  const o = await postgres.dbOfertas.listar({ titulo: 'Test' });
  assert.ok(Array.isArray(o));
});

test('dbOfertas.listar por estado', async () => {
  const o = await postgres.dbOfertas.listar({ estado: 'activo' });
  assert.ok(Array.isArray(o));
});

test('dbOfertas.listar por categoria', async () => {
  const o = await postgres.dbOfertas.listar({ categoria: 'C' });
  assert.ok(Array.isArray(o));
});

test('dbOfertas.obtener', async () => {
  const o = await postgres.dbOfertas.obtener('1');
  assert.ok(o instanceof Object);
});

test('dbOfertas.insertar', async () => {
  const o = await postgres.dbOfertas.insertar({
    id: '1', titulo: 'Test', descripcion: 'Desc', ubicacion: 'Santiago',
    categoria: 'C', modalidad: 'P', funciones: 'Fn', requisitos: 'Re',
    beneficios: 'B', sueldo: 1000000, creadoEn: new Date(), actualizadoEn: new Date(),
  });
  assert.ok(o instanceof Object);
});

test('dbOfertas.actualizar', async () => {
  const r = await postgres.dbOfertas.actualizar('1', { titulo: 'Actualizado' });
  assert.ok(r instanceof Object);
});

// === TESTS PARA dbHistorial ===

test('dbHistorial.registrar', async () => {
  const r = await postgres.dbHistorial.registrar({
    candidatoId: '1', etapaAnterior: 'postulante', etapaNueva: 'seleccionado',
    responsable: 't@t', motivo: 'Prueba',
  });
  assert.ok(r instanceof Object);
});

test('dbHistorial.listarPorCandidato', async () => {
  const r = await postgres.dbHistorial.listarPorCandidato('1');
  assert.ok(Array.isArray(r));
});

// === TESTS MIGRATORIOS ===

test('migrarJsonSiExiste', async () => {
  const r = await postgres.migrarJsonSiExiste();
  assert.strictEqual(r, 0);
});

test('migrarLegado', async () => {
  const r = await postgres.migrarLegado();
  assert.strictEqual(r, 0);
});
