import test from 'node:test';
import assert from 'node:assert/strict';

import { validarEntrevista } from '../src/validators/entrevista.validator.js';

test('valida entrevista con todos los campos obligatorios', () => {
  const entrevista = {
    candidatoId: '1',
    evaluadorEmail: 'evaluador@aquachile.cl',
    titulo: 'Entrevista inicial',
    fechaInicio: '2026-12-01T13:00:00.000Z',
    fechaFin: '2026-12-01T14:00:00.000Z',
  };

  const errores = validarEntrevista(entrevista);
  assert.equal(errores.length, 0, 'debe ser válida sin errores');
});

test('rechaza entrevista sin candidatoId', () => {
  const entrevista = {
    evaluadorEmail: 'evaluador@aquachile.cl',
    titulo: 'Entrevista',
    fechaInicio: '2026-12-01T13:00:00.000Z',
    fechaFin: '2026-12-01T14:00:00.000Z',
  };

  const errores = validarEntrevista(entrevista);
  assert.ok(errores.some(e => e.campo === 'candidatoId'), 'debe indicar que falta candidatoId');
});

test('rechaza entrevista sin titulo', () => {
  const entrevista = {
    candidatoId: '1',
    evaluadorEmail: 'evaluador@aquachile.cl',
    fechaInicio: '2026-12-01T13:00:00.000Z',
    fechaFin: '2026-12-01T14:00:00.000Z',
  };

  const errores = validarEntrevista(entrevista);
  assert.ok(errores.some(e => e.campo === 'titulo'), 'debe indicar que falta titulo');
});

test('rechaza entrevista con fecha inicio inválida', () => {
  const entrevista = {
    candidatoId: '1',
    evaluadorEmail: 'evaluador@aquachile.cl',
    titulo: 'Entrevista',
    fechaInicio: 'fecha-invalida',
    fechaFin: '2026-12-01T14:00:00.000Z',
  };

  const errores = validarEntrevista(entrevista);
  assert.ok(errores.some(e => e.campo === 'fechaInicio'), 'debe indicar fecha inicio inválida');
});

test('rechaza entrevista con fecha fin inválida', () => {
  const entrevista = {
    candidatoId: '1',
    evaluadorEmail: 'evaluador@aquachile.cl',
    titulo: 'Entrevista',
    fechaInicio: '2026-12-01T13:00:00.000Z',
    fechaFin: 'fecha-invalida',
  };

  const errores = validarEntrevista(entrevista);
  assert.ok(errores.some(e => e.campo === 'fechaFin'), 'debe indicar fecha fin inválida');
});

test('rechaza entrevista con fin antes que inicio', () => {
  const entrevista = {
    candidatoId: '1',
    evaluadorEmail: 'evaluador@aquachile.cl',
    titulo: 'Entrevista',
    fechaInicio: '2026-12-01T14:00:00.000Z',
    fechaFin: '2026-12-01T13:00:00.000Z',
  };

  const errores = validarEntrevista(entrevista);
  assert.ok(errores.some(e => e.campo === 'fechaFin'), 'debe indicar que fin debe ser después de inicio');
});

test('acepta entrevista con estado programada', () => {
  const entrevista = {
    candidatoId: '1',
    evaluadorEmail: 'evaluador@aquachile.cl',
    titulo: 'Entrevista',
    fechaInicio: '2026-12-01T13:00:00.000Z',
    fechaFin: '2026-12-01T14:00:00.000Z',
    estado: 'programada',
  };

  const errores = validarEntrevista(entrevista);
  assert.equal(errores.length, 0, 'debe ser válida con estado programada');
});

test('acepta entrevista con estado realizada', () => {
  const entrevista = {
    candidatoId: '1',
    evaluadorEmail: 'evaluador@aquachile.cl',
    titulo: 'Entrevista',
    fechaInicio: '2026-12-01T13:00:00.000Z',
    fechaFin: '2026-12-01T14:00:00.000Z',
    estado: 'realizada',
  };

  const errores = validarEntrevista(entrevista);
  assert.equal(errores.length, 0, 'debe ser válida con estado realizada');
});

test('acepta entrevista con estado cancelada', () => {
  const entrevista = {
    candidatoId: '1',
    evaluadorEmail: 'evaluador@aquachile.cl',
    titulo: 'Entrevista',
    fechaInicio: '2026-12-01T13:00:00.000Z',
    fechaFin: '2026-12-01T14:00:00.000Z',
    estado: 'cancelada',
  };

  const errores = validarEntrevista(entrevista);
  assert.equal(errores.length, 0, 'debe ser válida con estado cancelada');
});

test('acepta entrevista con estado no_asistio', () => {
  const entrevista = {
    candidatoId: '1',
    evaluadorEmail: 'evaluador@aquachile.cl',
    titulo: 'Entrevista',
    fechaInicio: '2026-12-01T13:00:00.000Z',
    fechaFin: '2026-12-01T14:00:00.000Z',
    estado: 'no_asistio',
  };

  const errores = validarEntrevista(entrevista);
  assert.equal(errores.length, 0, 'debe ser válida con estado no_asistio');
});

test('rechaza entrevista con estado inválido', () => {
  const entrevista = {
    candidatoId: '1',
    evaluadorEmail: 'evaluador@aquachile.cl',
    titulo: 'Entrevista',
    fechaInicio: '2026-12-01T13:00:00.000Z',
    fechaFin: '2026-12-01T14:00:00.000Z',
    estado: 'Pendiente',
  };

  const errores = validarEntrevista(entrevista);
  assert.ok(errores.some(e => e.campo === 'estado'), 'debe tener error de estado inválido');
});