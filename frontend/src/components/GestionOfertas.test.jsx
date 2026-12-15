import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import GestionOfertas from './GestionOfertas.jsx';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  eliminar: vi.fn(),
  crearOferta: vi.fn(),
  actualizarOferta: vi.fn(),
  cambiarEstadoOferta: vi.fn(),
  eliminarOferta: vi.fn(),
  usuario: { rol: 'analista' },
}));

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ usuario: mocks.usuario }),
}));

vi.mock('../services/api.js', () => ({
  api: {
    get: mocks.get,
    post: mocks.post,
    put: mocks.put,
    patch: mocks.patch,
    eliminar: mocks.eliminar,
    crearOferta: mocks.crearOferta,
    actualizarOferta: mocks.actualizarOferta,
    cambiarEstadoOferta: mocks.cambiarEstadoOferta,
    eliminarOferta: mocks.eliminarOferta,
  },
}));

const OFERTAS = [
  {
    id: 'o1',
    titulo: 'Operador Acuícola',
    categoria: 'Operario Calificado',
    familiaCargo: 'Operario Calificado',
    ubicacion: 'Puerto Montt',
    modalidad: 'Presencial',
    cupos: 2,
    estado: 'publicada',
    fechaPublicacion: '2026-01-10',
  },
  {
    id: 'o2',
    titulo: 'Analista de Calidad',
    categoria: 'Profesional B/C',
    familiaCargo: 'Profesional B/C',
    ubicacion: 'Santiago',
    modalidad: 'Híbrida',
    cupos: 1,
    estado: 'borrador',
  },
];

const renderGestion = () =>
  render(
    <MemoryRouter>
      <GestionOfertas mostrarToast={vi.fn()} />
    </MemoryRouter>,
  );

describe('GestionOfertas', () => {
  afterEach(cleanup);

  beforeEach(() => {
    mocks.get.mockReset();
    mocks.post.mockReset();
    mocks.put.mockReset();
    mocks.patch.mockReset();
    mocks.eliminar.mockReset();
    mocks.crearOferta.mockReset();
    mocks.actualizarOferta.mockReset();
    mocks.cambiarEstadoOferta.mockReset();
    mocks.eliminarOferta.mockReset();
    mocks.usuario.rol = 'analista';
    mocks.get.mockResolvedValue({ ofertas: OFERTAS });
    mocks.post.mockResolvedValue({ ok: true });
    mocks.put.mockResolvedValue({ ok: true });
    mocks.patch.mockResolvedValue({ ok: true });
    mocks.eliminar.mockResolvedValue({ ok: true });
    mocks.crearOferta.mockResolvedValue({ ok: true });
    mocks.actualizarOferta.mockResolvedValue({ ok: true });
    mocks.cambiarEstadoOferta.mockResolvedValue({ ok: true });
    mocks.eliminarOferta.mockResolvedValue({ ok: true });
  });

  test('lista las ofertas cargadas desde la API', async () => {
    renderGestion();

    expect(await screen.findByText('Operador Acuícola')).toBeInTheDocument();
    expect(screen.getByText('Analista de Calidad')).toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledWith('/ofertas');
  });

  test('filtra las ofertas publicadas', async () => {
    const user = userEvent.setup();
    renderGestion();
    await screen.findByText('Operador Acuícola');

    await user.click(screen.getByRole('button', { name: 'Publicadas' }));

    expect(screen.getByText('Operador Acuícola')).toBeInTheDocument();
    expect(screen.queryByText('Analista de Calidad')).not.toBeInTheDocument();
  });

  test('despublica una oferta publicada usando el estado dedicado', async () => {
    const user = userEvent.setup();
    renderGestion();
    await screen.findByText('Operador Acuícola');

    await user.click(screen.getAllByRole('button', { name: 'Despublicar' })[0]);

    await waitFor(() => expect(mocks.cambiarEstadoOferta).toHaveBeenCalledWith('o1', {
      estado: 'despublicada',
    }));
  });

  test('abre y cancela el formulario de nueva oferta', async () => {
    const user = userEvent.setup();
    renderGestion();
    await screen.findByText('Operador Acuícola');

    await user.click(screen.getByRole('button', { name: /Nueva oferta/i }));
    expect(screen.getByLabelText('Cargo')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByLabelText('Cargo')).not.toBeInTheDocument();
  });

  test('carga los datos de una oferta al editarla', async () => {
    const user = userEvent.setup();
    renderGestion();
    await screen.findByText('Operador Acuícola');

    await user.click(screen.getAllByRole('button', { name: 'Editar' })[0]);

    expect(screen.getByLabelText('Cargo')).toHaveValue('Operador Acuícola');
    expect(screen.getByLabelText('Categoría')).toHaveValue('Operario Calificado');
    expect(screen.getByLabelText('Familia de cargo')).toHaveValue('Operario Calificado');
  });

  test('valida campos obligatorios de creación', async () => {
    const user = userEvent.setup();
    renderGestion();
    await screen.findByText('Operador Acuícola');
    await user.click(screen.getByRole('button', { name: /Nueva oferta/i }));
    await user.click(screen.getByRole('button', { name: 'Crear oferta' }));

    expect(await screen.findAllByText('Este campo es obligatorio')).not.toHaveLength(0);
    expect(mocks.crearOferta).not.toHaveBeenCalled();
  });

  test('crea oferta con categoria, familiaCargo y modalidad', async () => {
    const user = userEvent.setup();
    renderGestion();
    await screen.findByText('Operador Acuícola');
    await user.click(screen.getByRole('button', { name: /Nueva oferta/i }));
    await user.type(screen.getByLabelText('Cargo'), 'Supervisor Planta');
    await user.selectOptions(screen.getByLabelText('Categoría'), 'Profesional A');
    await user.selectOptions(screen.getByLabelText('Familia de cargo'), 'Profesional A');
    await user.type(screen.getByLabelText('Ubicación'), 'Puerto Montt');
    await user.selectOptions(screen.getByLabelText('Modalidad'), 'Híbrida');
    await user.clear(screen.getByLabelText('Cupos'));
    await user.type(screen.getByLabelText('Cupos'), '2');
    await user.type(screen.getByLabelText('Descripción'), 'Desc');
    await user.type(screen.getByLabelText('Funciones'), 'Funciones');
    await user.type(screen.getByLabelText('Requisitos'), 'Req');
    await user.click(screen.getByRole('button', { name: 'Crear oferta' }));

    await waitFor(() => expect(mocks.crearOferta).toHaveBeenCalled());
    const cuerpo = mocks.crearOferta.mock.calls[0][0];
    expect(cuerpo).toMatchObject({
      titulo: 'Supervisor Planta',
      categoria: 'Profesional A',
      familiaCargo: 'Profesional A',
      modalidad: 'Híbrida',
      ubicacion: 'Puerto Montt',
      cupos: 2,
    });
  });

  test('cierre de oferta exige motivo y luego envía payload exacto', async () => {
    const user = userEvent.setup();
    renderGestion();
    await screen.findByText('Operador Acuícola');

    await user.click(screen.getAllByRole('button', { name: 'Cerrar oferta' })[0]);
    expect(await screen.findByRole('dialog', { name: 'Cerrar oferta' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirmar cierre' }));
    expect(await screen.findByText('Debes indicar el motivo de cierre')).toBeInTheDocument();
    expect(mocks.cambiarEstadoOferta).not.toHaveBeenCalled();

    await user.selectOptions(screen.getByLabelText('Motivo de cierre'), 'cupos_cubiertos');
    const fecha = screen.getByLabelText('Fecha de cierre');
    await user.clear(fecha);
    await user.type(fecha, '2026-12-11');
    await user.click(screen.getByRole('button', { name: 'Confirmar cierre' }));

    await waitFor(() => expect(mocks.cambiarEstadoOferta).toHaveBeenCalledWith('o1', {
      estado: 'cerrada',
      motivoCierre: 'cupos_cubiertos',
      fechaCierre: '2026-12-11',
    }));
  });

  test('elimina una oferta y recarga la lista', async () => {
    const user = userEvent.setup();
    renderGestion();
    await screen.findByText('Operador Acuícola');

    await user.click(screen.getAllByRole('button', { name: 'Eliminar' })[0]);

    await waitFor(() => expect(mocks.eliminarOferta).toHaveBeenCalledWith('o1'));
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(2));
  });

  test('jefatura no ve acciones de gestión', async () => {
    mocks.usuario.rol = 'jefatura';
    renderGestion();
    expect(await screen.findByText('Operador Acuícola')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Nueva oferta/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cerrar oferta' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Eliminar' })).not.toBeInTheDocument();
  });
});
