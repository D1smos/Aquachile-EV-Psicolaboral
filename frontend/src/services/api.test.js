import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

import { guardarToken, obtenerToken, limpiarToken, api } from './api.js';

describe('api helpers', () => {
  test('guardar/obtener/limpiar token', () => {
    guardarToken('abc');
    expect(obtenerToken()).toBe('abc');
    limpiarToken();
    expect(obtenerToken()).toBeNull();
  });
});

describe('api.get', () => {
  test('envía Authorization cuando hay token y parsea JSON', async () => {
    guardarToken('tok123');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ ok: true, data: 1 }),
    });
    global.fetch = fetchMock;

    const res = await api.get('/foo');
    expect(res).toEqual({ ok: true, data: 1 });
    expect(fetchMock).toHaveBeenCalled();
    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/foo');
    expect(opts.headers.Authorization).toBe('Bearer tok123');
  });

  test('maneja 401', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ mensaje: 'no auth' }),
    });
    await expect(api.get('/foo')).rejects.toMatchObject({ codigo: 401, message: 'no auth' });
  });

  test('maneja 403/404/500', async () => {
    for (const status of [403, 404, 500]) {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ mensaje: `err ${status}` }),
      });
      await expect(api.get('/foo')).rejects.toMatchObject({ codigo: status });
    }
  });

  test('maneja error de red', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('net'));
    await expect(api.get('/foo')).rejects.toThrow(/conectar/i);
  });
});

describe('api.blob/descargar/abrir', () => {
  test('blob retorna Blob', async () => {
    const blob = new Blob(['x'], { type: 'text/plain' });
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'text/plain' }),
      blob: async () => blob,
    });
    const res = await api.blob('/foo');
    expect(res).toBe(blob);
  });

  test('descargar crea enlace y revoca url', async () => {
    const blob = new Blob(['x'], { type: 'text/plain' });
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'text/plain' }),
      blob: async () => blob,
    });
    const createObjectURL = vi.fn(() => 'blob:url');
    const revokeObjectURL = vi.fn();
    global.URL.createObjectURL = createObjectURL;
    global.URL.revokeObjectURL = revokeObjectURL;
    const click = vi.fn();
    const append = vi.fn();
    const remove = vi.fn();
    vi.spyOn(document, 'createElement').mockReturnValue({ href: '', download: '', click, remove });
    vi.spyOn(document.body, 'appendChild').mockImplementation(append);

    await api.descargar('/foo', 'archivo.txt');
    expect(click).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalled();
  });

  test('abrir abre en nueva pestaña', async () => {
    const blob = new Blob(['x'], { type: 'application/pdf' });
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/pdf' }),
      blob: async () => blob,
    });
    const createObjectURL = vi.fn(() => 'blob:url');
    const revokeObjectURL = vi.fn();
    global.URL.createObjectURL = createObjectURL;
    global.URL.revokeObjectURL = revokeObjectURL;
    const openSpy = vi.fn(() => ({}));
    global.window.open = openSpy;

    await api.abrir('/foo');
    expect(openSpy).toHaveBeenCalledWith('blob:url', '_blank', 'noopener');
  });
});

describe('api.descargarCv', () => {
  test('abre PDF en nueva pestaña', async () => {
    const blob = new Blob(['x'], { type: 'application/pdf' });
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/pdf' }),
      blob: async () => blob,
    });
    const createObjectURL = vi.fn(() => 'blob:url2');
    const revokeObjectURL = vi.fn();
    global.URL.createObjectURL = createObjectURL;
    global.URL.revokeObjectURL = revokeObjectURL;
    const openSpy = vi.fn(() => ({}));
    global.window.open = openSpy;

    await api.descargarCv('c1', 'a1', 'cv.pdf');
    expect(openSpy).toHaveBeenCalledWith('blob:url2', '_blank', 'noopener,noreferrer');
  });
});

describe('api.auth y métodos restantes', () => {
  beforeEach(() => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ ok: true, ofertas: [], candidatos: [], token: 't', usuario: { rol: 'jefatura' } }),
    });
  });

  test('loginEntraId envía payload exacto a /api/auth/entra-id', async () => {
    await api.loginEntraId('jefatura@aquachile.cl');
    const [url, opts] = global.fetch.mock.calls[0];
    expect(url).toBe('/api/auth/entra-id');
    expect(opts.method).toBe('POST');
    expect(JSON.parse(opts.body)).toEqual({ email: 'jefatura@aquachile.cl' });
  });

  test('resumenJefatura envía solo filtros no vacíos', async () => {
    await api.resumenJefatura({ evaluadorId: 'evaluador@aquachile.cl', estado: 'En Proceso', desde: '', hasta: '2026-12-31' });
    const [url] = global.fetch.mock.calls.at(-1);
    expect(url).toBe('/api/jefatura/resumen?evaluadorId=evaluador%40aquachile.cl&estado=En+Proceso&hasta=2026-12-31');
  });

  test('kanban usa endpoints y payload exactos', async () => {
    await api.obtenerKanban({ estado: 'Pendiente', evaluadorId: 'evaluador@aquachile.cl', q: 'Ana' });
    let [url, opts] = global.fetch.mock.calls.at(-1);
    expect(url).toBe('/api/kanban?estado=Pendiente&evaluadorId=evaluador%40aquachile.cl&q=Ana');
    expect(opts.method).toBe('GET');

    await api.moverTarjetaKanban('cand-1', { estado: 'En proceso', evaluadorId: 'evaluador@aquachile.cl', motivo: 'Asignación' });
    [url, opts] = global.fetch.mock.calls.at(-1);
    expect(url).toBe('/api/kanban/cand-1');
    expect(opts.method).toBe('PATCH');
    expect(JSON.parse(opts.body)).toEqual({ estado: 'En proceso', evaluadorId: 'evaluador@aquachile.cl', motivo: 'Asignación' });
  });

  test('sube documento de carpeta privada con FormData y campos exactos', async () => {
    const fd = new FormData();
    fd.append('tipo', 'notas_entrevista');
    fd.append('autorizacionTranscripcion', 'true');
    fd.append('archivo', new Blob(['x'], { type: 'application/pdf' }), 'notas.pdf');
    await api.subirDocumentoCandidato('cand-9', fd);
    const [url, opts] = global.fetch.mock.calls.at(-1);
    expect(url).toBe('/api/candidatos/cand-9/documentos');
    expect(opts.method).toBe('POST');
    expect(opts.body).toBe(fd);
    const headers = opts.headers instanceof Headers ? Object.fromEntries(opts.headers.entries()) : opts.headers;
    expect(headers['content-type'] ?? headers['Content-Type']).toBeUndefined();
  });

  test('llama endpoints de ofertas y candidatos', async () => {
    await api.login({ email: 'a@a.cl', password: 'x' });
    await api.loginEntraId('jefatura@aquachile.cl');
    await api.resumenJefatura({ evaluadorId: 'evaluador@aquachile.cl', estado: '', desde: '2026-11-01', hasta: '' });
    await api.ofertasPublicas({ q: 'x' });
    await api.ofertaPublica('o1');
    await api.ofertasPrivadas();
    await api.crearOferta({ titulo: 't' });
    await api.actualizarOferta('o1', { titulo: 't2' });
    await api.cambiarEstadoOferta('o1', 'publicada');
    await api.cambiarEstadoOferta('o1', { estado: 'cerrada', motivoCierre: 'cupos_cubiertos', fechaCierre: '2026-12-11' });
    await api.eliminarOferta('o1');
    await api.get('/candidatos');
    await api.post('/candidatos', { nombre: 'Ana' });
    await api.patch('/candidatos/1/estado', { estado: 'Aprobado' });
    await api.put('/candidatos/1', { nombre: 'Ana2' });
    await api.eliminar('/candidatos/1');
    await api.get('/catalogos');
    await api.get('/catalogos/evaluacion');
    await api.get('/candidatos/1/historial');
    await api.post('/candidatos/1/evaluacion', { respuestas: {} });
    await api.post('/candidatos/1/asistente', {});
    await api.get('/candidatos/1/ficha');
    await api.get('/candidatos/comparar?cargo=x');
    await api.get('/candidatos/exportar.csv');
    expect(global.fetch).toHaveBeenCalled();
  });
});
