import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import Navbar from './Navbar.jsx';

const CLAVE_USUARIO = 'aquachile_usuario';

const renderNavbar = () =>
  render(
    <MemoryRouter>
      <ToastProvider>
        <AuthProvider>
          <Navbar />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );

describe('Navbar', () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
  });

  test('muestra los enlaces públicos y el login sin sesión', () => {
    renderNavbar();

    expect(screen.getByRole('link', { name: 'Inicio' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ofertas' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Postulación' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Iniciar sesión/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Dashboard' })).not.toBeInTheDocument();
  });

  test('abre y cierra el menú de navegación', async () => {
    const user = userEvent.setup();
    renderNavbar();

    const boton = screen.getByRole('button', { name: /Abrir menú/i });
    await user.click(boton);

    expect(boton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: /Cerrar menú/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Cerrar menú/i }));
    expect(boton).toHaveAttribute('aria-expanded', 'false');
  });

  test('muestra el panel y permite cerrar sesión con usuario', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      CLAVE_USUARIO,
      JSON.stringify({ id: 'u1', nombre: 'Ana Pérez', rol: 'analista' }),
    );

    renderNavbar();

    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Cerrar sesión/i }));

    await waitFor(() => expect(localStorage.getItem(CLAVE_USUARIO)).toBeNull());
    expect(screen.getByRole('link', { name: /Iniciar sesión/i })).toBeInTheDocument();
  });
});
