import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '../../context/ToastContext.jsx';
import Postulacion from './Postulacion.jsx';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
}));

vi.mock('../../services/api.js', () => ({
  api: { get: mocks.get, post: mocks.post },
}));

const CATALOGO = {
  familiasCargos: { 'Técnico B/C': ['Monitor Producción'] },
  formaciones: ['Técnico'],
  disponibilidades: ['Inmediata'],
};

const renderPagina = () =>
  render(
    <MemoryRouter>
      <ToastProvider>
        <Postulacion />
      </ToastProvider>
    </MemoryRouter>,
  );

describe('Postulación', () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    mocks.get.mockReset();
    mocks.post.mockReset();
    mocks.get.mockResolvedValue(CATALOGO);
  });

  test('renderiza el formulario y el catálogo de cargos', async () => {
    renderPagina();

    expect(screen.getByRole('heading', { name: /Postula a AquaChile/i })).toBeInTheDocument();
    const familia = await screen.findByLabelText(/Familia de cargo/i);
    expect(familia).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Técnico B/C' })).toBeInTheDocument();
  });

  test('rechaza un CV con formato no permitido', async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderPagina();

    const input = screen.getByLabelText(/Currículum vitae/i);
    const archivo = new File(['contenido'], 'malware.exe', { type: 'application/x-executable' });
    await user.upload(input, archivo);

    expect(await screen.findByText(/Formato no permitido/i)).toBeInTheDocument();
  });

  test('muestra el nombre del CV seleccionado', async () => {
    const user = userEvent.setup();
    renderPagina();

    const input = screen.getByLabelText(/Currículum vitae/i);
    await user.upload(input, new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' }));

    expect(screen.getByText('cv.pdf')).toBeInTheDocument();
  });

  test('muestra errores al enviar el formulario vacío', async () => {
    const user = userEvent.setup();
    renderPagina();

    await user.click(screen.getByRole('button', { name: /Enviar postulación/i }));

    expect(await screen.findByText(/Ingresa tu nombre y apellido/i)).toBeInTheDocument();
    expect(screen.getByText(/Adjunta tu CV en formato PDF/i)).toBeInTheDocument();
  });
});
