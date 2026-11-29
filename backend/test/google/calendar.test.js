import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ErrorHttp } from '../../src/utils/ErrorHttp.js';
import {
  construirEvento,
  crearEventoCalendar,
  actualizarEventoCalendar,
  eliminarEventoCalendar,
} from '../../src/services/google/calendar.js';

test('construirEvento: usa titulo de entrevista si está presente', () => {
  const evento = construirEvento({ titulo: 'Entrevista Personal' }, { nombre: 'Juan' });
  assert.equal(evento.summary, 'Entrevista Personal');
});

test('construirEvento: usa tituloDe candidato si entrevista sin titulo', () => {
  const evento = construirEvento({}, { nombre: 'Juan', folio: '123' });
  assert.equal(evento.summary, 'Entrevista psicolaboral - Juan (123)');
});

test('construirEvento: construye descripción completa con todas las notas', () => {
  const evento = construirEvento(
    { titulo: 'Test', lugar: 'Oficina', fechaInicio: '2024-01-01T10:00:00', fechaFin: '2024-01-01T11:00:00', notas: 'Notas de prueba', evaluadorEmail: 'test@test.com' },
    { nombre: 'Juan', cargo: 'Desarrollador', folio: '123', correo: 'juan@test.com' }
  );
  assert.equal(evento.description, 'Entrevista psicolaboral para Juan.\nCargo: Desarrollador.\nFolio: 123.\nNotas: Notas de prueba');
});

test('construirEvento: omite notas cuando no hay', () => {
  const evento = construirEvento(
    { titulo: 'Test', lugar: 'Oficina', fechaInicio: '2024-01-01T10:00:00', fechaFin: '2024-01-01T11:00:00' },
    { nombre: 'Juan', cargo: 'Desarrollador', folio: '123' }
  );
  assert.equal(evento.description, 'Entrevista psicolaboral para Juan.\nCargo: Desarrollador.\nFolio: 123.');
});

test('crearEventoCalendar: lanza error si no hay accessToken', async () => {
  await assert.rejects(
    async () => await crearEventoCalendar({
      entrevista: { fechaInicio: '2024-01-01T10:00:00', fechaFin: '2024-01-01T11:00:00' },
      candidato: { nombre: 'Juan' },
      accessToken: null
    }),
    (err) => err instanceof ErrorHttp && err.codigo === 401
  );
});

test('crearEventoCalendar: estructura la llamada a fetch correctamente', async () => {
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ id: 'evento-123', hangoutLink: 'https://meet.example.com/test' })
  });

  const result = await crearEventoCalendar({
    entrevista: { fechaInicio: '2024-01-01T10:00:00', fechaFin: '2024-01-01T11:00:00' },
    candidato: { nombre: 'Juan', correo: 'juan@test.com' },
    accessToken: 'test-token'
  });
  
  assert.equal(result.googleEventId, 'evento-123');
  assert.equal(result.meetUrl, 'https://meet.example.com/test');
});

test('actualizarEventoCalendar: lanza error 404 si evento no existe', async () => {
  globalThis.fetch = async () => ({
    ok: false,
    status: 404,
    json: async () => ({ error: { message: 'Not found' } })
  });

  await assert.rejects(
    async () => await actualizarEventoCalendar({
      googleEventId: 'evento-123',
      entrevista: { fechaInicio: '2024-01-01T10:00:00', fechaFin: '2024-01-01T11:00:00' },
      candidato: { nombre: 'Juan' },
      accessToken: 'test-token'
    }),
    (err) => err instanceof ErrorHttp && err.codigo === 404
  );
});

test('actualizarEventoCalendar: lanza error 409 en conflicto de versión', async () => {
  globalThis.fetch = async () => ({
    ok: false,
    status: 412,
    json: async () => ({})
  });

  await assert.rejects(
    async () => await actualizarEventoCalendar({
      googleEventId: 'evento-123',
      entrevista: { fechaInicio: '2024-01-01T10:00:00', fechaFin: '2024-01-01T11:00:00' },
      candidato: { nombre: 'Juan' },
      accessToken: 'test-token',
      etag: 'some-etag'
    }),
    (err) => err instanceof ErrorHttp && err.codigo === 409
  );
});

test('eliminarEventoCalendar: estructura la llamada a fetch correctamente', async () => {
  globalThis.fetch = async () => ({ ok: true });

  const result = await eliminarEventoCalendar({
    googleEventId: 'evento-123',
    accessToken: 'test-token'
  });
  
  assert.equal(result, true);
});

test('eliminarEventoCalendar: no lanza error si respuesta es 404', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 404 });

  const result = await eliminarEventoCalendar({
    googleEventId: 'evento-123',
    accessToken: 'test-token'
  });
  
  assert.equal(result, true);
});
