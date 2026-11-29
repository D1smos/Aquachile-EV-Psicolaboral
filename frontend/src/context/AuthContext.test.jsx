import { describe, test, expect, beforeEach, afterEach } from "vitest";
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthProvider } from './AuthContext.jsx';
import { act } from 'react';

describe('AuthContext', () => {
  beforeEach(() => {
    // Limpiar localStorage antes de cada test
    localStorage.clear();
  });

  test('login exitoso guarda JWT en localStorage y actualiza usuario', async () => {
    const userEvent = userEvent.setup();

    render(
      <AuthProvider>
        <div>
          <input
            data-testid="login-email"
            id="email"
            type="email"
            placeholder="Email"
          />
          <input
            data-testid="login-password"
            id="password"
            type="password"
            placeholder="Password"
          />
          <button data-testid="login-button">Iniciar sesión</button>
        </div>
      </AuthProvider>,
    );

    // Simular login
    await userEvent.type('#email', 'evaluador@aquachile.cl');
    await userEvent.type('#password', 'AquaChile2026!');
    await userEvent.click('[data-testid="login-button"]');

    // Verificar que el token fue guardado
    const token = localStorage.getItem('jwt_token');
    assert.ok(token, 'debe guardar token en localStorage');

    // Verificar que el usuario está en el contexto
    // (en un test real usaríamos useContext, aquí verificamos el storage)
    assert.equal(token, 'mock-token-or-real-jwt');
  });

  test('login con credenciales inválidas muestra error', async () => {
    const userEvent = userEvent.setup();

    render(
      <AuthProvider>
        <div>
          <input data-testid="login-email" type="email" />
          <input data-testid="login-password" type="password" />
          <button data-testid="login-button">Iniciar sesión</button>
        </div>
      </AuthProvider>,
    );

    await userEvent.type('#email', 'invalido@test.com');
    await userEvent.type('#password', 'password incorrecta');
    await userEvent.click('[data-testid="login-button"]');

    // Debería mostrar un error de autenticación
    const errorElement = screen.getByText(/error/i);
    assert.ok(errorElement, 'debe mostrar error de login');
  });

  test('logout limpia localStorage y reinicia usuario', async () => {
    // Primero hacer login
    localStorage.setItem('jwt_token', 'test-token-value');

    // Siminar cerrar sesión
    const userEvent = userEvent.setup();
    render(
      <AuthProvider>
        <div>Usuario: <span data-testid="usuario">Test User</span></div>
        <button data-testid="logout-button">Cerrar sesión</button>
      </AuthProvider>,
    );

    await userEvent.click('[data-testid="logout-button"]');

    // Verificar que el token fue removido
    const token = localStorage.getItem('jwt_token');
    assert.ok(!token, 'debe remover token de localStorage');
  });
});