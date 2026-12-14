import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Kanban from './Kanban.jsx';
import { ToastProvider } from '../../context/ToastContext.jsx';

const mocks = vi.hoisted(() => ({
  obtenerKanban: vi.fn(),
  moverTarjetaKanban: vi.fn(),
}));

vi.mock('../../services/api.js', () => ({
  api: {
    obtenerKanban: mocks.obtenerKanban,
    moverTarjetaKanban: mocks.moverTarjetaKanban,
  },
}));

const authMock = vi.hoisted(() => ({ usuario: { nombre: 'Ana', rol: 'analista', email: 'analista@aquachile.cl' } }));
vi.mock('../../context/AuthContext.jsx', () => ({
  useAuth: () => ({ usuario: authMock.usuario }),
}));

const RESPUESTA = {
  ok: true,
  total: 2,
  conteos: { Pendiente: 1, 'En proceso': 1, Finalizada: 0 },
  columnas: {
    Pendiente: [
      {
        id: 'cand-1',
        folio: 'AQ-2026-00000001',
        candidato: 'Ana Pérez',
        oferta: 'Monitor Producción',
        cargo: 'Monitor Producción',
        evaluador: 'evaluador@aquachile.cl',
        evaluadorEmail: 'evaluador@aquachile.cl',
        estado: 'Pendiente',
        estadoProceso: 'Pendiente',
        actualizadoPor: 'analista@aquachile.cl',
        actualizadoEn: '2026-12-09T15:00:00.000Z',
      },
    ],
    'En proceso': [
      {
        id: 'cand-2',
        folio: 'AQ-2026-00000002',
        candidato: 'Juan Soto',
        oferta: 'Analista',
        cargo: 'Analista',
        evaluador: 'psicologo@aquachile.cl',
        evaluadorEmail: 'psicologo@aquachile.cl',
        estado: 'En proceso',
        estadoProceso: 'En Proceso',
        actualizadoPor: 'psicologo@aquachile.cl',
        actualizadoEn: '2026-12-10T10:00:00.000Z',
      },
    ],
    Finalizada: [],
  },
  tarjetas: [
    {
      id: 'cand-1',
      folio: 'AQ-2026-00000001',
      candidato: 'Ana Pérez',
      oferta: 'Monitor Producción',
      cargo: 'Monitor Producción',
      evaluador: 'evaluador@aquachile.cl',
      evaluadorEmail: 'evaluador@aquachile.cl',
      estado: 'Pendiente',
      estadoProceso: 'Pendiente',
      actualizadoPor: 'analista@aquachile.cl',
      actualizadoEn: '2026-12-09T15:00:00.000Z',
    },
    {
      id: 'cand-2',
      folio: 'AQ-2026-00000002',
      candidato: 'Juan Soto',
      oferta: 'Analista',
      cargo: 'Analista',
      evaluador: 'psicologo@aquachile.cl',
      evaluadorEmail: 'psicologo@aquachile.cl',
      estado: 'En proceso',
      estadoProceso: 'En Proceso',
      actualizadoPor: 'psicologo@aquachile.cl',
      actualizadoEn: '2026-12-10T10:00:00.000Z',
    },
  ],
};

function renderKanban() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <Kanban />
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('Kanban', () => {
  afterEach(cleanup);
  beforeEach(() => {
    mocks.obtenerKanban.mockReset();
    mocks.moverTarjetaKanban.mockReset();
    authMock.usuario = { nombre: 'Ana', rol: 'analista', email: 'analista@aquachile.cl' };
  });

  test('renderiza 3 columnas, contadores, tarjetas y trazabilidad', async () => {
    mocks.obtenerKanban.mockResolvedValue(RESPUESTA);
    renderKanban();

    expect(await screen.findByText('Tablero Kanban')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Pendiente' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'En proceso' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Finalizada' })).toBeInTheDocument();

    const colPendiente = screen.getByTestId('columna-Pendiente');
    const colProceso = screen.getByTestId('columna-En proceso');
    const colFinal = screen.getByTestId('columna-Finalizada');
    expect(within(colPendiente).getByText('1')).toBeInTheDocument();
    expect(within(colProceso).getByText('1')).toBeInTheDocument();
    expect(within(colFinal).getByText('0')).toBeInTheDocument();

    expect(screen.getByText('Ana Pérez')).toBeInTheDocument();
    expect(screen.getAllByText('Monitor Producción').length).toBeGreaterThan(0);
    expect(screen.getByText('AQ-2026-00000001')).toBeInTheDocument();
    expect(screen.getAllByText(/evaluador@aquachile.cl/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Última actualización/i).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'Ver ficha' })[0]).toHaveAttribute('href', '/candidatos/cand-1/ficha');
  });

  test('la etiqueta de estado de cada tarjeta coincide con su columna Kanban', async () => {
    mocks.obtenerKanban.mockResolvedValue(RESPUESTA);
    renderKanban();
    await screen.findByText('Ana Pérez');

    expect(within(screen.getByTestId('tarjeta-cand-1')).getByText('Pendiente')).toBeInTheDocument();
    expect(within(screen.getByTestId('tarjeta-cand-2')).getByText('En proceso')).toBeInTheDocument();
  });

  test('ignora estadoProceso y usa el estado de la columna cuando difieren', async () => {
    const tarjetaFinalizada = {
      ...RESPUESTA.tarjetas[0],
      id: 'cand-3',
      folio: 'AQ-2026-00000003',
      candidato: 'Carla Finalizada',
      estado: 'Finalizada',
      estadoProceso: 'En Proceso',
    };
    mocks.obtenerKanban.mockResolvedValue({
      ...RESPUESTA,
      tarjetas: [tarjetaFinalizada],
      columnas: { Pendiente: [], 'En proceso': [], Finalizada: [tarjetaFinalizada] },
    });
    renderKanban();
    await screen.findByText('Carla Finalizada');

    const tarjeta = screen.getByTestId('tarjeta-cand-3');
    expect(within(screen.getByTestId('columna-Finalizada')).getByTestId('tarjeta-cand-3')).toBeInTheDocument();
    expect(within(tarjeta).getByText('Finalizada')).toBeInTheDocument();
    expect(tarjeta).toHaveAttribute('data-estado-kanban', 'Finalizada');
    expect(tarjeta).toHaveAttribute('data-estado-proceso', 'En Proceso');
    expect(within(tarjeta).queryByText('En Proceso')).not.toBeInTheDocument();
  });

  test('actualiza la etiqueta de estado al mover la tarjeta', async () => {
    const user = userEvent.setup();
    mocks.obtenerKanban.mockResolvedValue(RESPUESTA);
    mocks.moverTarjetaKanban.mockResolvedValue({ ok: true, tarjeta: { id: 'cand-1', estado: 'En proceso' } });
    renderKanban();
    await screen.findByText('Ana Pérez');

    await user.click(within(screen.getByTestId('tarjeta-cand-1')).getByRole('button', { name: 'Avanzar a En proceso' }));

    expect(within(screen.getByTestId('columna-En proceso')).getByTestId('tarjeta-cand-1')).toBeInTheDocument();
    expect(within(screen.getByTestId('tarjeta-cand-1')).getByText('En proceso')).toBeInTheDocument();
  });

  test('conserva el estado del proceso al reconciliar el movimiento con el backend', async () => {
    const user = userEvent.setup();
    mocks.obtenerKanban.mockResolvedValue(RESPUESTA);
    mocks.moverTarjetaKanban.mockResolvedValue({
      ok: true,
      tarjeta: { id: 'cand-1', estado: 'En proceso', estadoProceso: 'En Proceso' },
    });
    renderKanban();
    await screen.findByText('Ana Pérez');

    const tarjeta = screen.getByTestId('tarjeta-cand-1');
    expect(tarjeta).toHaveAttribute('data-estado-proceso', 'Pendiente');
    await user.click(within(tarjeta).getByRole('button', { name: 'Avanzar a En proceso' }));

    await waitFor(() => {
      const movida = screen.getByTestId('tarjeta-cand-1');
      expect(movida).toHaveAttribute('data-estado-kanban', 'En proceso');
      expect(movida).toHaveAttribute('data-estado-proceso', 'En Proceso');
      expect(within(movida).getByText('En proceso')).toBeInTheDocument();
    });
  });

  test('mantiene separados el estado Kanban y el estado del proceso', async () => {
    const user = userEvent.setup();
    mocks.obtenerKanban.mockResolvedValue(RESPUESTA);
    mocks.moverTarjetaKanban.mockResolvedValue({
      ok: true,
      tarjeta: { id: 'cand-1', estado: 'Finalizada', estadoProceso: 'Aprobado' },
    });
    renderKanban();
    await screen.findByText('Ana Pérez');

    const tarjeta = screen.getByTestId('tarjeta-cand-1');
    await user.selectOptions(within(tarjeta).getByLabelText('Mover a'), 'Finalizada');
    await user.click(within(tarjeta).getByRole('button', { name: 'Mover' }));

    await waitFor(() => {
      const movida = screen.getByTestId('tarjeta-cand-1');
      expect(within(movida).getByText('Finalizada')).toBeInTheDocument();
      expect(movida).toHaveAttribute('data-estado-kanban', 'Finalizada');
      expect(movida).toHaveAttribute('data-estado-proceso', 'Aprobado');
      expect(within(movida).queryByText('Aprobado')).not.toBeInTheDocument();
    });
  });

  test('mueve tarjeta por selector/botón con payload exacto y actualiza UI', async () => {
    const user = userEvent.setup();
    mocks.obtenerKanban.mockResolvedValue(RESPUESTA);
    mocks.moverTarjetaKanban.mockResolvedValue({
      ok: true,
      mensaje: 'Evaluación movida a "En proceso"',
      tarjeta: { id: 'cand-1', estado: 'En proceso', evaluador: 'evaluador@aquachile.cl', actualizadoEn: '2026-12-10T12:00:00.000Z' },
    });
    renderKanban();
    await screen.findByText('Ana Pérez');

    const tarjeta = screen.getByTestId('tarjeta-cand-1');
    await user.selectOptions(within(tarjeta).getByLabelText('Mover a'), 'En proceso');
    await user.type(within(tarjeta).getByLabelText('Motivo / observación (opcional)'), 'Asignación de evaluador');
    await user.click(within(tarjeta).getByRole('button', { name: 'Mover' }));

    await waitFor(() => expect(mocks.moverTarjetaKanban).toHaveBeenCalledWith('cand-1', {
      estado: 'En proceso',
      evaluadorId: 'evaluador@aquachile.cl',
      motivo: 'Asignación de evaluador',
    }));
    await waitFor(() => expect(within(screen.getByTestId('columna-En proceso')).getByText('Ana Pérez')).toBeInTheDocument());
  });

  test('movimiento optimista por boton rapido de 1 clic y confirmacion al resolver PATCH', async () => {
    const user = userEvent.setup();
    let resolver;
    const pendiente = new Promise((resolve) => { resolver = resolve; });
    mocks.obtenerKanban.mockResolvedValue(RESPUESTA);
    mocks.moverTarjetaKanban.mockReturnValue(pendiente);
    renderKanban();
    await screen.findByText('Ana Pérez');

    const tarjeta = screen.getByTestId('tarjeta-cand-1');
    await user.click(within(tarjeta).getByRole('button', { name: 'Avanzar a En proceso' }));

    expect(within(screen.getByTestId('columna-En proceso')).getByText('Ana Pérez')).toBeInTheDocument();
    expect(mocks.moverTarjetaKanban).toHaveBeenCalledWith('cand-1', { estado: 'En proceso', evaluadorId: 'evaluador@aquachile.cl' });

    resolver({ ok: true, mensaje: 'Evaluación movida a "En proceso"', tarjeta: { id: 'cand-1', estado: 'En proceso' } });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Evaluación movida a "En proceso"'));
    expect(within(screen.getByTestId('columna-En proceso')).getByText('Ana Pérez')).toBeInTheDocument();
  });

  test('rollback automatico si falla PATCH y muestra error', async () => {
    const user = userEvent.setup();
    mocks.obtenerKanban.mockResolvedValue(RESPUESTA);
    mocks.moverTarjetaKanban.mockRejectedValue({ message: 'No se pudo mover la tarjeta.' });
    renderKanban();
    await screen.findByText('Ana Pérez');

    const tarjeta = screen.getByTestId('tarjeta-cand-1');
    await user.click(within(tarjeta).getByRole('button', { name: 'Avanzar a En proceso' }));

    await waitFor(() => expect(mocks.moverTarjetaKanban).toHaveBeenCalled());
    await waitFor(() => expect(within(screen.getByTestId('columna-Pendiente')).getByText('Ana Pérez')).toBeInTheDocument());
    expect(screen.getByRole('status')).toHaveTextContent('No se pudo mover la tarjeta.');
  });

  test('al mover no muestra carga del tablero ni dispara GET adicional', async () => {
    const user = userEvent.setup();
    mocks.obtenerKanban.mockResolvedValue(RESPUESTA);
    mocks.moverTarjetaKanban.mockResolvedValue({ ok: true, mensaje: 'ok', tarjeta: { id: 'cand-1', estado: 'En proceso' } });
    renderKanban();
    await screen.findByText('Ana Pérez');
    expect(mocks.obtenerKanban).toHaveBeenCalledTimes(1);

    await user.click(within(screen.getByTestId('tarjeta-cand-1')).getByRole('button', { name: 'Avanzar a En proceso' }));

    await waitFor(() => expect(mocks.moverTarjetaKanban).toHaveBeenCalledTimes(1));
    expect(mocks.obtenerKanban).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Cargando tablero Kanban…')).not.toBeInTheDocument();
  });

  test('mueve tarjeta por drag and drop y llama PATCH', async () => {
    mocks.obtenerKanban.mockResolvedValue(RESPUESTA);
    mocks.moverTarjetaKanban.mockResolvedValue({ ok: true, tarjeta: { id: 'cand-1', estado: 'Finalizada' } });
    renderKanban();
    await screen.findByText('Ana Pérez');

    const tarjeta = screen.getByTestId('tarjeta-cand-1');
    const destino = screen.getByTestId('columna-Finalizada');
    const dataTransfer = { data: {}, setData(key, value) { this.data[key] = value; }, getData(key) { return this.data[key]; }, effectAllowed: 'move' };

    fireEvent.dragStart(tarjeta, { dataTransfer });
    fireEvent.dragOver(destino, { dataTransfer });
    fireEvent.drop(destino, { dataTransfer });

    await waitFor(() => expect(mocks.moverTarjetaKanban).toHaveBeenCalledWith('cand-1', expect.objectContaining({ estado: 'Finalizada' })));
  });

  test('no dispara PATCH al soltar en la misma columna y no envía evaluadorId inválido', async () => {
    const sinAsignar = {
      ...RESPUESTA,
      tarjetas: [{ ...RESPUESTA.tarjetas[0], evaluador: 'Sin asignar', evaluadorEmail: null }],
      columnas: { ...RESPUESTA.columnas, Pendiente: [{ ...RESPUESTA.columnas.Pendiente[0], evaluador: 'Sin asignar', evaluadorEmail: null }] },
    };
    mocks.obtenerKanban.mockResolvedValue(sinAsignar);
    mocks.moverTarjetaKanban.mockResolvedValue({ ok: true, tarjeta: { id: 'cand-1', estado: 'En proceso' } });
    renderKanban();
    await screen.findByText('Ana Pérez');

    const tarjeta = screen.getByTestId('tarjeta-cand-1');
    const mismaColumna = screen.getByTestId('columna-Pendiente');
    const dataTransfer = { data: {}, setData(k, v) { this.data[k] = v; }, getData(k) { return this.data[k]; }, effectAllowed: 'move' };
    fireEvent.dragStart(tarjeta, { dataTransfer });
    fireEvent.drop(mismaColumna, { dataTransfer });
    await new Promise((r) => setTimeout(r, 50));
    expect(mocks.moverTarjetaKanban).not.toHaveBeenCalled();

    const user = userEvent.setup();
    await user.selectOptions(within(tarjeta).getByLabelText('Mover a'), 'En proceso');
    await user.click(within(tarjeta).getByRole('button', { name: 'Mover' }));
    await waitFor(() => expect(mocks.moverTarjetaKanban).toHaveBeenCalledTimes(1));
    expect(mocks.moverTarjetaKanban).toHaveBeenCalledWith('cand-1', { estado: 'En proceso' });
  });

  test('maneja error de API sin crashear', async () => {
    mocks.obtenerKanban.mockRejectedValue({ message: 'No autorizado', codigo: 403 });
    renderKanban();
    expect(await screen.findByRole('alert')).toHaveTextContent('No autorizado');
    expect(screen.getByRole('button', { name: /Reintentar/i })).toBeInTheDocument();
  });

  test('modo solo lectura para jefatura: sin mover ni arrastrar', async () => {
    authMock.usuario = { nombre: 'Jefa', rol: 'jefatura', email: 'jefatura@aquachile.cl' };
    mocks.obtenerKanban.mockResolvedValue(RESPUESTA);
    renderKanban();
    await screen.findByText('Ana Pérez');

    expect(screen.getByText('Modo Solo Lectura — Sin permisos de modificación')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mover' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Mover a')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Avanzar a/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Volver a/i })).not.toBeInTheDocument();
    expect(screen.getByTestId('tarjeta-cand-1')).toHaveAttribute('draggable', 'false');
  });
});
