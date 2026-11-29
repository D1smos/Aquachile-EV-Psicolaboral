import test from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'secreto-calendar-aquachile';
process.env.GOOGLE_HABILITADO = 'true';
process.env.GOOGLE_CLIENT_ID = 'cliente-prueba';
process.env.GOOGLE_CLIENT_SECRET = 'secreto-prueba';
process.env.GOOGLE_CALENDAR_ID = 'primary';
process.env.CALENDAR_TIMEZONE = 'America/Santiago';

import {
  actualizarEventoCalendar,
  construirEvento,
  crearEventoCalendar,
  eliminarEventoCalendar,
} from '../src/services/google/calendar.js';

const entrevista = {
  fechaInicio: '2026-12-01T13:00:00.000Z',
  fechaFin: '2026-12-01T14:00:00.000Z',
  timezone: 'America/Santiago',
  evaluadorEmail: 'evaluador@aquachile.cl',
  titulo: 'Entrevista inicial',
  lugar: 'Sala 1',
  notas: 'Llevar antecedentes',
};

const candidato = {
  nombre: 'Ana Pérez',
  folio: 'AQ-2026-00000001',
  correo: 'ana@correo.cl',
  cargo: 'Monitor Producción',
};

test('envía header If-Match al actualizar un evento con etag', async () => {
  let opciones = null;
  const fetchImpl = async (url, opts) => {
    opciones = opts;
    return {
      ok: true,
      status: 200,
      json: async () => ({
        id: 'evento-123',
        etag: 'some-etag-value',
        hangoutLink: 'https://meet.google.com/xyz',
      }),
    };
  };

  const resultado = await actualizarEventoCalendar({
    googleEventId: 'evento-123',
    entrevista,
    candidato,
    accessToken: 'token',
    fetchImpl,
    calendarId: 'primary',
    etag: 'antiguo-etag',
  });

  assert.ok(opciones.headers['If-Match'] === 'antiguo-etag', 'debe enviar header If-Match');
  assert.equal(resultado.etag, 'some-etag-value', 'debe retornar nuevo etag');
});

test('lanza ErrorHttp 409 GOOGLE_EVENT_CONFLICT ante respuesta 412 de Google', async () => {
  const fetchImpl = async (url, opts) => {
    // Simula respuesta 412 Precondition Failed
    return {
      ok: false,
      status: 412,
      headers: new Map([['ETag', 'some-etag']]),
      json: async () => ({ error: { message: 'Precondition failed' } }),
    };
  };

  await assert.rejects(
    () =>
      actualizarEventoCalendar({
        googleEventId: 'evento-123',
        entrevista,
        candidato,
        accessToken: 'token',
        fetchImpl,
        calendarId: 'primary',
        etag: 'algún-etag',
      }),
    (error) => {
      assert.ok(error.codigo === 409 || error.codigo === 'GOOGLE_EVENT_CONFLICT', 'código de error debe ser 409 o GOOGLE_EVENT_CONFLICT');
      assert.equal(error.message, 'Conflicto de versión en el evento de Google Calendar', 'mensaje debe indicar conflicto');
      assert.equal(error.codigo, 409, 'codigo debe ser 409');
      return true;
    },
  );
});

test('usa estrictamente el calendarId guardado sin fallback a primary', async () => {
  // Cuando la entrevista tiene calendarId 'primary', debe usarse ese y no otro
  const fetchImpl = async (url, opts) => {
    // Primero intenta con el calendarId guardado (primary)
    return {
      ok: true,
      status: 200,
      json: async () => ({
        id: 'evento-456',
        etag: 'nuevo-etag',
        hangoutLink: 'https://meet.google.com/abc',
      }),
    };
  };

  const entrevistaConCalendarId = {
    ...entrevista,
    calendarId: 'primary',
  };

  const resultado = await actualizarEventoCalendar({
    googleEventId: 'evento-123',
    entrevista: entrevistaConCalendarId,
    candidato,
    accessToken: 'token',
    fetchImpl,
    calendarId: 'primary',
    etag: undefined,
  });

  // Debe haberse llamado con calendarId 'primary', no con ningún otro
  assert.equal(resultado.calendarId, 'primary', 'debe usar el calendarId guardado');
  assert.equal(resultado.googleEventId, 'evento-456', 'debe actualizar el googleEventId');
});

test('crea evento y devuelve googleEventId, meetUrl, etag y calendarId', async () => {
  let solicitud = null;
  const fetchImpl = async (url, opts) => {
    solicitud = { url, opts };
    return {
      ok: true,
      status: 200,
      json: async () => ({
        id: 'evento-nuevo',
        hangoutLink: 'https://meet.google.com/abc-defg-hij',
        etag: 'etag-del-nuevo-event',
      }),
    };
  };

  const resultado = await crearEventoCalendar({
    entrevista,
    candidato,
    accessToken: 'token',
    fetchImpl,
    calendarId: 'primary',
  });

  assert.equal(resultado.googleEventId, 'evento-nuevo', 'debe tener googleEventId');
  assert.equal(resultado.meetUrl, 'https://meet.google.com/abc-defg-hij', 'debe tener meetUrl');
  assert.equal(resultado.etag, 'etag-del-nuevo-event', 'debe tener etag');
  assert.equal(resultado.calendarId, 'primary', 'debe tener calendarId primary');
  assert.match(solicitud.url, /calendars\/primary\/events/, 'URL debe ser del calendario primary');
});

test('actualiza evento y devuelve googleEventId, meetUrl, evento, calendarId, etag', async () => {
  let solicitud = null;
  const fetchImpl = async (url, opts) => {
    solicitud = { url, opts };
    return {
      ok: true,
      status: 200,
      json: async () => ({
        id: 'evento-actualizado',
        hangoutLink: 'https://meet.google.com/xyz',
        etag: 'nuevo-etag-actualizado',
      }),
    };
  };

  const resultado = await actualizarEventoCalendar({
    googleEventId: 'evento-123',
    entrevista,
    candidato,
    accessToken: 'token',
    fetchImpl,
    calendarId: 'primary',
    etag: 'etag-anterior',
  });

  assert.equal(resultado.googleEventId, 'evento-actualizado');
  assert.equal(resultado.meetUrl, 'https://meet.google.com/xyz');
  assert.equal(resultado.etag, 'nuevo-etag-actualizado', 'debe retornar el etag actualizado');
  assert.equal(resultado.calendarId, 'primary', 'debe mantener calendarId primary');
  assert.match(solicitud.url, /calendars\/primary\/events/, 'URL debe seguir usando primary');
});

test('propaga error 404 cuando el evento no existe', async () => {
  const fetchImpl = async () => ({
    ok: false,
    status: 404,
    json: async () => ({ error: { message: 'Not Found' } }),
  });

  await assert.rejects(
    () =>
      actualizarEventoCalendar({
        googleEventId: 'evento-inexistente',
        entrevista,
        candidato,
        accessToken: 'token',
        fetchImpl,
        calendarId: 'primary',
        etag: undefined,
      }),
    (error) => error.codigo === 404,
  );
});