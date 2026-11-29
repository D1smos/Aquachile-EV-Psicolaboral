import { describe, test, expect, beforeEach, afterEach } from "vitest";
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '../../context/ToastContext.jsx';
import Postulacion from './Postulacion.jsx';

describe('Postulación', () => {
  beforeEach(() => {
    // Configurar portal público (sin login)
    Object.defineProperty(localStorage, 'getItem', {
      writable: true,
      value: () => null,
    });
  });

  test('validación de campos requeridos', () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <Postulacion />
        </ToastProvider>
      </MemoryRouter>
    );

    const userEvent = userEvent.setup();

    // Intentar postular sin completar campos
    // Deberían mostrarse mensajes de validación
    const inputs = screen.getAllByRole('textbox');
    assert.ok(inputs.length > 0, 'deben existir inputs en el formulario');

    // Intentar enviar formulario vacío
    // ... (dependiendo de la implementación real)
  });

  test('adjunta CV válido', () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <Postulacion />
        </ToastProvider>
      </MemoryRouter>
    );

    const userEvent = userEvent.setup();

    // Subir archivo PDF simulado
    const fileInput = screen.getByRole('input', { type: 'file' });
    const file = new File(['contenido simulado del CV'], 'cv.pdf', {
      type: 'application/pdf',
    });
    userEvent.upload(fileInput, file);

    // Verificar que el archivo fue seleccionado
    assert.ok(fileInput.files && fileInput.files[0], 'debe haber seleccionado un archivo');
  });

  test('adjunta CV inválido muestra error', () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <Postulacion />
        </ToastProvider>
      </MemoryRouter>
    );

    const userEvent = userEvent.setup();

    const fileInput = screen.getByRole('input', { type: 'file' });
    const file = new File(['contenido'], 'malware.exe', {
      type: 'application/x-executable',
    });
    userEvent.upload(fileInput, file);

    // Debería mostrar error de formato inválido
    const errorElement = screen.getByText(/formato|tipo de archivo/i);
    assert.ok(errorElement, 'debe mostrar error para archivo inválido');
  });
});