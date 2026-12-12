import { act, createElement as h } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../../context/AuthContext.jsx';
import { ToastProvider } from '../../context/ToastContext.jsx';
import Login from './Login.jsx';

const apiMocks = vi.hoisted(() => ({
  post: vi.fn(),
  loginEntraId: vi.fn(),
  get: vi.fn().mockResolvedValue({ usuario: null }),
}));

vi.mock('../../services/api.js', () => ({
  api: apiMocks,
  guardarToken: vi.fn(),
  limpiarToken: vi.fn(),
  obtenerToken: vi.fn(() => null),
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function montar() {
  const contenedor = document.createElement('div');
  document.body.appendChild(contenedor);
  const raiz = createRoot(contenedor);

  act(() => {
    raiz.render(
      h(
        MemoryRouter,
        { initialEntries: ['/login'] },
        h(
          ToastProvider,
          null,
          h(
            AuthProvider,
            null,
            h(
              Routes,
              null,
              h(Route, { path: 'login', element: h(Login) }),
              h(Route, { path: 'dashboard', element: h('p', null, 'Panel') }),
              h(Route, { path: 'jefatura', element: h('p', null, 'Panel Jefatura') }),
            ),
          ),
        ),
      ),
    );
  });

  return { contenedor, raiz };
}

async function escribir(input, value) {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

describe('Login', () => {
  let montaje = null;

  afterEach(() => {
    if (montaje) {
      act(() => montaje.raiz.unmount());
      montaje.contenedor.remove();
      montaje = null;
    }
    localStorage.clear();
    apiMocks.post.mockReset();
    apiMocks.loginEntraId.mockReset();
    apiMocks.get.mockReset();
    apiMocks.get.mockResolvedValue({ usuario: null });
  });

  it('muestra las cuentas de demostración bajo el formulario', () => {
    montaje = montar();
    const { contenedor } = montaje;

    expect(contenedor.querySelectorAll('.login-demo-cuenta').length).toBe(2);
    expect(contenedor.textContent).toContain('evaluador@aquachile.cl');
    expect(contenedor.textContent).toContain('analista@aquachile.cl');
    expect(contenedor.textContent).toContain('AquaChile2026!');
  });

  it('completa las credenciales al usar una cuenta demo', () => {
    montaje = montar();
    const { contenedor } = montaje;
    const boton = contenedor.querySelector('[aria-label="Usar cuenta de evaluador"]');

    act(() => {
      boton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(contenedor.querySelector('#email').value).toBe('evaluador@aquachile.cl');
    expect(contenedor.querySelector('#password').value).toBe('AquaChile2026!');
  });

  it('valida dominio @aquachile.cl en Entra ID sin llamar API', async () => {
    montaje = montar();
    const { contenedor } = montaje;
    await escribir(contenedor.querySelector('#correoEntraId'), 'externo@gmail.com');
    const boton = Array.from(contenedor.querySelectorAll('button')).find((b) => b.textContent.includes('Entra ID'));

    await act(async () => {
      boton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(contenedor.textContent).toContain('dominio @aquachile.cl');
    expect(apiMocks.loginEntraId).not.toHaveBeenCalled();
  });

  it('login Entra ID exitoso guarda sesión y redirige', async () => {
    apiMocks.loginEntraId.mockResolvedValue({
      token: 'jwt-entraid',
      authProvider: 'entra_id_simulado',
      usuario: { id: '1', nombre: 'Jefatura', email: 'jefatura@aquachile.cl', rol: 'jefatura' },
    });
    montaje = montar();
    const { contenedor } = montaje;
    await escribir(contenedor.querySelector('#correoEntraId'), 'jefatura@aquachile.cl');
    const boton = Array.from(contenedor.querySelectorAll('button')).find((b) => b.textContent.includes('Entra ID'));

    await act(async () => {
      boton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await Promise.resolve();
    });

    expect(apiMocks.loginEntraId).toHaveBeenCalledWith('jefatura@aquachile.cl');
    expect(contenedor.textContent).toContain('Panel Jefatura');
  });

  it('maneja error 403 de Entra ID sin crashear', async () => {
    const error = new Error('No autorizado');
    error.codigo = 403;
    apiMocks.loginEntraId.mockRejectedValue(error);
    montaje = montar();
    const { contenedor } = montaje;
    await escribir(contenedor.querySelector('#correoEntraId'), 'externo@aquachile.cl');
    const boton = Array.from(contenedor.querySelectorAll('button')).find((b) => b.textContent.includes('Entra ID'));

    await act(async () => {
      boton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await Promise.resolve();
    });

    expect(apiMocks.loginEntraId).toHaveBeenCalled();
    expect(contenedor.textContent).toContain('no está habilitada');
  });
});
