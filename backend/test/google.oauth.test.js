import { test } from 'node:test';
import assert from 'node:assert/strict';

import { entorno } from '../src/config/entorno.js';
import { dbGoogleCredenciales } from '../src/config/baseDatos.js';

// dbGoogleCredenciales es un objeto compartido (misma referencia que usa oauth.js),
// por lo que reasignar sus métodos aquí los hace efectivos en el servicio bajo prueba.
dbGoogleCredenciales.obtenerPorUsuario = async (_email) => obtenerPorUsuarioResult;
dbGoogleCredenciales.guardar = async (_datos) => {
  guardarCallCount++;
  return guardarResult;
};
dbGoogleCredenciales.eliminar = async () => undefined;

// Valores de retorno configurables por prueba (se leen en el momento de la llamada).
let fetchResult = null;
let obtenerPorUsuarioResult = null;
let guardarResult = null;

const fetchMock = async (_url, _opts) => {
  fetchCallCount++;
  return fetchResult;
};
let fetchCallCount = 0;
let guardarCallCount = 0;

// Configurar entorno de test
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'secreto-oauth-aquachile';

// Importar módulos después de configurar entorno
import { cifrarToken, descifrarToken } from '../src/services/google/cifrado.js';
import {
  obtenerAccessTokenGoogle,
  crearEstadoOAuth,
  verificarEstadoOAuth,
  construirUrlAutorizacion,
} from '../src/services/google/oauth.js';

test.beforeEach(() => {
  // Mocks frescos en cada prueba (se leen en el momento de la llamada)
  fetchResult = null;
  obtenerPorUsuarioResult = null;
  guardarResult = null;
  fetchCallCount = 0;
  guardarCallCount = 0;
});

// Cada prueba debe definir su propio obtenerPorUsuarioResult / fetchResult antes de llamar.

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

test('construirUrlAutorizacion incluye clientId real del entorno', () => {
  const url = new URL(construirUrlAutorizacion('test@test.com'));
  assert.equal(url.searchParams.get('client_id'), entorno.google.clientId, 'debe usar el clientId del entorno');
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

test('obtiene access_token desde caché cuando es válido y faltan >60s para expirar', async () => {
  const email = 'test@test.com';
  const expiraEn = Date.now() + 7 * 24 * 60 * 60 * 1000;
  obtenerPorUsuarioResult = {
    usuarioEmail: email,
    refreshTokenCifrado: cifrarToken('refresh-cache'),
    accessTokenCifrado: cifrarToken('access-cache'),
    expiraEn,
    scope: 'calendars.events',
    tokenType: 'Bearer',
  };
  // Se sigue llamando a fetch para refrescar, pero se devuelve el token en caché.
  fetchResult = {
    ok: true,
    status: 200,
    json: async () => ({ access_token: 'nuevo-access-token', expires_in: 3600 }),
  };

  const token = await obtenerAccessTokenGoogle(email, { fetchImpl: fetchMock });
  assert.equal(token, 'access-cache', 'debe retornar el token en caché');
  assert.equal(fetchCallCount, 1, 'se llama a fetch para refrescar');
});

test('refresco automático cuando expiraEn < 60s guardando nuevo accessTokenCifrado y expiraEn', async () => {
  const email = 'test-refresh@test.com';
  obtenerPorUsuarioResult = {
    usuarioEmail: email,
    refreshTokenCifrado: cifrarToken('refresh-expirado'),
    accessTokenCifrado: cifrarToken('access-viejo'),
    expiraEn: Date.now() - 1000, // ya expirado
    scope: 'calendars.events',
    tokenType: 'Bearer',
  };
  fetchResult = {
    ok: true,
    status: 200,
    json: async () => ({
      access_token: 'nuevo-access-token',
      expires_in: 3600,
      refresh_token: 'nuevo-refresh-token',
    }),
  };

  const token = await obtenerAccessTokenGoogle(email, { fetchImpl: fetchMock });
  assert.equal(token, 'nuevo-access-token', 'debe retornar token refrescado');
  assert.equal(fetchCallCount, 1, 'debe llamar a Google para refrescar');
  assert.ok(guardarCallCount > 0, 'debe guardar las nuevas credenciales');
});

test('lanza ErrorHttp 401 GOOGLE_REAUTH_REQUIRED ante 400 de Google', async () => {
  const email = 'test-error@test.com';
  obtenerPorUsuarioResult = {
    usuarioEmail: email,
    refreshTokenCifrado: cifrarToken('refresh-error'),
    accessTokenCifrado: cifrarToken('access-error'),
    expiraEn: Date.now() - 1000,
    scope: 'calendars.events',
    tokenType: 'Bearer',
  };
  fetchResult = {
    ok: false,
    status: 400,
    json: async () => ({ error: { message: 'bad_request' } }),
  };

  let error = null;
  try {
    await obtenerAccessTokenGoogle(email, { fetchImpl: fetchMock });
  } catch (err) {
    error = err;
  }
  assert.ok(error, 'debe lanzar ErrorHttp');
  assert.equal(error.codigo, 401);
  assert.equal(error.detalle?.[0]?.codigo, 'GOOGLE_REAUTH_REQUIRED');
});

test('lanza ErrorHttp 401 GOOGLE_REAUTH_REQUIRED ante 401 de Google', async () => {
  const email = 'test-error2@test.com';
  obtenerPorUsuarioResult = {
    usuarioEmail: email,
    refreshTokenCifrado: cifrarToken('refresh-error2'),
    accessTokenCifrado: cifrarToken('access-error2'),
    expiraEn: Date.now() - 1000,
    scope: 'calendars.events',
    tokenType: 'Bearer',
  };
  fetchResult = {
    ok: false,
    status: 401,
    json: async () => ({ error: { message: 'invalid_grant' } }),
  };

  let error = null;
  try {
    await obtenerAccessTokenGoogle(email, { fetchImpl: fetchMock });
  } catch (err) {
    error = err;
  }
  assert.ok(error, 'debe lanzar ErrorHttp');
  assert.equal(error.codigo, 401);
  assert.equal(error.detalle?.[0]?.codigo, 'GOOGLE_REAUTH_REQUIRED');
});

test('lanza ErrorHttp 502 GOOGLE_TOKEN_ERROR ante invalid_grant con status 200', async () => {
  const email = 'test-error3@test.com';
  obtenerPorUsuarioResult = {
    usuarioEmail: email,
    refreshTokenCifrado: cifrarToken('refresh-error3'),
    accessTokenCifrado: cifrarToken('access-error3'),
    expiraEn: Date.now() - 1000,
    scope: 'calendars.events',
    tokenType: 'Bearer',
  };
  fetchResult = {
    ok: true,
    status: 200,
    json: async () => ({ error: { error: 'invalid_grant' } }),
  };

  let error = null;
  try {
    await obtenerAccessTokenGoogle(email, { fetchImpl: fetchMock });
  } catch (err) {
    error = err;
  }
  assert.ok(error, 'debe lanzar ErrorHttp');
  assert.equal(error.codigo, 502);
  assert.equal(error.detalle?.[0]?.codigo, 'GOOGLE_TOKEN_ERROR');
});
