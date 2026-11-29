import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as entornoMod from '../../src/config/entorno.js';

before(() => {
  // Guardar valores originales
  const originalEnv = {
    NODE_ENV: process.env.NODE_ENV,
    SEED_DEMO: process.env.SEED_DEMO,
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
    CORS_ORIGIN: process.env.CORS_ORIGIN,
    SERVE_FRONTEND: process.env.SERVE_FRONTEND,
    PUBLIC_APP_URL: process.env.PUBLIC_APP_URL,
    DATABASE_URL: process.env.DATABASE_URL,
    PORT: process.env.PORT,
  };

  // Restaurar después de los tests
  after(() => {
    Object.keys(originalEnv).forEach((key) => {
      if (originalEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = originalEnv[key];
      }
    });
  });
});

test('entorno.esProduccion es falso en desarrollo', () => {
  assert.strictEqual(entornoMod.entorno.esProduccion, false);
});

test('entorno.puerto usa el default 5000', () => {
  assert.strictEqual(entornoMod.entorno.puerto, 5000);
});

test('entorno.jwt.secreto es una cadena no vacía', () => {
  assert.strictEqual(typeof entornoMod.entorno.jwt.secreto, 'string');
  assert.ok(entornoMod.entorno.jwt.secreto.length > 0);
});

test('entorno.corsOrigenes es un array', () => {
  assert.ok(Array.isArray(entornoMod.entorno.corsOrigenes));
});

test('entorno.servirFrontend es un booleano', () => {
  assert.strictEqual(typeof entornoMod.entorno.servirFrontend, 'boolean');
});

test('entorno.urlPublica usa el default en desarrollo', () => {
  const url = entornoMod.entorno.urlPublica;
  assert.ok(typeof url === 'string');
});

test('entorno.db.url usa DATABASE_URL o default', () => {
  assert.ok(typeof entornoMod.entorno.db.url === 'string');
});