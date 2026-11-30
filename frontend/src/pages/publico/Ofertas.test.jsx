import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Ofertas from './Ofertas.jsx';

const mocks = vi.hoisted(() => ({
  ofertasPublicas: vi.fn(),
  ofertaPublica: vi.fn(),
}));

vi.mock('../../services/api.js', () => ({
  api: {
    ofertasPublicas: mocks.ofertasPublicas,
    ofertaPublica: mocks.ofertaPublica,
  },
}));

const OFERTAS = [
  {
    id: 'o1',
    titulo: 'Ingeniero de Datos',
    categoria: 'Tecnología',
    ubicacion: 'Santiago',
    modalidad: 'Híbrida',
    cupos: 1,
    descripcion: 'Analizar datos del negocio.',
    fechaPublicacion: '2026-01-05',
  },
  {
    id: 'o2',
    titulo: 'Operador de Planta',
    categoria: 'Producción',
    ubicacion: 'Puerto Montt',
    modalidad: 'Presencial',
    cupos: 3,
    descripcion: 'Operar líneas de producción.',
  },
  {
    id: 'o3',
    titulo: 'Analista Remoto',
    categoria: 'Tecnología',
    ubicacion: 'Remoto',
    modalidad: 'Remota',
    cupos: 2,
    descripcion: 'Soporte remoto.',
  },
];

const renderPagina = () =>
  render(
    <MemoryRouter>
      <Ofertas />
    </MemoryRouter>,
  );

describe('Ofertas', () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    mocks.ofertasPublicas.mockReset();
    mocks.ofertaPublica.mockReset();
    mocks.ofertasPublicas.mockResolvedValue({ ofertas: OFERTAS });
    mocks.ofertaPublica.mockResolvedValue({
      oferta: { ...OFERTAS[0], funciones: 'Modelar datos', requisitos: 'SQL', beneficios: 'Seguro' },
    });
  });

  test('muestra las ofertas y las 3 modalidades en el filtro', async () => {
    renderPagina();

    expect(await screen.findByText('Ingeniero de Datos')).toBeInTheDocument();
    expect(screen.getByText('Operador de Planta')).toBeInTheDocument();

    const select = screen.getByLabelText(/Modalidad/i);
    expect(select.options).toHaveLength(4);
    const valores = Array.from(select.options).map((opcion) => opcion.value);
    expect(valores).toEqual(expect.arrayContaining(['', 'Híbrida', 'Presencial', 'Remota']));
  });

  test('filtra por modalidad y vuelve a consultar la API', async () => {
    const user = userEvent.setup();
    renderPagina();
    await screen.findByText('Ingeniero de Datos');

    await user.selectOptions(screen.getByLabelText(/Modalidad/i), 'Presencial');

    await waitFor(
      () =>
        expect(mocks.ofertasPublicas).toHaveBeenLastCalledWith({
          q: '',
          categoria: '',
          modalidad: 'Presencial',
        }),
      { timeout: 2000 },
    );
  });

  test('abre el detalle de una oferta', async () => {
    const user = userEvent.setup();
    renderPagina();

    const botones = await screen.findAllByRole('button', { name: /Ver detalles/i });
    await user.click(botones[0]);

    const dialogo = await screen.findByRole('dialog');
    expect(dialogo).toBeInTheDocument();
    expect(within(dialogo).getByRole('heading', { name: 'Ingeniero de Datos' })).toBeInTheDocument();
    expect(within(dialogo).getByText('Modelar datos')).toBeInTheDocument();
  });
});
