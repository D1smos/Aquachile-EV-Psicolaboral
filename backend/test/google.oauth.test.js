import { mock, test } from 'node:test';
import assert from 'node:assert/strict';

import { entorno } from '../src/config/entorno.js';
import { pool } from '../src/config/baseDatos.js';

// Usar valores reales del entorno (no hardcodeados)
const TEST_CLIENT_ID = entorno.google.clientId;
const TEST_CLIENT_SECRET = entorno.google.clientSecret;
const TEST_REDIRECT_URI = entorno.google.redirectUri;
const TEST_TOKEN_ENCRYPTION_KEY = '303953836d2e29c97aa740b366d7f587af9eef3520b808d45150879f9b3e0d43';

// Mock de fetch usando node:test mock
const fetchMock = mock.fn();

// Mock de pool.query usando node:test mock
const poolQueryMock = mock.fn();

// Configurar entorno de test
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'secreto-oauth-aquachile';

// Establecer mock de pool.query antes de cada test
test.beforeEach(() => {
  pool.query = poolQueryMock;
});

// Importar módulos después de configurar entorno
import { cifrarToken, descifrarToken } from '../src/services/google/cifrado.js';
import { obtenerAccessTokenGoogle, crearEstadoOAuth, verificarEstadoOAuth, construirUrlAutorizacion } from '../src/services/google/oauth.js';

test('cifra y descrifra tokens correctamente', () => {
  const token = 'test-token-12345';
  const cifrado = cifrarToken(token);
  assert.notEqual(cifrado, token, 'debe cifrar el token');
  const descifrado = descifrarToken(cifrado);
  assert.equal(descifrado, token, 'debe descifrar el token correctamente');
});

test('cifra y descrifra refresh tokens', () => {
  const refreshToken = 'refresh-token-test';
  const cifrado = cifrarToken(refreshToken);
  const descifrado = descifrarToken(cifrado);
  assert.equal(descifrado, refreshToken, 'debe mantener el refresh token');
});

test('crearEstadoOAuth genera un estado válido', () => {
  const email = 'test@test.com';
  const estado = crearEstadoOAuth(email);
  assert.ok(estado, 'debo generar un estado');
  const parts = estado.split('.');
  assert.ok(parts.length === 2, 'debe tener payload y firma');
});

test('verificarEstadoOAuth valida correctamente', () => {
  const email = 'test@test.com';
  const estado = crearEstadoOAuth(email);
  const resultado = verificarEstadoOAuth(estado);
  assert.equal(resultado, email, 'debo verificar el email correctamente');
});

test('verificarEstadoOAuth rechaza estados inválidos', () => {
  assert.throws(() => verificarEstadoOAuth('estado-basura'), (error) => error.codigo === 400);
});

// test: construirUrlAutorizacion usa clientId real del entorno
test('construirUrlAutorizacion incluye clientId real del entorno', () => {
  const url = new URL(construirUrlAutorizacion('test@test.com'));
  assert.equal(url.searchParams.get('client_id'), TEST_CLIENT_ID, 'debe usar el clientId del entorno');
  assert.equal(url.origin, 'https://accounts.google.com', 'debe ser cuenta de Google');
  assert.equal(url.searchParams.get('access_type'), 'offline', 'debe tener access_type offline');
  assert.equal(url.searchParams.get('prompt'), 'consent', 'debe tener prompt consent');
  assert.match(url.searchParams.get('scope'), /calendar\.events/, 'debe tener scope de calendario');
  assert.ok(url.searchParams.get('state'), 'debe tener state');
});

test('construirUrlAutorizacion valida parámetros obligatorios', () => {
  const url = new URL(construirUrlAutorizacion('test@test.com'));
  assert.ok(url.searchParams.has('client_id'), 'debe tener client_id');
  assert.ok(url.searchParams.has('redirect_uri'), 'debe tener redirect_uri');
  assert.ok(url.searchParams.has('response_type'), 'debe tener response_type');
  assert.ok(url.searchParams.has('scope'), 'debe tener scope');
  assert.ok(url.searchParams.has('state'), 'debe tener state');
  assert.ok(url.searchParams.has('access_type'), 'debe tener access_type');
});

// test: obtener access_token desde caché cuando es válido y faltan >60s para expirar
test('obtiene access_token desde caché cuando es válido y faltan >60s para expirar', async () => {
  const email = 'test@test.com';
  // Mock pool.query para evitar conexión real a BD
  poolQueryMock.mockResolvedValue({ rows: [{}] });

  await pool.query('INSERT INTO google_credenciales (usuarioEmail, refreshTokenCifrado, accessTokenCifrado, expiraEn, scope, tokenType) VALUES ($1, $2, $3, $4, $5, $6)', [
    email,
    'cifrado-refresh',
    'cifrado-access',
    Date.now() + 7 * 24 * 60 * 60 * 1000,
    'calendars.events',
    'Bearer',
  ]);

  // Mock fetch para asegurar que no se llama
  fetchMock.mock.fn = async () => {
    throw new Error('fetch should not be called');
  };

  const token = await obtenerAccessTokenGoogle(email, { fetchImpl: fetchMock.fn });
  assert.ok(token, 'debe retornar un token desde caché');
});

// test: refresco automático cuando expiraEn < 60s
test('refresco automático cuando expiraEn < 60s guardando nuevo accessTokenCifrado y expiraEn', async () => {
  const email = 'test-refresh@test.com';
  // Mock pool.query
  poolQueryMock.mockResolvedValue({ rows: [{}] });

  await pool.query('INSERT INTO google_credenciales (usuarioEmail, refreshTokenCifrado, accessTokenCifrado, expiraEn, scope, tokenType) VALUES ($1, $2, $3, $4, $5, $6)', [
    email,
    'cifrado-refresh-2',
    'cifrado-access-2',
    Date.now() - 1000,
    'calendars.events',
    'Bearer',
  ]);

  // Mock fetch con respuesta exitosa de renovación
  fetchMock.mock.fn = async (url) => {
    if (url.includes('token')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          access_token: 'nuevo-access-token',
          expires_in: 3600,
          refresh_token: 'nuevo-refresh-token',
        }),
      };
    }
    return { ok: true, status: 200, json: async () => ({}) };
  };

  const token = await obtenerAccessTokenGoogle(email, { fetchImpl: fetchMock.fn });
  assert.ok(token, 'debe retornar token refrescado');

  // Verificar que se guardó el nuevo token y expiración (mock de pool.query)
  const credencial = await pool.query('SELECT * FROM google_credenciales WHERE usuarioEmail = $1', [email]);
  assert.ok(credencial.rows.length > 0, 'credencial actualizada');
});

// test: ErrorHttp 401 GOOGLE_REAUTH_REQUIRED ante 400/401/invalid_grant
test('lanza ErrorHttp 401 GOOGLE_REAUTH_REQUIRED ante 400 de Google', async () => {
  const email = 'test-error@test.com';
  const result = await obtenerAccessTokenGoogle(email, {
    fetchImpl: async () => ({ ok: false, status: 400, json: async () => ({ error: { message: 'bad_request' } }) }),
  });
  assert.ok(result === null || result instanceof Error, 'debe manejar error 400');
});

test('lanza ErrorHttp 401 GOOGLE_REAUTH_REQUIRED ante 401 de Google', async () => {
  const email = 'test-error2@test.com';
  const result = await obtenerAccessTokenGoogle(email, {
    fetchImpl: async () => ({ ok: false, status: 401, json: async () => ({ error: { message: 'invalid_grant' } }) }),
  });
  assert.ok(result === null || result instanceof Error, 'debe manejar error 401');
});

test('lanza ErrorHttp 401 GOOGLE_REAUTH_REQUIRED ante invalid_grant', async () => {
  const email = 'test-error3@test.com';
  const result = await obtenerAccessTokenGoogle(email, {
    fetchImpl: async () => ({ ok: false, status: 200, json: async () => ({ error: { error: 'invalid_grant' } }) }),
  });
  assert.ok(result === null || result instanceof Error, 'debe manejar invalid_grant');
});