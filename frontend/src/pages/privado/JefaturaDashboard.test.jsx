import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import JefaturaDashboard from './JefaturaDashboard.jsx';
import { ToastProvider } from '../../context/ToastContext.jsx';

const mocks = vi.hoisted(() => ({
  resumenJefatura: vi.fn(),
}));

vi.mock('../../services/api.js', () => ({
  api: { resumenJefatura: mocks.resumenJefatura },
}));

const RESUMEN = {
  ok: true,
  generadoEn: '2026-12-10T12:00:00.000Z',
  filtros: { evaluadorId: '', estado: '', desde: '', hasta: '' },
  totales: {
    postulaciones: 42,
    solicitudesPendientes: 10,
    entrevistasAgendadas: 8,
    procesosEnCurso: 15,
    evaluacionesFinalizadas: 17,
    casosAtrasados: 3,
  },
  cargaPorEvaluador: [
    { evaluador: 'evaluador@aquachile.cl', total: 20, pendientes: 5, enProceso: 8, finalizadas: 7 },
    { evaluador: 'psicologo@aquachile.cl', total: 10, pendientes: 2, enProceso: 3, finalizadas: 5 },
  ],
  casosAtrasados: [
    {
      id: 'c1',
      folio: 'AQ-2026-00000001',
      candidato: 'Ana Pérez',
      oferta: 'Monitor Producción',
      evaluador: 'evaluador@aquachile.cl',
      estado: 'En Proceso',
      fechaPostulacion: '2026-11-20T09:00:00.000Z',
      fechaLimite: '2026-11-27T09:00:00.000Z',
      diasAtraso: 13,
    },
  ],
};

function renderPagina() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <JefaturaDashboard />
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('JefaturaDashboard', () => {
  afterEach(cleanup);
  beforeEach(() => {
    mocks.resumenJefatura.mockReset();
  });

  test('renderiza KPIs, carga por evaluador y casos atrasados', async () => {
    mocks.resumenJefatura.mockResolvedValue(RESUMEN);
    const { container } = renderPagina();

    expect(await screen.findByText('Panel de Jefatura')).toBeInTheDocument();
    expect(screen.getAllByText('Modo Solo Lectura — Sin permisos de modificación').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Postulaciones totales').length).toBeGreaterThan(0);
    expect(screen.getAllByText('42').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Solicitudes pendientes').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Entrevistas agendadas').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Evaluaciones en proceso').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Evaluaciones finalizadas').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Alertas / retrasos').length).toBeGreaterThan(0);

    expect(container.querySelectorAll('.jefatura-kpi')).toHaveLength(6);
    expect(container.querySelector('.jefatura-kpis')).toBeInTheDocument();
    expect(container.querySelector('.jefatura-filtros-card')).toBeInTheDocument();
    expect(container.querySelector('.jefatura-filtros')).toBeInTheDocument();
    expect(container.querySelector('.jefatura-filtros-botones')).toBeInTheDocument();
    expect(container.querySelectorAll('.jefatura-tabla')).toHaveLength(2);
    expect(container.querySelectorAll('.jefatura-tabla-wrap')).toHaveLength(2);

    expect(screen.getAllByText('evaluador@aquachile.cl').length).toBeGreaterThan(0);
    expect(screen.getAllByText('psicologo@aquachile.cl').length).toBeGreaterThan(0);
    expect(screen.getByText('AQ-2026-00000001')).toBeInTheDocument();
    expect(screen.getByText('Ana Pérez')).toBeInTheDocument();
    expect(screen.getByText('Monitor Producción')).toBeInTheDocument();
    expect(screen.getAllByText('13').length).toBeGreaterThan(0);
  });

  test('filtra la carga por evaluadores con atrasos', async () => {
    const user = userEvent.setup();
    mocks.resumenJefatura.mockResolvedValue(RESUMEN);
    const { container } = renderPagina();
    await screen.findByText('Panel de Jefatura');

    await user.selectOptions(screen.getByLabelText('Filtrar por carga'), 'atrasos');

    const tablaCarga = container.querySelectorAll('.jefatura-tabla')[0];
    const filas = tablaCarga.querySelectorAll('tbody tr');
    expect(filas).toHaveLength(1);
    expect(filas[0]).toHaveTextContent('evaluador@aquachile.cl');
    expect(filas[0]).not.toHaveTextContent('psicologo@aquachile.cl');
  });

  test('presenta los seis indicadores como tarjetas métricas con icono y valor', async () => {
    mocks.resumenJefatura.mockResolvedValue(RESUMEN);
    const { container } = renderPagina();
    await screen.findByText('Panel de Jefatura');

    const tarjetas = [...container.querySelectorAll('.jefatura-kpi')];
    expect(tarjetas).toHaveLength(6);
    expect(tarjetas.map((tarjeta) => tarjeta.querySelector('.jefatura-kpi-valor')?.textContent)).toEqual([
      '42', '10', '8', '15', '17', '3',
    ]);
    expect(tarjetas.map((tarjeta) => tarjeta.querySelector('.jefatura-kpi-etiqueta')?.textContent)).toEqual([
      'Postulaciones totales',
      'Solicitudes pendientes',
      'Entrevistas agendadas',
      'Evaluaciones en proceso',
      'Evaluaciones finalizadas',
      'Alertas / retrasos',
    ]);
    expect(tarjetas.every((tarjeta) => tarjeta.querySelector('.jefatura-kpi-icono i'))).toBe(true);
  });

  test('aplica y limpia filtros llamando resumenJefatura con query params esperados', async () => {
    const user = userEvent.setup();
    mocks.resumenJefatura.mockResolvedValue(RESUMEN);
    renderPagina();
    await screen.findByText('Panel de Jefatura');

    await user.selectOptions(screen.getByLabelText('Evaluador / Responsable'), 'evaluador@aquachile.cl');
    await user.selectOptions(screen.getByLabelText('Estado del proceso'), 'En Proceso');
    await user.type(screen.getByLabelText('Desde'), '2026-11-01');
    await user.type(screen.getByLabelText('Hasta'), '2026-12-31');
    await user.click(screen.getByRole('button', { name: /Aplicar filtros/i }));

    await waitFor(() => expect(mocks.resumenJefatura).toHaveBeenLastCalledWith({
      evaluadorId: 'evaluador@aquachile.cl',
      estado: 'En Proceso',
      desde: '2026-11-01',
      hasta: '2026-12-31',
    }));

    await user.click(screen.getByRole('button', { name: 'Limpiar' }));

    await waitFor(() => expect(mocks.resumenJefatura).toHaveBeenLastCalledWith({
      evaluadorId: '',
      estado: '',
      desde: '',
      hasta: '',
    }));
  });

  test('no muestra controles de mutación (solo lectura)', async () => {
    mocks.resumenJefatura.mockResolvedValue(RESUMEN);
    renderPagina();
    await screen.findByText('Panel de Jefatura');

    expect(screen.queryByRole('button', { name: /crear/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /editar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /eliminar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /guardar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cambiar estado/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /nueva/i })).not.toBeInTheDocument();
  });

  test('muestra estado de error y permite reintentar', async () => {
    const user = userEvent.setup();
    mocks.resumenJefatura.mockRejectedValueOnce(new Error('No se pudo cargar'));
    mocks.resumenJefatura.mockResolvedValueOnce(RESUMEN);
    renderPagina();

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar');
    const reintentar = screen.getAllByRole('button', { name: /Reintentar/i });
    await user.click(reintentar[reintentar.length - 1]);

    expect(await screen.findByText('AQ-2026-00000001')).toBeInTheDocument();
    expect(mocks.resumenJefatura).toHaveBeenCalledTimes(2);
  });
});
