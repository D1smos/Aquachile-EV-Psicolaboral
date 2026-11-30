import { describe, test, expect, afterEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import EstadoAnalisis from './ia/EstadoAnalisis.jsx';
import TarjetaCompetencia from './ia/TarjetaCompetencia.jsx';

const ANALISIS = {
  id: 'a1',
  estado: 'borrador',
  modelo: 'modelo-ia',
  promptVersion: 'v1',
  creadoEn: '2026-01-15T10:00:00.000Z',
  resultado: {
    resumen: 'Experiencia sólida en análisis de datos.',
    anosExperienciaEstimados: 5,
    palabrasClaveDetectadas: ['python', 'sql'],
    afinidad: { score: 82, nivel: 'alto' },
    confianza: 0.8,
    advertencias: ['Verificar título profesional.'],
  },
};

describe('IAAnalisis', () => {
  afterEach(cleanup);

  test('muestra idoneidad, afinidad y metadatos del análisis', () => {
    render(<EstadoAnalisis analisis={ANALISIS} cacheHit />);

    expect(screen.getByText('Análisis IA del currículum')).toBeInTheDocument();
    expect(screen.getByText(ANALISIS.resultado.resumen)).toBeInTheDocument();
    expect(screen.getByText('82%')).toBeInTheDocument();
    expect(screen.getByText('Afinidad alta')).toBeInTheDocument();
    expect(screen.getByText('Desde caché')).toBeInTheDocument();
    expect(screen.getByText('python')).toBeInTheDocument();
    expect(screen.getByText('sql')).toBeInTheDocument();
    expect(screen.getByText('Verificar título profesional.')).toBeInTheDocument();
    expect(screen.getByText('Confianza global: 80%')).toBeInTheDocument();
  });

  test('no renderiza nada sin análisis', () => {
    const { container } = render(<EstadoAnalisis analisis={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  test('muestra nivel y confianza de una competencia con su evidencia', () => {
    render(
      <TarjetaCompetencia
        competencia={{
          nombre: 'Análisis',
          nivel: 4,
          confianza: 0.8,
          evidencia: ['Reportes automatizados'],
        }}
      />,
    );

    expect(screen.getByText('Análisis')).toBeInTheDocument();
    expect(screen.getByText('Nivel 4/5')).toBeInTheDocument();
    expect(screen.getByText('Confianza 80%')).toBeInTheDocument();
    expect(screen.getByText('Reportes automatizados')).toBeInTheDocument();
  });
});
