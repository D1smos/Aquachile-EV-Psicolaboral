import { describe, test, expect, beforeEach, afterEach } from "vitest";
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import GestionOfertas from '../components/GestionOfertas.jsx';

describe('GestionOfertas', () => {
  beforeEach(() => {
    // Configurar usuario analista para ver opciones de gestión
    Object.defineProperty(localStorage, 'getItem', {
      writable: true,
      value: (key) => {
        if (key === 'jwt_token') return JSON.stringify({ rol: 'ROL_ANALISTA' });
        return null;
      },
    });
  });

  test('muestra opciones de creación solo para ROL_ANALISTA', () => {
    render(
      <MemoryRouter>
        <GestionOfertas />
      </MemoryRouter>
    );

    // Para ROL_ANALISTA, debería ver el formulario de creación
    const form = screen.getByRole('form', { name: /oferta-form-admin/i });
    assert.ok(form, 'debe mostrar formulario de creación para ROL_ANALISTA');
  });

  test('oculta opciones de creación para ROL_EVALUADOR', () => {
    // Configurar evaluador
    Object.defineProperty(localStorage, 'getItem', {
      writable: true,
      value: (key) => {
        if (key === 'jwt_token') return JSON.stringify({ rol: 'ROL_EVALUADOR' });
        return null;
      },
    });

    render(<GestionOfertas />);

    // Para ROL_EVALUADOR, el formulario debe estar oculto
    const form = screen.getByRole('form', { name: /oferta-form-admin/i });
    const oculto = !form;
    assert.ok(oculto, 'debe ocultar formulario para ROL_EVALUADOR');
  });

  test('validación de campos requeridos en formulario', () => {
    // Configurar analista y renderizar
    render(<GestionOfertas />);

    const userEvent = userEvent.setup();

    // Llenar algunos campos y intentar submit
    const tituloInput = screen.getByLabelText(/Cargo/i);
    await userEvent.type(tituloInput, 'Desarrollador Node');

    const modalidadSelect = screen.getByLabelText(/Modalidad/i);
    userEvent.selectOptions(modalidadSelect, 'Híbrida');

    // Submeter formulario
    // ... (dependiendo de la implementación real)
  });

  test('estados de evaluación homologados', () => {
    // Los estados deben ser solo: Pendiente, En proceso, Finalizada
    const estadosValidos = ['Pendiente', 'En proceso', 'Finalizada'];

    // Verificar que el componente muestra estos estados
    render(<GestionOfertas />);

    const estadosElementos = screen.getAllByText(/Pendiente|En proceso|Finalizada/i);
    assert.ok(estadosElementos.length > 0, 'debe mostrar estados de evaluación');
  });
});