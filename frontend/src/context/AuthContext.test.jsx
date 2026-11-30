import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthProvider, useAuth } from './AuthContext.jsx';
import { ToastProvider } from './ToastContext.jsx';

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  get: vi.fn(),
}));

vi.mock('../services/api.js', () => ({
  api: { post: mocks.post, get: mocks.get },
  guardarToken: (token) => localStorage.setItem('aquachile_token', token),
  limpiarToken: () => localStorage.removeItem('aquachile_token'),
  obtenerToken: () => localStorage.getItem('aquachile_token'),
}));

function Consumidor() {
  const { usuario, autenticado, iniciarSesion, cerrarSesion } = useAuth();
  return (
    <div>
      <span data-testid="estado">{autenticado ? 'autenticado' : 'anonimo'}</span>
      <span data-testid="nombre">{usuario?.nombre ?? ''}</span>
      <button
        type="button"
        onClick={() => iniciarSesion({ email: 'ana@aquachile.cl', password: 'secreta' })}
      >
        Entrar
      </button>
      <button type="button" onClick={cerrarSesion}>
        Salir
      </button>
    </div>
  );
}

const renderAuth = () =>
  render(
    <ToastProvider>
      <AuthProvider>
        <Consumidor />
      </AuthProvider>
    </ToastProvider>,
  );

describe('AuthContext', () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    mocks.post.mockReset();
    mocks.get.mockReset();
  });

  test('login exitoso guarda token y usuario', async () => {
    const user = userEvent.setup();
    mocks.post.mockResolvedValue({
      token: 'jwt-123',
      usuario: { id: 'u1', nombre: 'Ana Pérez', rol: 'analista' },
    });

    renderAuth();
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => expect(screen.getByTestId('nombre')).toHaveTextContent('Ana Pérez'));
    expect(screen.getByTestId('estado')).toHaveTextContent('autenticado');
    expect(localStorage.getItem('aquachile_token')).toBe('jwt-123');
    expect(JSON.parse(localStorage.getItem('aquachile_usuario'))).toMatchObject({ id: 'u1' });
  });

  test('logout limpia la sesión guardada', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      'aquachile_usuario',
      JSON.stringify({ id: 'u1', nombre: 'Ana Pérez', rol: 'analista' }),
    );

    renderAuth();
    await user.click(screen.getByRole('button', { name: 'Salir' }));

    expect(screen.getByTestId('estado')).toHaveTextContent('anonimo');
    expect(localStorage.getItem('aquachile_usuario')).toBeNull();
    expect(localStorage.getItem('aquachile_token')).toBeNull();
  });

  test('restaura la sesión verificando el perfil con el token existente', async () => {
    localStorage.setItem('aquachile_token', 'jwt-existente');
    mocks.get.mockResolvedValue({ usuario: { id: 'u2', nombre: 'Luis Soto' } });

    renderAuth();

    await waitFor(() => expect(screen.getByTestId('nombre')).toHaveTextContent('Luis Soto'));
    expect(mocks.get).toHaveBeenCalledWith('/auth/perfil');
  });
});
