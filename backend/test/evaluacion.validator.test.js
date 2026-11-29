import test from 'node:test';
import assert from 'node:assert/strict';

import { validarEvaluacion } from '../src/validators/evaluacion.validator.js';

test('valida evaluación con respuestas p1-p5 en rango 1-5', () => {
  const cuerpo = {
    respuestas: {
      p1: 3,
      p2: 4,
      p3: 4,
      p4: 5,
      p5: 5,
      p6: 2,
      p7: 4,
      p8: 5,
      p9: 3,
      p10: 5,
    },
    estado: 'Pendiente',
    observaciones: 'Buen candidato',
  };

  const errores = validarEvaluacion(cuerpo);
  assert.equal(errores.length, 0, 'debe ser válido sin errores: ' + JSON.stringify(errores));
});

test('rechaza evaluación sin respuestas', () => {
  const cuerpo = {
    estado: 'Pendiente',
  };

  const errores = validarEvaluacion(cuerpo);
  assert.ok(errores.length > 0, 'debe tener errores por falta de respuestas');
  assert.ok(errores.some(e => e.campo === 'respuestas'), 'debe indicar que falta respuestas');
});

test('rechaza evaluación con estado inválido', () => {
  const cuerpo = {
    respuestas: {
      p1: 3,
      p2: 4,
    },
    estado: 'InvalidState',
  };

  const errores = validarEvaluacion(cuerpo);
  assert.ok(errores.some(e => e.campo === 'estado'), 'debe tener error de estado inválido');
});

test('rechaza evaluación con observaciones muy largas', () => {
  const cuerpo = {
    respuestas: {
      p1: 3,
      p2: 4,
    },
    estado: 'Pendiente',
    observaciones: 'X'.repeat(1001),
  };

  const errores = validarEvaluacion(cuerpo);
  assert.ok(errores.some(e => e.campo === 'observaciones'), 'debe tener error de observaciones largas');
});

test('acepta evaluación con observaciones dentro del límite', () => {
  const cuerpo = {
    respuestas: {
      p1: 3,
      p2: 4,
      p3: 4,
      p4: 3,
      p5: 5,
      p6: 2,
      p7: 4,
      p8: 5,
      p9: 3,
      p10: 5,
    },
    estado: 'Pendiente',
    observaciones: 'Observaciones normales',
  };

  const errores = validarEvaluacion(cuerpo);
  assert.equal(errores.length, 0, 'debe ser válido con observaciones normales');
});

test('valida evaluación con todas las preguntas respondedoras', () => {
  const cuerpo = {
    respuestas: {
      p1: 3, p2: 4, p3: 4, p4: 3, p5: 5,
      p6: 2, p7: 4, p8: 5, p9: 3, p10: 5,
    },
    estado: 'En Proceso',
    observaciones: 'Proceso en curso',
  };

  const errores = validarEvaluacion(cuerpo);
  assert.equal(errores.length, 0, 'debe ser válido con todas las preguntas respondidas');
});

test('rechaza evaluación con respuestas vacías', () => {
  const cuerpo = {
    respuestas: {},
    estado: 'Finalizada',
  };

  const errores = validarEvaluacion(cuerpo);
  assert.ok(errores.length > 0, 'debe rechazar respuestas vacías');
});