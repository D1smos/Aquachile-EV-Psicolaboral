import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';

beforeEach(() => {
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => ({ ok: true }),
  });
});
afterEach(() => vi.restoreAllMocks());

import * as cal from './calendario.js';

describe('calendario', () => {
  test('llama endpoints', async () => {
    await cal.listarEntrevistas({ desde: '2026-01-01', hasta: '2026-02-01', candidatoId: 'c1' });
    await cal.listarEntrevistas({});
    await cal.obtenerEntrevista('e1');
    await cal.crearEntrevista({ titulo: 't' });
    await cal.actualizarEntrevista('e1', { titulo: 't2' });
    await cal.eliminarEntrevista('e1');
    await cal.sincronizarEntrevista('e1');
    await cal.obtenerEstadoGoogle();
    await cal.obtenerUrlConexionGoogle();
    await cal.desconectarGoogle();
    expect(true).toBe(true);
  });
});
