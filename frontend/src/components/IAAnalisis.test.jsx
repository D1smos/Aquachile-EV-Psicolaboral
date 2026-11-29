import { describe, test, expect, beforeEach, afterEach } from "vitest";
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import IAAnalisis from '../components/IAAnalisis.jsx';

describe('IAAnalisis', () => {
  beforeEach(() => {
    // Configurar estado inicial
    localStorage.setItem('jwt_token', 'test-token');
  });

  test('muestra idoneidad y afinidad IA', () => {
    render(<IAAnalisis candidatoId="1" />);

    // Debería mostrar la idoneidad
    const idoneidad = screen.getByText(/Idoneidad/);
    assert.ok(idoneidad, 'debe mostrar idoneidad');

    // Debería mostrar la afinidad
    const afinidad = screen.getByText(/Afínidad IA/);
    assert.ok(afinidad, 'debe mostrar afinidad IA');
  });

  test('muestra criterios evaluados en lista', () => {
    render(<IAAnalisis candidatoId="1" />);

    // Debería mostrar los criterios en una lista
    const criterios = screen.getByText(/criteriosEvaluados/i) || screen.getByText(/Criterios evaluados/i);
    assert.ok(criterios, 'debe mostrar criterios evaluados');
  });

  test('muestra limitaciones del análisis', () => {
    render(<IAAnalisis candidatoId="1" />);

    // Debería mostrar las limitaciones
    const limitaciones = screen.getByText(/limitaciones/i);
    assert.ok(limitaciones, 'debe mostrar limitaciones');

    // Debería haber una alerta de revisión humana
    const alerta = screen.getByRole('alert', { name: /revisión humana|apoyo orientativo/i });
    assert.ok(alerta, 'debe mostrar alerta de revisión humana obligatoria');
  });

  test('muestra mensaje de que la IA es solo orientativa', () => {
    render(<IAAnalisis candidatoId="1" />);

    // Debería contener el texto de advertencia
    const advertencia = screen.getByText(/apoyo orientativo|orientativo|revisión humana obligatoria/i);
    assert.ok(advertencia, 'debe indicar que la IA es solo un apoyo orientativo');
  });
});