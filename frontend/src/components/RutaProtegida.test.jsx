import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import RutaProtegida from './RutaProtegida.jsx';

const auth = vi.hoisted(() => ({
  autenticado: true,
  verificando: false,
  usuario: { rol: 'jefatura' },
}));

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => auth,
}));

function Ubicacion() {
  const location = useLocation();
  return <div data-testid="ubicacion">{location.pathname}</div>;
}

function renderJefatura(rol, autenticado = true) {
  auth.autenticado = autenticado;
  auth.verificando = false;
  auth.usuario = rol ? { rol } : null;

  return render(
    <MemoryRouter initialEntries={['/jefatura']}>
      <Routes>
        <Route
          path="/jefatura"
          element={(
            <RutaProtegida rolesPermitidos={['jefatura']}>
              <h1>Panel de Jefatura</h1>
            </RutaProtegida>
          )}
        />
        <Route path="/dashboard" element={<h1>Dashboard</h1>} />
        <Route path="/login" element={<h1>Login</h1>} />
      </Routes>
      <Ubicacion />
    </MemoryRouter>,
  );
}

describe('RutaProtegida: módulo exclusivo de Jefatura', () => {
  afterEach(() => {
    cleanup();
  });

  it('permite el acceso al rol jefatura', () => {
    renderJefatura('jefatura');

    expect(screen.getByRole('heading', { name: 'Panel de Jefatura' })).toBeInTheDocument();
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/jefatura');
  });

  it.each(['analista', 'psicologo'])('redirige al rol %s fuera del módulo', (rol) => {
    renderJefatura(rol);

    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/dashboard');
  });

  it('redirige al login cuando no existe sesión', () => {
    renderJefatura(null, false);

    expect(screen.getByRole('heading', { name: 'Login' })).toBeInTheDocument();
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/login');
  });
});
