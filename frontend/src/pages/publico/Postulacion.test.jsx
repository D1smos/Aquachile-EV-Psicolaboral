import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '../../context/ToastContext.jsx';
import Postulacion from './Postulacion.jsx';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  ofertasPublicas: vi.fn(),
  ofertaPublica: vi.fn(),
}));

vi.mock('../../services/api.js', () => ({
  api: {
    get: mocks.get,
    post: mocks.post,
    ofertasPublicas: mocks.ofertasPublicas,
    ofertaPublica: mocks.ofertaPublica,
  },
}));

const CATALOGO = {
  familiasCargos: { 'Técnico B/C': ['Monitor Producción'] },
  formaciones: ['Técnico'],
  disponibilidades: ['Inmediata'],
};

const OFERTAS = {
  ok: true,
  total: 1,
  ofertas: [
    {
      id: 'of-1',
      titulo: 'Monitor Producción',
      familiaCargo: 'Técnico B/C',
      ubicacion: 'Puerto Montt',
      modalidad: 'Presencial',
      publicada: true,
    },
  ],
};

const renderPagina = () =>
  render(
    <MemoryRouter>
      <ToastProvider>
        <Postulacion />
      </ToastProvider>
    </MemoryRouter>,
  );

async function completarFormularioBase(user, { conFormacion = true, conConsentimiento = false } = {}) {
  await user.type(screen.getByLabelText(/Nombre y apellido/i), 'María González');
  await user.type(screen.getByLabelText(/^RUT/i), '12.345.678-5');
  await user.type(screen.getByLabelText(/Correo electrónico/i), 'maria@correo.cl');
  await user.type(screen.getByLabelText(/Teléfono móvil/i), '912345678');

  const familia = await screen.findByLabelText(/Familia de cargo/i);
  await user.selectOptions(familia, 'Técnico B/C');
  await user.selectOptions(screen.getByLabelText(/^Cargo/i), 'Monitor Producción');

  if (conFormacion) {
    await user.selectOptions(screen.getByLabelText(/Formación académica/i), 'Técnico');
  }
  await user.selectOptions(screen.getByLabelText(/Disponibilidad/i), 'Inmediata');
  await user.type(screen.getByLabelText(/Años de experiencia/i), '3');

  const cv = new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' });
  await user.upload(screen.getByLabelText(/Currículum vitae/i), cv);
  if (conConsentimiento) {
    await user.click(screen.getByLabelText(/registro de notas/i));
  }
  await user.click(screen.getByLabelText(/política de privacidad/i));
}

describe('Postulación', () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    mocks.get.mockReset();
    mocks.post.mockReset();
    mocks.ofertasPublicas.mockReset();
    mocks.ofertaPublica.mockReset();
    mocks.get.mockResolvedValue(CATALOGO);
    mocks.ofertasPublicas.mockResolvedValue(OFERTAS);
  });

  test('renderiza el formulario y carga ofertas publicadas dinámicamente', async () => {
    renderPagina();

    expect(screen.getByRole('heading', { name: /Postula a AquaChile/i })).toBeInTheDocument();
    expect(await screen.findByRole('option', { name: /Monitor Producción — Puerto Montt · Presencial/i })).toBeInTheDocument();
    expect(mocks.ofertasPublicas).toHaveBeenCalled();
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

  test('muestra error por campo cuando formación está vacía', async () => {
    const user = userEvent.setup();
    mocks.post.mockResolvedValue({ candidato: { folio: 'AQ-1', nombre: 'María', cargo: 'Monitor', estado: 'Enviado' } });
    renderPagina();
    await screen.findByRole('option', { name: /Monitor Producción — Puerto Montt · Presencial/i });

    await completarFormularioBase(user, { conFormacion: false });
    await user.click(screen.getByRole('button', { name: /Enviar postulación/i }));

    expect(await screen.findByText(/Selecciona tu formación académica/i)).toBeInTheDocument();
    expect(mocks.post).not.toHaveBeenCalled();
  });

  test('envía consentimientoTranscripcion y ofertaId en el payload', async () => {
    const user = userEvent.setup();
    mocks.post.mockResolvedValue({
      candidato: { folio: 'AQ-2026-1', nombre: 'María González', cargo: 'Monitor Producción', estado: 'Enviado' },
    });
    renderPagina();
    await screen.findByRole('option', { name: /Monitor Producción — Puerto Montt · Presencial/i });

    await completarFormularioBase(user, { conFormacion: true, conConsentimiento: true });
    await user.click(screen.getByRole('button', { name: /Enviar postulación/i }));

    await waitFor(() => expect(mocks.post).toHaveBeenCalled());
    const [, datos] = mocks.post.mock.calls[0];
    expect(datos).toBeInstanceOf(FormData);
    expect(datos.get('consentimientoTranscripcion')).toBe('true');
    expect(datos.get('ofertaId')).toBe('of-1');
    expect(datos.get('formacion')).toBe('Técnico');
  });
});
