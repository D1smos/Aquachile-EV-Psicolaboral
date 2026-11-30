import { createElement as h } from 'react';
import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import AppLayout from './AppLayout.jsx';

const renderLayout = (ruta = '/') =>
  render(
    h(
      MemoryRouter,
      { initialEntries: [ruta] },
      h(
        ToastProvider,
        null,
        h(
          AuthProvider,
          null,
          h(
            Routes,
            null,
            h(
              Route,
              { element: h(AppLayout) },
              h(Route, { index: true, element: h('div', null, 'Contenido público') }),
              h(Route, { path: 'dashboard', element: h('div', null, 'Panel privado') }),
            ),
          ),
        ),
      ),
    ),
  );

describe('AppLayout', () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
  });

  test('renderiza el portal público con navbar y sin sidebar', () => {
    renderLayout('/');

    expect(screen.getByText('Contenido público')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Inicio' })).toBeInTheDocument();
    expect(screen.queryByText('Panel de gestión')).not.toBeInTheDocument();
    expect(screen.queryByRole('complementary', { name: 'Menú del panel' })).not.toBeInTheDocument();
  });

  test('renderiza el layout privado con sidebar', () => {
    renderLayout('/dashboard');

    expect(screen.getByText('Panel de gestión')).toBeInTheDocument();
    expect(screen.getByText('Panel privado')).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Menú del panel' })).toBeInTheDocument();
  });

  test('abre y cierra el menú lateral en móvil', async () => {
    const user = userEvent.setup();
    const { container } = renderLayout('/dashboard');

    await user.click(screen.getByRole('button', { name: /Abrir menú/i }));
    const overlay = container.querySelector('.menu-overlay');
    expect(overlay).not.toBeNull();

    await user.click(overlay);
    expect(container.querySelector('.menu-overlay')).toBeNull();
  });
});
