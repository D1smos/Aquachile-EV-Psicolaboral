import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IdiomaProvider, useIdioma } from '../context/IdiomaContext.jsx';
import SelectorIdioma from './SelectorIdioma.jsx';

const CLAVE = 'aquachile_idioma';

function Muestra() {
  const { idioma, t, traducirEstado, traducirIdoneidad, traducirRol } = useIdioma();
  return (
    <div>
      <span data-testid="idioma">{idioma}</span>
      <span data-testid="inicio">{t('nav.inicio')}</span>
      <span data-testid="pendientes">{t('dashboard.pendientes', { n: 3 })}</span>
      <span data-testid="estado">{traducirEstado('En Proceso')}</span>
      <span data-testid="idoneidad">{traducirIdoneidad('Idóneo con observaciones')}</span>
      <span data-testid="rol">{traducirRol('psicologo')}</span>
      <span data-testid="desconocido">{traducirEstado('Estado inventado')}</span>
    </div>
  );
}

const montar = () =>
  render(
    <IdiomaProvider>
      <SelectorIdioma />
      <Muestra />
    </IdiomaProvider>,
  );

describe('SelectorIdioma', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.lang = '';
  });

  afterEach(cleanup);

  it('inicia en español, persiste el idioma y actualiza el lang del documento', async () => {
    montar();

    expect(screen.getByTestId('idioma')).toHaveTextContent('es');
    expect(screen.getByTestId('inicio')).toHaveTextContent('Inicio');
    expect(screen.getByTestId('estado')).toHaveTextContent('En Proceso');
    expect(screen.getByTestId('idoneidad')).toHaveTextContent('Idóneo con observaciones');
    expect(screen.getByTestId('rol')).toHaveTextContent('Evaluador');
    expect(screen.getByTestId('desconocido')).toHaveTextContent('Estado inventado');

    expect(screen.getByRole('button', { name: 'Español' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'false');

    await waitFor(() => expect(document.documentElement.lang).toBe('es'));
    expect(localStorage.getItem(CLAVE)).toBe('es');
  });

  it('cambia a inglés al pulsar EN y traduce los textos clave', async () => {
    const user = userEvent.setup();
    montar();

    await user.click(screen.getByRole('button', { name: 'English' }));

    expect(screen.getByTestId('idioma')).toHaveTextContent('en');
    expect(screen.getByTestId('inicio')).toHaveTextContent('Home');
    expect(screen.getByTestId('pendientes')).toHaveTextContent('3 pending review');
    expect(screen.getByTestId('estado')).toHaveTextContent('In Progress');
    expect(screen.getByTestId('idoneidad')).toHaveTextContent('Suitable with observations');
    expect(screen.getByTestId('rol')).toHaveTextContent('Evaluator');

    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Español' })).toHaveAttribute('aria-pressed', 'false');

    await waitFor(() => expect(document.documentElement.lang).toBe('en'));
    expect(localStorage.getItem(CLAVE)).toBe('en');
  });

  it('recupera el idioma guardado y vuelve a español con el botón ES', async () => {
    localStorage.setItem(CLAVE, 'en');
    const user = userEvent.setup();
    montar();

    expect(screen.getByTestId('idioma')).toHaveTextContent('en');
    expect(screen.getByTestId('inicio')).toHaveTextContent('Home');

    await user.click(screen.getByRole('button', { name: 'Español' }));

    expect(screen.getByTestId('idioma')).toHaveTextContent('es');
    expect(screen.getByTestId('inicio')).toHaveTextContent('Inicio');
    await waitFor(() => expect(document.documentElement.lang).toBe('es'));
    expect(localStorage.getItem(CLAVE)).toBe('es');
  });

  it('funciona sin proveedor mostrando español como respaldo seguro', () => {
    render(<SelectorIdioma />);

    expect(screen.getByRole('group', { name: 'Seleccionar idioma' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Español' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'false');
  });
});
