import { describe, test, expect, beforeEach, afterEach } from "vitest";
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Ofertas from './Ofertas.jsx';

describe('Ofertas', () => {
  beforeEach(() => {
    // Configurar localStorage para portal público (sin login)
    Object.defineProperty(localStorage, 'getItem', {
      writable: true,
      value: () => null,
    });
  });

  test('portal público: muestra filtro de Modalidad con 3 opciones', () => {
    render(
      <MemoryRouter>
        <Ofertas />
      </MemoryRouter>
    );

    // Deberían estar disponibles las 3 modalidades
    const select = screen.getByLabelText(/Modalidad/i);
    const options = select.options;
    expect(options.length).toBe(4, 'deben haber 4 opciones (Todas + 3 modalidades)');

    // Las 3 modalidades deben estar presentes
    const optionTexts = Array.from(options).map(o => o.value);
    expect(optionTexts.includes('Presencial')).toBe(true, 'debe tener Presencial');
    expect(optionTexts.includes('Híbrida')).toBe(true, 'debe tener Híbrida');
    expect(optionTexts.includes('Remota')).toBe(true, 'debe tener Remota');
  });

  test('filtro por Presencial mantiene opciones disponibles', () => {
    render(
      <MemoryRouter>
        <Ofertas />
      </MemoryRouter>
    );

    const userEvent = userEvent.setup();

    // Seleccionar Presencial en el filtro
    const select = screen.getByLabelText(/Modalidad/i);
    userEvent.selectOptions(select, 'Presencial');

    // Las opciones del select deberían mantenerse (aunque el filtro active)
    const options = select.options;
    expect(optionTexts.includes('Presencial')).toBe(true, 'Presencial debe permanecer');
  });

  test('filtro por Híbrida mantiene las 3 opciones', () => {
    render(
      <MemoryRouter>
        <Ofertas />
      </MemoryRouter>
    );

    const userEvent = userEvent.setup();

    const select = screen.getByLabelText(/Modalidad/i);
    userEvent.selectOptions(select, 'Híbrida');

    const options = select.options;
    expect(options.length).toBe(4, 'deben mantenerse 4 opciones incluso con filtro');
  });

  test('filtro por Remota mantiene las 3 opciones', () => {
    render(
      <MemoryRouter>
        <Ofertas />
      </MemoryRouter>
    );

    const userEvent = userEvent.setup();

    const select = screen.getByLabelText(/Modalidad/i);
    userEvent.selectOptions(select, 'Remota');

    const options = select.options;
    expect(options.length).toBe(4, 'deben mantenerse 4 opciones incluso con filtro Remota');
  });
});