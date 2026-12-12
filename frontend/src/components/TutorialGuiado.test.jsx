import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TutorialGuiado, { claveTutorial } from './TutorialGuiado.jsx';

const estadoAuth = vi.hoisted(() => ({ usuario: { nombre: 'Ana Analista', email: 'analista@aquachile.cl', rol: 'analista' } }));
vi.mock('../context/AuthContext.jsx', () => ({ useAuth: () => ({ usuario: estadoAuth.usuario }) }));

describe('TutorialGuiado', () => {
  beforeEach(() => {
    localStorage.clear();
    estadoAuth.usuario = { nombre: 'Ana Analista', email: 'analista@aquachile.cl', rol: 'analista' };
  });
  afterEach(cleanup);

  it('muestra pasos de analista y navega siguiente/anterior/finalizar guardando localStorage', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    render(<TutorialGuiado abierto alCerrar={alCerrar} />);

    expect(screen.getByRole('dialog', { name: /Tutorial guiado/i })).toBeInTheDocument();
    expect(screen.getByText('Paso 1 de 4')).toBeInTheDocument();
    expect(screen.getByText(/Bienvenida y acceso corporativo/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByText('Paso 2 de 4')).toBeInTheDocument();
    expect(screen.getByText(/Gestión de ofertas/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Anterior' }));
    expect(screen.getByText('Paso 1 de 4')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByText('Paso 4 de 4')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Finalizar' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Finalizar' }));
    expect(localStorage.getItem(claveTutorial(estadoAuth.usuario))).toBe('1');
    expect(alCerrar).toHaveBeenCalled();
  });

  it('omite y guarda marca', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    render(<TutorialGuiado abierto alCerrar={alCerrar} />);
    await user.click(screen.getAllByRole('button', { name: 'Omitir' })[1]);
    expect(localStorage.getItem(claveTutorial(estadoAuth.usuario))).toBe('1');
    expect(alCerrar).toHaveBeenCalled();
  });

  it('muestra contenido de evaluador', () => {
    estadoAuth.usuario = { nombre: 'Eva', email: 'evaluador@aquachile.cl', rol: 'evaluador' };
    render(<TutorialGuiado abierto alCerrar={vi.fn()} />);
    expect(screen.getByText(/flujo de evaluación/i)).toBeInTheDocument();
    expect(screen.getByText('Paso 1 de 4')).toBeInTheDocument();
  });

  it('muestra contenido de jefatura en solo lectura', () => {
    estadoAuth.usuario = { nombre: 'Jefa', email: 'jefatura@aquachile.cl', rol: 'jefatura' };
    render(<TutorialGuiado abierto alCerrar={vi.fn()} />);
    expect(screen.getByText(/Modo Solo Lectura/i)).toBeInTheDocument();
    expect(screen.getByText('Paso 1 de 3')).toBeInTheDocument();
  });
});
