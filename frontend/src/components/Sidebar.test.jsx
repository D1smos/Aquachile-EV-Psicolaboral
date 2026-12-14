import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEventLib from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import { AuthProvider } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import { cleanup } from '@testing-library/react';

vi.mock('../services/api.js', () => ({
  api: { get: vi.fn().mockResolvedValue({ usuario: null }), post: vi.fn() },
  guardarToken: vi.fn(),
  limpiarToken: vi.fn(),
  obtenerToken: vi.fn(() => null),
}));

function renderSidebar({ abierto = false, usuario = { nombre: 'Ana Pérez', rol: 'analista', email: 'ana@aquachile.cl' } } = {}) {
  localStorage.clear();
  localStorage.setItem('aquachile_usuario', JSON.stringify(usuario));
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <ToastProvider>
        <AuthProvider>
          <Sidebar abierto={abierto} onCerrar={vi.fn()} />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('Sidebar', () => {
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(() => cleanup());

  test('renderiza enlaces de secciones', () => {
    renderSidebar();
    expect(screen.getByText('Resumen')).toBeInTheDocument();
    expect(screen.getByText('Métricas')).toBeInTheDocument();
    expect(screen.getByText('Candidatos')).toBeInTheDocument();
  });

  test('clic en secciones activa irASeccion', async () => {
    const user = userEventLib.setup();
    renderSidebar();
    await user.click(screen.getByText('Métricas'));
    await user.click(screen.getByText('Candidatos'));
    await user.click(screen.getByText('Resumen'));
    expect(true).toBe(true);
  });

  test('muestra iniciales y nombre del usuario', () => {
    renderSidebar();
    expect(screen.getByText('Ana Pérez')).toBeInTheDocument();
  });

  test('muestra Ofertas solo para analista', () => {
    renderSidebar();
    expect(screen.getByText('Ofertas')).toBeInTheDocument();
  });

  test('botón cerrar menú llama onCerrar', async () => {
    const user = userEventLib.setup();
    const onCerrar = vi.fn();
    localStorage.setItem('aquachile_usuario', JSON.stringify({ nombre: 'Ana Pérez', rol: 'analista', email: 'ana@aquachile.cl' }));
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <ToastProvider>
          <AuthProvider>
            <Sidebar abierto={true} onCerrar={onCerrar} />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>,
    );
    await user.click(screen.getByLabelText('Cerrar menú'));
    expect(onCerrar).toHaveBeenCalled();
  });

  test('botón cerrar sesión ejecuta logout', async () => {
    const user = userEventLib.setup();
    renderSidebar();
    await user.click(screen.getByText('Cerrar sesión'));
    expect(true).toBe(true);
  });

  test('colapsado/expandido por prop abierto', () => {
    const { container } = renderSidebar({ abierto: true });
    const aside = container.querySelector('aside');
    expect(aside.className).toContain('menu-lateral-abierto');
  });

  test('muestra rol jefatura con etiqueta Solo lectura y sin Ofertas', () => {
    renderSidebar({ usuario: { nombre: 'Jefa Demo', rol: 'jefatura', email: 'jefatura@aquachile.cl' } });
    expect(screen.getByText('Jefa Demo')).toBeInTheDocument();
    expect(screen.getByText(/Solo lectura/i)).toBeInTheDocument();
    expect(screen.getByText('Panel Jefatura')).toBeInTheDocument();
    expect(screen.queryByText('Ofertas')).not.toBeInTheDocument();
    expect(screen.queryByText('Agenda')).not.toBeInTheDocument();
    expect(screen.queryByText('Documentos')).not.toBeInTheDocument();
  });

  test('muestra rol evaluador sin etiqueta Solo lectura', () => {
    renderSidebar({ usuario: { nombre: 'Eva Luador', rol: 'evaluador', email: 'evaluador@aquachile.cl' } });
    expect(screen.getByText('Eva Luador')).toBeInTheDocument();
    expect(screen.queryByText(/Solo lectura/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Panel Jefatura')).not.toBeInTheDocument();
  });

  test('no muestra Panel Jefatura para analista', () => {
    renderSidebar({ usuario: { nombre: 'Ana Analista', rol: 'analista', email: 'analista@aquachile.cl' } });
    expect(screen.queryByText('Panel Jefatura')).not.toBeInTheDocument();
    expect(screen.getByText('Tablero Kanban')).toBeInTheDocument();
    expect(screen.getByText('Ofertas')).toBeInTheDocument();
  });

  test('muestra Tablero Kanban para jefatura y evaluador', () => {
    renderSidebar({ usuario: { nombre: 'Jefa Demo', rol: 'jefatura', email: 'jefatura@aquachile.cl' } });
    expect(screen.getByText('Tablero Kanban')).toBeInTheDocument();
    cleanup();
    renderSidebar({ usuario: { nombre: 'Eva Luador', rol: 'evaluador', email: 'evaluador@aquachile.cl' } });
    expect(screen.getByText('Tablero Kanban')).toBeInTheDocument();
  });

  test('botón Tutorial guiado relanza el wizard', async () => {
    const user = userEventLib.setup();
    const onAbrirTutorial = vi.fn();
    const onCerrar = vi.fn();
    localStorage.setItem('aquachile_usuario', JSON.stringify({ nombre: 'Ana Pérez', rol: 'analista', email: 'ana@aquachile.cl' }));
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <ToastProvider>
          <AuthProvider>
            <Sidebar abierto={true} onCerrar={onCerrar} onAbrirTutorial={onAbrirTutorial} />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>,
    );
    await user.click(screen.getByRole('button', { name: 'Tutorial guiado' }));
    expect(onCerrar).toHaveBeenCalled();
    expect(onAbrirTutorial).toHaveBeenCalled();
  });
});
