import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import TutorialGuiado from './TutorialGuiado.jsx';
import { claveTutorial } from '../utils/tutorial.js';

const estadoAuth = vi.hoisted(() => ({ usuario: { nombre: 'Ana Analista', email: 'analista@aquachile.cl', rol: 'analista' } }));
vi.mock('../context/AuthContext.jsx', () => ({ useAuth: () => ({ usuario: estadoAuth.usuario }) }));

function Pathname() {
  const { pathname } = useLocation();
  return <div data-testid="pathname">{pathname}</div>;
}

function renderTour(ui, initial = '/dashboard') {
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <Routes>
        <Route path="*" element={<>{ui}<Pathname /></>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('TutorialGuiado spotlight', () => {
  let originalRect;
  beforeEach(() => {
    originalRect = window.HTMLElement.prototype.getBoundingClientRect;
    localStorage.clear();
    estadoAuth.usuario = { nombre: 'Ana Analista', email: 'analista@aquachile.cl', rol: 'analista' };
    window.HTMLElement.prototype.getBoundingClientRect = function () {
      const tour = this.getAttribute?.('data-tour');
      if (tour) return { top: 100, left: 100, width: 120, height: 40, right: 220, bottom: 140, x: 100, y: 100, toJSON() {} };
      return { top: 0, left: 0, width: 0, height: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON() {} };
    };
  });
  afterEach(() => {
    if (originalRect) window.HTMLElement.prototype.getBoundingClientRect = originalRect;
    cleanup();
  });

  it('muestra spotlight cuando encuentra el elemento y navega siguiente/anterior por ruta', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    const { container } = renderTour(
      <>
        <button data-tour="nav-dashboard">Dashboard</button>
        <button data-tour="nav-ofertas">Ofertas</button>
        <button data-tour="nav-kanban">Kanban</button>
        <button data-tour="nav-jefatura">Jefatura</button>
        <TutorialGuiado abierto alCerrar={alCerrar} />
      </>,
      '/dashboard',
    );

    expect(screen.getByRole('dialog', { name: /Tutorial guiado/i })).toBeInTheDocument();
    expect(screen.getByText('Paso 1 de 4')).toBeInTheDocument();
    expect(screen.getByText(/Bienvenida y acceso corporativo/i)).toBeInTheDocument();
    // spotlight rendered (box-shadow highlight)
    await waitFor(() => {
      const highlight = container.querySelector('[aria-hidden="true"][style*="box-shadow"]');
      expect(highlight).toBeTruthy();
    });

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByText('Paso 2 de 4')).toBeInTheDocument();
    expect(screen.getByTestId('pathname').textContent).toBe('/dashboard');

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByText('Paso 3 de 4')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('pathname').textContent).toBe('/kanban'));

    await user.click(screen.getByRole('button', { name: 'Anterior' }));
    expect(screen.getByText('Paso 2 de 4')).toBeInTheDocument();
  });

  it('usa fallback centrado cuando no existe el elemento y cierra con Escape guardando', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    renderTour(<TutorialGuiado abierto alCerrar={alCerrar} />, '/dashboard');
    await waitFor(() => expect(screen.getByText(/No se pudo resaltar este elemento/i)).toBeInTheDocument());
    await user.keyboard('{Escape}');
    expect(localStorage.getItem(claveTutorial(estadoAuth.usuario))).toBe('1');
    expect(alCerrar).toHaveBeenCalled();
  });

  it('omite y guarda marca', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    renderTour(<><button data-tour="nav-dashboard">Dashboard</button><TutorialGuiado abierto alCerrar={alCerrar} /></>, '/dashboard');
    await user.click(screen.getAllByRole('button', { name: 'Omitir' })[0]);
    expect(localStorage.getItem(claveTutorial(estadoAuth.usuario))).toBe('1');
    expect(alCerrar).toHaveBeenCalled();
  });

  it('filtra pasos para jefatura y solo usa rutas permitidas', async () => {
    const user = userEvent.setup();
    estadoAuth.usuario = { nombre: 'Jefa', email: 'jefatura@aquachile.cl', rol: 'jefatura' };
    renderTour(<><button data-tour="nav-jefatura">Jefatura</button><button data-tour="nav-kanban">Kanban</button><button data-tour="btn-tutorial">Ayuda</button><TutorialGuiado abierto alCerrar={vi.fn()} /></>, '/jefatura');
    expect(screen.getByText('Paso 1 de 3')).toBeInTheDocument();
    expect(screen.getByText(/Modo Solo Lectura/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await waitFor(() => expect(screen.getByTestId('pathname').textContent).toBe('/kanban'));
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await waitFor(() => expect(screen.getByTestId('pathname').textContent).toBe('/agenda'));
    expect(screen.getByRole('button', { name: 'Finalizar' })).toBeInTheDocument();
  });

  it('filtra pasos para analista', () => {
    estadoAuth.usuario = { nombre: 'Ana Analista', email: 'analista@aquachile.cl', rol: 'analista' };
    renderTour(<><button data-tour="nav-dashboard">D</button><TutorialGuiado abierto alCerrar={vi.fn()} /></>, '/dashboard');
    expect(screen.getByText('Paso 1 de 4')).toBeInTheDocument();
    expect(screen.getByText(/Bienvenida y acceso corporativo/i)).toBeInTheDocument();
  });
});
