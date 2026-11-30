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
}));

vi.mock('../services/api.js', () => ({
  api: {
    get: mocks.get,
    post: mocks.post,
    put: mocks.put,
    patch: mocks.patch,
    eliminar: mocks.eliminar,
  },
}));

const OFERTAS = [
  {
    id: 'o1',
    titulo: 'Operador Acuícola',
    categoria: 'Producción',
    ubicacion: 'Puerto Montt',
    modalidad: 'Presencial',
    cupos: 2,
    estado: 'publicada',
    fechaPublicacion: '2026-01-10',
  },
  {
    id: 'o2',
    titulo: 'Analista de Calidad',
    categoria: 'Calidad',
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
    mocks.get.mockResolvedValue({ ofertas: OFERTAS });
    mocks.post.mockResolvedValue({ ok: true });
    mocks.put.mockResolvedValue({ ok: true });
    mocks.patch.mockResolvedValue({ ok: true });
    mocks.eliminar.mockResolvedValue({ ok: true });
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
    expect(screen.getByLabelText('Categoría')).toHaveValue('Producción');
  });

  test('elimina una oferta y recarga la lista', async () => {
    const user = userEvent.setup();
    renderGestion();
    await screen.findByText('Operador Acuícola');

    await user.click(screen.getAllByRole('button', { name: 'Eliminar' })[0]);

    await waitFor(() => expect(mocks.eliminar).toHaveBeenCalledWith('/ofertas/o1'));
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(2));
  });
});
