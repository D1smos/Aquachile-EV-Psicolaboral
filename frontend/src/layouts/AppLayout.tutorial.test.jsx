import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import AppLayout from './AppLayout.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';

const estadoAuth = vi.hoisted(() => ({
  usuario: { nombre: 'Ana Analista', email: 'analista@aquachile.cl', rol: 'analista' },
}));

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ usuario: estadoAuth.usuario }),
}));

function Pantalla() {
  const { pathname } = useLocation();
  const navegar = useNavigate();
  return (
    <div>
      <span data-testid="pathname">{pathname}</span>
      <button type="button" onClick={() => navegar('/')}>ir-publico</button>
      <button type="button" onClick={() => navegar('/dashboard')}>ir-dashboard</button>
    </div>
  );
}

function renderApp(initial = '/dashboard') {
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <ToastProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="*" element={<Pantalla />} />
          </Route>
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('AppLayout y continuidad del tutorial', () => {
  beforeEach(() => {
    localStorage.clear();
    estadoAuth.usuario = { nombre: 'Ana Analista', email: 'analista@aquachile.cl', rol: 'analista' };
  });

  afterEach(cleanup);

  test.each(['/dashboard', '/dashboard/', '/kanban', '/kanban/', '/jefatura', '/documentos', '/agenda', '/candidatos/abc/ficha'])('mantiene el layout privado en %s', async (ruta) => {
    localStorage.setItem('aquachile_tutorial_visto_analista@aquachile.cl', '1');
    renderApp(ruta);

    expect(await screen.findByRole('button', { name: 'Tutorial guiado' })).toBeInTheDocument();
    expect(document.querySelector('.app-layout-privado')).toBeInTheDocument();
    expect(screen.getByTestId('pathname')).toHaveTextContent(ruta);
    expect(screen.queryByRole('dialog', { name: /Tutorial guiado/i })).not.toBeInTheDocument();
  });

  test('mantiene el layout público fuera de las rutas internas', async () => {
    localStorage.setItem('aquachile_tutorial_visto_analista@aquachile.cl', '1');
    renderApp('/');

    await waitFor(() => expect(screen.getByTestId('pathname')).toHaveTextContent(/^\/$/));
    expect(document.querySelector('.app-layout-privado')).not.toBeInTheDocument();
  });

  test('conserva el paso al navegar entre módulos y volver al Dashboard', async () => {
    const user = userEvent.setup();
    renderApp('/dashboard');

    expect(await screen.findByRole('dialog', { name: /Tutorial guiado/i })).toBeInTheDocument();
    expect(screen.getByText('Paso 1 de 4')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByText('Paso 2 de 4')).toBeInTheDocument();
    expect(screen.getByTestId('pathname')).toHaveTextContent('/dashboard');

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByText('Paso 3 de 4')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('pathname')).toHaveTextContent('/kanban'));
    expect(screen.getByRole('dialog', { name: /Tutorial guiado/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Anterior' }));
    expect(screen.getByText('Paso 2 de 4')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('pathname')).toHaveTextContent('/dashboard'));
    expect(screen.getByRole('dialog', { name: /Tutorial guiado/i })).toBeInTheDocument();
    expect(localStorage.getItem('aquachile_tutorial_visto_analista@aquachile.cl')).toBeNull();
  });

  test('no reabre el tutorial al volver al Dashboard después de omitirlo', async () => {
    const user = userEvent.setup();
    renderApp('/dashboard');

    await screen.findByRole('dialog', { name: /Tutorial guiado/i });
    await user.click(screen.getAllByRole('button', { name: 'Omitir' })[0]);

    expect(screen.queryByRole('dialog', { name: /Tutorial guiado/i })).not.toBeInTheDocument();
    expect(localStorage.getItem('aquachile_tutorial_visto_analista@aquachile.cl')).toBe('1');

    await user.click(screen.getByRole('button', { name: 'ir-publico' }));
    await waitFor(() => expect(screen.getByTestId('pathname')).toHaveTextContent(/^\/$/));

    await user.click(screen.getByRole('button', { name: 'ir-dashboard' }));
    await waitFor(() => expect(screen.getByTestId('pathname')).toHaveTextContent('/dashboard'));

    expect(screen.queryByRole('dialog', { name: /Tutorial guiado/i })).not.toBeInTheDocument();
  });
});
