import ListaEvidencias from './ListaEvidencias.jsx';
import { useIdioma } from '../../context/IdiomaContext.jsx';

export default function TarjetaCompetencia({ competencia }) {
  const { t } = useIdioma();
  if (!competencia) {
    return null;
  }

  const nivel = Math.max(0, Math.min(5, Number(competencia.nivel) || 0));
  const confianza = Math.max(0, Math.min(1, Number(competencia.confianza) || 0));
  const porcentajeNivel = (nivel / 5) * 100;
  const porcentajeConfianza = Math.round(confianza * 100);

  return (
    <article className="analisis-ia-competencia">
      <div className="analisis-ia-competencia-cabecera">
        <h5>{competencia.nombre ?? competencia.id ?? t('ia.competenciaFallback')}</h5>
        <span className="badge rounded-pill text-bg-light border">{t('ia.nivel', { nivel })}</span>
      </div>

      <div className="analisis-ia-progreso" aria-label={t('ia.nivelAria', { nivel })}>
        <span style={{ width: `${porcentajeNivel}%` }} />
      </div>

      <div className="analisis-ia-confianza">
          <span>{t('ia.confianza', { n: porcentajeConfianza })}</span>
          <div className="progress" role="progressbar" aria-label={t('ia.confianzaAria')} aria-valuenow={porcentajeConfianza} aria-valuemin="0" aria-valuemax="100">
          <div className="progress-bar" style={{ width: `${porcentajeConfianza}%` }} />
        </div>
      </div>

      <ListaEvidencias evidencias={competencia.evidencia} vacio={t('ia.sinEvidenciaCompetencia')} />
    </article>
  );
}
