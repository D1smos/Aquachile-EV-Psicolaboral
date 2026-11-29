import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as postgresModule from '../../src/config/postgres.js';

test('dbUsuarios.contar cuenta usuarios', async () => {
  // Acceder a dbUsuarios a través del módulo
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