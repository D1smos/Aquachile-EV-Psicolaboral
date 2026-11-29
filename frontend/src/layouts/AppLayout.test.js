import { describe, test, expect, beforeEach, afterEach } from "vitest";
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import AppLayout from './AppLayout.jsx';

describe('AppLayout', () => {
  beforeEach(() => {
    // Configurar almacenamiento local
    Object.defineProperty(localStorage, 'getItem', {
      writable: true,
      value: (key) => {
        if (key === 'jwt_token') return JSON.stringify({ rol: 'ROL_ANALISTA' });
        return null;
      },
    });
  });

  test('portal público accesible en /ofertas sin login', () => {
    render(
      <MemoryRouter>
        <AppLayout><div>Conteúdo público</div></AppLayout>
      </MemoryRouter>
    );

    // El enlace ofertas debe ser visible en portal público
    const ofertasLink = screen.getByRole('link', { name: /ofertas/i });
    assert.ok(ofertasLink, 'debe mostrar enlace ofertas públicamente');
  });

  test('menú interno muestra Ofertas solo para ROL_ANALISTA', () => {
    // Ya configurado ROL_ANALISTA en beforeEach

    const dashboardLink = screen.getByRole('link', { name: /dashboard/i });
    assert.ok(dashboardLink, 'debe mostrar enlace Dashboard');

    const ofertasLink = screen.getByRole('link', { name: /ofertas/i });
    assert.ok(ofertasLink, 'debe mostrar enlace Ofertas para analista');
  });

  test('oculta acciones de ofertas para ROL_EVALUADOR', () => {
    // Configurar evaluador
    Object.defineProperty(localStorage, 'getItem', {
      writable: true,
      value: (key) => {
        if (key === 'jwt_token') return JSON.stringify({ rol: 'ROL_EVALUADOR' });
        return null;
      },
    });

    render(<AppLayout><div>Conteúdo</div></AppLayout>);

    // Los enlaces de gestión de ofertas deben estar ocultos para evaluador
    const createLink = screen.getByRole('link', { name: /criar oferta/i });
    // Evaluador no debe ver opciones de creación
    const oculto = !screen.getAllByRole('link', { name: /criar oferta/i }).length;
    assert.ok(oculto, 'debe ocultar crear oferta para ROL_EVALUADOR');
  });

  test('logout limpia sesión y redirige', async () => {
    const userEvent = userEvent.setup();

    render(
      <AppLayout>
        <div>
          <button data-testid="logout-btn">Cerrar sesión</button>
        </div>
      </AppLayout>,
    );

    await userEvent.click('[data-testid="logout-btn"]');

    // Verificar que el token fue removido
    const token = localStorage.getItem('jwt_token');
    assert.ok(!token, 'debe remover token después del logout');
  });
});