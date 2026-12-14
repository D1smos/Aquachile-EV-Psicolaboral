import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import TutorialGuiado from './TutorialGuiado.jsx';
import { claveTutorial, normalizarRuta } from '../utils/tutorial.js';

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

function TourConEstado({ alCerrarCb }) {
  const [abierto, setAbierto] = useState(true);
  return (
    <TutorialGuiado
      abierto={abierto}
      alCerrar={() => {
        setAbierto(false);
        alCerrarCb?.();
      }}
    />
  );
}

describe('TutorialGuiado spotlight', () => {
  let originalRect;
  let originalScrollIntoView;
  let originalInnerWidth;
  let scrollIntoView;
  beforeEach(() => {
    originalRect = window.HTMLElement.prototype.getBoundingClientRect;
    originalScrollIntoView = window.HTMLElement.prototype.scrollIntoView;
    originalInnerWidth = window.innerWidth;
    scrollIntoView = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollIntoView;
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
    if (originalScrollIntoView) {
      window.HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
    } else {
      delete window.HTMLElement.prototype.scrollIntoView;
    }
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: originalInnerWidth });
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

  it('navega antes de resaltar el elemento que vive en otra ruta', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <TutorialGuiado abierto alCerrar={vi.fn()} />
        <Routes>
          <Route path="/dashboard" element={<button data-tour="nav-dashboard">Dashboard</button>} />
          <Route path="/kanban" element={<button data-tour="nav-kanban">Kanban</button>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(container.querySelector('[aria-hidden="true"][style*="box-shadow"]')).toBeTruthy();
    });

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByRole('button', { name: 'Kanban' })).toBeInTheDocument();
    expect(screen.getByText('Paso 3 de 4')).toBeInTheDocument();
    await waitFor(() => {
      expect(container.querySelector('[aria-hidden="true"][style*="box-shadow"]')).toBeTruthy();
    });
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

  it('filtra pasos para analista y no navega al módulo exclusivo de jefatura', async () => {
    const user = userEvent.setup();
    estadoAuth.usuario = { nombre: 'Ana Analista', email: 'analista@aquachile.cl', rol: 'analista' };
    renderTour(
      <>
        <button data-tour="nav-dashboard">Dashboard</button>
        <button data-tour="nav-ofertas">Ofertas</button>
        <button data-tour="nav-kanban">Kanban</button>
        <button data-tour="nav-documentos">Documentos</button>
        <button data-tour="nav-jefatura">Jefatura no permitida</button>
        <TutorialGuiado abierto alCerrar={vi.fn()} />
      </>,
      '/dashboard',
    );
    expect(screen.getByText('Paso 1 de 4')).toBeInTheDocument();
    expect(screen.getByText(/Bienvenida y acceso corporativo/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await waitFor(() => expect(screen.getByTestId('pathname')).toHaveTextContent('/kanban'));
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await waitFor(() => expect(screen.getByTestId('pathname')).toHaveTextContent('/documentos'));
    expect(screen.getByText('Paso 4 de 4')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Jefatura no permitida' })).not.toBeInTheDocument();
  });

  it('inicia el tutorial del evaluador en su primer paso', () => {
    estadoAuth.usuario = { nombre: 'Eva Evaluadora', email: 'evaluador@aquachile.cl', rol: 'psicologo' };
    renderTour(<><button data-tour="nav-dashboard">D</button><TutorialGuiado abierto alCerrar={vi.fn()} /></>, '/dashboard');
    expect(screen.getByText('Paso 1 de 4')).toBeInTheDocument();
    expect(screen.getByText(/Bienvenida y flujo de evaluación/i)).toBeInTheDocument();
  });

  it('aísla la marca guardada entre usuarios y roles', () => {
    const analista = { nombre: 'Ana', email: 'ana@aquachile.cl', rol: 'analista' };
    const psicologo = { nombre: 'Pia', email: 'pia@aquachile.cl', rol: 'psicologo' };
    expect(claveTutorial(analista)).not.toBe(claveTutorial(psicologo));
    expect(claveTutorial({ rol: 'jefatura' })).toBe('aquachile_tutorial_visto_jefatura');
  });

  it('normaliza rutas con barra final, query y hash', () => {
    expect(normalizarRuta('/kanban/')).toBe('/kanban');
    expect(normalizarRuta('/kanban///')).toBe('/kanban');
    expect(normalizarRuta('/kanban?algo=1')).toBe('/kanban');
    expect(normalizarRuta('/kanban#seccion')).toBe('/kanban');
    expect(normalizarRuta('/')).toBe('/');
  });

  it('mantiene el paso cuando la ruta solo difiere por la barra final', () => {
    renderTour(<><button data-tour="nav-dashboard">D</button><TutorialGuiado abierto alCerrar={vi.fn()} /></>, '/dashboard/');
    expect(screen.getByRole('dialog', { name: /Tutorial guiado/i })).toBeInTheDocument();
    expect(screen.getByTestId('pathname').textContent).toBe('/dashboard/');
  });

  it('no desplaza la página si el objetivo ya está cómodamente visible', async () => {
    renderTour(<><button data-tour="nav-dashboard">D</button><TutorialGuiado abierto alCerrar={vi.fn()} /></>, '/dashboard');
    await waitFor(() => {
      expect(document.querySelector('[aria-hidden="true"][style*="box-shadow"]')).toBeTruthy();
    });
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('desplaza el objetivo fuera del área visible y lo centra', async () => {
    window.HTMLElement.prototype.getBoundingClientRect = function () {
      if (this.getAttribute?.('data-tour')) {
        return { top: 760, left: 100, width: 120, height: 40, right: 220, bottom: 800, x: 100, y: 760, toJSON() {} };
      }
      return { top: 0, left: 0, width: 0, height: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON() {} };
    };
    renderTour(<><button data-tour="nav-dashboard">D</button><TutorialGuiado abierto alCerrar={vi.fn()} /></>, '/dashboard');

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
    expect(scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth', block: 'center' }));
  });

  it('posiciona la tarjeta arriba cuando no hay espacio debajo del objetivo', async () => {
    window.HTMLElement.prototype.getBoundingClientRect = function () {
      if (this.getAttribute?.('data-tour')) {
        return { top: 600, left: 100, width: 120, height: 40, right: 220, bottom: 640, x: 100, y: 600, toJSON() {} };
      }
      return { top: 0, left: 0, width: 0, height: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON() {} };
    };
    const { container } = renderTour(<><button data-tour="nav-dashboard">D</button><TutorialGuiado abierto alCerrar={vi.fn()} /></>, '/dashboard');

    await waitFor(() => {
      expect(container.querySelector('[data-posicion]')).toHaveAttribute('data-posicion', 'arriba');
    });
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('recalcula el resaltado al redimensionar la ventana', async () => {
    let top = 100;
    window.HTMLElement.prototype.getBoundingClientRect = function () {
      if (this.getAttribute?.('data-tour')) {
        return { top, left: 100, width: 120, height: 40, right: 220, bottom: top + 40, x: 100, y: top, toJSON() {} };
      }
      return { top: 0, left: 0, width: 0, height: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON() {} };
    };
    const { container } = renderTour(<><button data-tour="nav-dashboard">D</button><TutorialGuiado abierto alCerrar={vi.fn()} /></>, '/dashboard');

    const resaltado = await waitFor(() => {
      const el = container.querySelector('[aria-hidden="true"][style*="box-shadow"]');
      expect(el).toBeTruthy();
      return el;
    });
    expect(resaltado.style.top).toBe('92px');

    top = 300;
    fireEvent(window, new Event('resize'));

    await waitFor(() => {
      const el = container.querySelector('[aria-hidden="true"][style*="box-shadow"]');
      expect(el.style.top).toBe('292px');
    });
  });

  it('abre el menú lateral en móvil cuando el objetivo está fuera de pantalla', async () => {
    const alAbrirMenuLateral = vi.fn();
    let visible = false;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    window.HTMLElement.prototype.getBoundingClientRect = function () {
      if (this.getAttribute?.('data-tour')) {
        const left = visible ? 20 : -260;
        return {
          top: 120,
          left,
          width: 220,
          height: 44,
          right: left + 220,
          bottom: 164,
          x: left,
          y: 120,
          toJSON() {},
        };
      }
      return { top: 0, left: 0, width: 0, height: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON() {} };
    };

    const { container } = renderTour(
      <>
        <div id="menu-lateral">
          <button data-tour="nav-dashboard">Dashboard</button>
        </div>
        <TutorialGuiado abierto alCerrar={vi.fn()} alAbrirMenuLateral={alAbrirMenuLateral} />
      </>,
      '/dashboard',
    );

    await waitFor(() => expect(alAbrirMenuLateral).toHaveBeenCalled());
    expect(container.querySelector('[aria-hidden="true"][style*="box-shadow"]')).toBeFalsy();

    visible = true;
    await waitFor(() => {
      expect(container.querySelector('[aria-hidden="true"][style*="box-shadow"]')).toBeTruthy();
    }, { timeout: 2000 });
  });

  it('cierra el menú lateral en móvil al resaltar contenido principal', async () => {
    const alCerrarMenuLateral = vi.fn();
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    renderTour(
      <>
        <button data-tour="nav-dashboard">Dashboard</button>
        <TutorialGuiado abierto alCerrar={vi.fn()} alCerrarMenuLateral={alCerrarMenuLateral} />
      </>,
      '/dashboard',
    );

    await waitFor(() => expect(alCerrarMenuLateral).toHaveBeenCalled());
  });

  it('regresa a la ruta inicial al finalizar el tour tras navegar a otras rutas', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    estadoAuth.usuario = { nombre: 'Jefa', email: 'jefatura@aquachile.cl', rol: 'jefatura' };
    renderTour(
      <>
        <button data-tour="nav-jefatura">Jefatura</button>
        <button data-tour="nav-kanban">Kanban</button>
        <button data-tour="btn-tutorial">Ayuda</button>
        <TourConEstado alCerrarCb={alCerrar} />
      </>,
      '/jefatura',
    );
    expect(screen.getByText('Paso 1 de 3')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await waitFor(() => expect(screen.getByTestId('pathname').textContent).toBe('/kanban'));
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await waitFor(() => expect(screen.getByTestId('pathname').textContent).toBe('/agenda'));

    await user.click(screen.getByRole('button', { name: 'Finalizar' }));

    await waitFor(() => expect(screen.getByTestId('pathname').textContent).toBe('/jefatura'));
    expect(alCerrar).toHaveBeenCalled();
    expect(localStorage.getItem(claveTutorial(estadoAuth.usuario))).toBe('1');
  });

  it('regresa a la ruta inicial al omitir el tour tras navegar a otras rutas', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    estadoAuth.usuario = { nombre: 'Jefa', email: 'jefatura@aquachile.cl', rol: 'jefatura' };
    renderTour(
      <>
        <button data-tour="nav-jefatura">Jefatura</button>
        <button data-tour="nav-kanban">Kanban</button>
        <button data-tour="btn-tutorial">Ayuda</button>
        <TourConEstado alCerrarCb={alCerrar} />
      </>,
      '/jefatura',
    );

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await waitFor(() => expect(screen.getByTestId('pathname').textContent).toBe('/kanban'));

    await user.click(screen.getAllByRole('button', { name: 'Omitir' })[0]);

    await waitFor(() => expect(screen.getByTestId('pathname').textContent).toBe('/jefatura'));
    expect(alCerrar).toHaveBeenCalled();
    expect(localStorage.getItem(claveTutorial(estadoAuth.usuario))).toBe('1');
  });

  it('regresa a la ruta inicial al cerrar con Escape tras navegar a otras rutas', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    estadoAuth.usuario = { nombre: 'Jefa', email: 'jefatura@aquachile.cl', rol: 'jefatura' };
    renderTour(
      <>
        <button data-tour="nav-jefatura">Jefatura</button>
        <button data-tour="nav-kanban">Kanban</button>
        <button data-tour="btn-tutorial">Ayuda</button>
        <TourConEstado alCerrarCb={alCerrar} />
      </>,
      '/jefatura',
    );

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await waitFor(() => expect(screen.getByTestId('pathname').textContent).toBe('/kanban'));

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.getByTestId('pathname').textContent).toBe('/jefatura'));
    expect(alCerrar).toHaveBeenCalled();
    expect(localStorage.getItem(claveTutorial(estadoAuth.usuario))).toBe('1');
  });
});
