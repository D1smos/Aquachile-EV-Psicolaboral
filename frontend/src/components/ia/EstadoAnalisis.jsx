import { useIdioma } from '../../context/IdiomaContext.jsx';

const CLASES_ESTADO = {
  borrador: 'text-bg-warning',
  revisado: 'text-bg-success',
  descartado: 'text-bg-secondary',
};

const formatearFecha = (valor, idioma) => {
  if (!valor) return null;
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return null;
  return fecha.toLocaleDateString(idioma === 'en' ? 'en-US' : 'es-CL', { dateStyle: 'medium' });
};

export default function EstadoAnalisis({ analisis, cacheHit = false }) {
  const { t, idioma } = useIdioma();
  if (!analisis) return null;

  const resultado = analisis.resultado ?? {};
  const afinidad = resultado.afinidad ?? {};
  const estado = analisis.estado ?? 'borrador';
  const score = Math.max(0, Math.min(100, Number(afinidad.score) || 0));
  const nivel = afinidad.nivel ?? 'bajo';
  const palabrasClave = resultado.palabrasClaveDetectadas ?? [];
  const confianza = Number.isFinite(Number(resultado.confianza)) ? Number(resultado.confianza) : null;
  const fechaGeneracion = formatearFecha(analisis.creadoEn ?? analisis.actualizadoEn, idioma);
  const advertencias = Array.isArray(resultado.advertencias) ? resultado.advertencias : [];
  const claveEstado = ({ borrador: 'ia.borrador', revisado: 'ia.revisado', descartado: 'ia.descartado' })[estado] ?? 'ia.borrador';
  const claveNivel = ({ bajo: 'ia.afinidadBaja', medio: 'ia.afinidadMedia', alto: 'ia.afinidadAlta' })[nivel] ?? 'ia.afinidadBaja';

  return (
    <header className="analisis-ia-cabecera">
      <div className="analisis-ia-cabecera-principal">
        <div>
          <div className="analisis-ia-badges">
            <span className={`badge rounded-pill ${CLASES_ESTADO[estado] ?? CLASES_ESTADO.borrador}`}>
              {t(claveEstado)}
            </span>
            {cacheHit && (
              <span className="badge rounded-pill text-bg-info">
                <i className="bi bi-lightning-charge-fill" aria-hidden="true" /> {t('ia.desdeCache')}
              </span>
            )}
            <span className="badge rounded-pill text-bg-light border">
              <i className="bi bi-cpu" aria-hidden="true" /> {analisis.modelo ?? t('ia.modelo')}
            </span>
            {analisis.promptVersion && (
              <span className="badge rounded-pill text-bg-light border">
                <i className="bi bi-tag" aria-hidden="true" /> {analisis.promptVersion}
              </span>
            )}
          </div>
          <h3>{t('ia.titulo')}</h3>
          <p>{resultado.resumen ?? t('ia.sinResumen')}</p>
        </div>

        <div className="analisis-ia-score" aria-label={t('ia.afinidadAria', { score })}>
          <strong>{score}%</strong>
          <span>{t(claveNivel)}</span>
          <span className="analisis-ia-score-barra" aria-hidden="true">
            <span style={{ width: `${score}%` }} />
          </span>
        </div>
      </div>

      <div className="analisis-ia-meta">
        <span>
          <i className="bi bi-briefcase" aria-hidden="true" />{' '}
          {t('ia.anosEstimados', { n: Number(resultado.anosExperienciaEstimados) || 0 })}
        </span>
        {confianza !== null && (
          <span>
            <i className="bi bi-graph-up" aria-hidden="true" />{' '}
            {t('ia.confianzaGlobal', { n: Math.round(confianza * 100) })}
          </span>
        )}
        {fechaGeneracion && (
          <span>
            <i className="bi bi-calendar3" aria-hidden="true" />{' '}
            {t('ia.generado', { fecha: fechaGeneracion })}
          </span>
        )}
        {palabrasClave.length > 0 && (
          <div className="analisis-ia-chips" aria-label={t('ia.palabrasAria')}>
            {palabrasClave.map((palabra) => (
              <span className="chip chip-ok" key={palabra}>{palabra}</span>
            ))}
          </div>
        )}
      </div>

      {advertencias.length > 0 && (
        <ul className="analisis-ia-advertencias">
          {advertencias.map((advertencia, indice) => (
            <li key={`${advertencia.slice(0, 32)}-${indice}`}>
              <i className="bi bi-exclamation-circle" aria-hidden="true" /> {advertencia}
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}
