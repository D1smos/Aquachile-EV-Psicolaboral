import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import userEventLib from '@testing-library/user-event';
import { describe, expect, test, beforeEach } from 'vitest';
import { AuthProvider } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import AppLayout from './AppLayout.jsx';

function renderPublic(path = '/', content = 'Contenido') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="*" element={<div>{content}</div>} />
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('AppLayout', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('renderiza layout publico (home)', () => {
    renderPublic('/', 'Contenido');
    expect(screen.getByText('Contenido')).toBeInTheDocument();
  });

  test('renderiza layout publico (ofertas)', () => {
    renderPublic('/ofertas', 'Ofertas contenido');
    expect(screen.getByText('Ofertas contenido')).toBeInTheDocument();
  });

  test('renderiza layout privado con sidebar cuando autenticado', () => {
    localStorage.setItem('aquachile_usuario', JSON.stringify({ nombre: 'Ana', rol: 'analista' }));
    localStorage.setItem('aquachile_token', 'tok');
    renderPublic('/dashboard');
    expect(screen.getAllByText(/Inicio/i).length).toBeGreaterThan(0);
  });

  test('renderiza en agenda', () => {
    localStorage.setItem('aquachile_usuario', JSON.stringify({ nombre: 'Ana', rol: 'analista' }));
    localStorage.setItem('aquachile_token', 'tok');
    renderPublic('/agenda', 'Agenda contenido');
    expect(screen.getByText('Agenda contenido')).toBeInTheDocument();
  });
});

describe('AppLayout extra', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('aquachile_usuario', JSON.stringify({ nombre: 'Ana', rol: 'analista', email: 'a@x.cl' }));
    localStorage.setItem('aquachile_token', 'tok');
    localStorage.setItem('aquachile_tutorial_visto_a@x.cl', '1');
  });

  test('renderiza layout privado para psicologo', () => {
    localStorage.setItem('aquachile_usuario', JSON.stringify({ nombre: 'P', rol: 'psicologo' }));
    localStorage.setItem('aquachile_token', 'tok');
    renderPublic('/dashboard');
    expect(screen.getAllByText(/Inicio/i).length).toBeGreaterThan(0);
  });

  test('renderiza en documentos', () => {
    renderPublic('/documentos', 'Docs');
    expect(screen.getByText('Docs')).toBeInTheDocument();
  });

  test('relanza tutorial guiado desde sidebar', async () => {
    renderPublic('/dashboard');
    expect((await screen.findAllByText(/Panel de gestión/i)).length).toBeGreaterThan(0);
    const sidebar = screen.getAllByRole('complementary', { name: /Menú del panel|Menu del panel/i })[0];
    expect(within(sidebar).getByRole('button', { name: 'Tutorial guiado' })).toBeInTheDocument();
  });
});

describe('AppLayout menu', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('aquachile_usuario', JSON.stringify({ nombre: 'Ana', rol: 'analista', email: 'a@x.cl' }));
    localStorage.setItem('aquachile_token', 'tok');
    localStorage.setItem('aquachile_tutorial_visto_a@x.cl', '1');
  });

  test('abre y cierra menú móvil', async () => {
    const user = userEventLib.setup();
    renderPublic('/dashboard', 'X');
    const btnAbrir = screen.getAllByRole('button', { name: /Abrir menú/i })[0];
    await user.click(btnAbrir);
    const btnCerrar = screen.getAllByRole('button', { name: /Cerrar menú/i })[0];
    await user.click(btnCerrar);
    expect(screen.getAllByRole('button', { name: /Abrir menú/i }).length).toBeGreaterThan(0);
  });
});
