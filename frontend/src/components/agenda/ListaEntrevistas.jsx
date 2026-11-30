import { useIdioma } from '../../context/IdiomaContext.jsx';

const CLAVES_ESTADO = {
  programada: 'agenda.programada',
  realizada: 'agenda.realizada',
  cancelada: 'agenda.cancelada',
  no_asistio: 'agenda.noAsistio',
};
const CLAVES_SYNC = {
  pendiente: 'agenda.pendienteSync',
  sincronizada: 'agenda.sincronizada',
  error: 'agenda.errorSync',
  local: 'agenda.soloLocal',
};

const CLASES_SYNC = {
  pendiente: 'text-bg-warning',
  sincronizada: 'text-bg-success',
  error: 'text-bg-danger',
  local: 'text-bg-secondary',
};

const fecha = (valor) => {
  const datos = new Date(valor);
  return Number.isNaN(datos.getTime()) ? null : datos;
};

export default function ListaEntrevistas({
  entrevistas = [],
  puedeEvaluar = false,
  sincronizandoId = null,
  confirmandoId = null,
  onEditar,
  onEliminar,
  onSincronizar,
}) {
  const { t, idioma } = useIdioma();
  const formatoDia = new Intl.DateTimeFormat(idioma === 'en' ? 'en-US' : 'es-CL', {
    weekday: 'long', day: 'numeric', month: 'long',
  });
  const formatoHora = new Intl.DateTimeFormat(idioma === 'en' ? 'en-US' : 'es-CL', {
    hour: '2-digit', minute: '2-digit',
  });
  if (entrevistas.length === 0) {
    return (
      <div className="agenda-vacia">
        <i className="bi bi-calendar2-plus" aria-hidden="true" />
        <h2>{t('agenda.sinEntrevistas')}</h2>
        <p>{t('agenda.sinEntrevistasDetalle')}</p>
      </div>
    );
  }

  return (
    <div className="agenda-lista">
      {entrevistas.map((entrevista) => {
        const inicio = fecha(entrevista.fechaInicio);
        const fin = fecha(entrevista.fechaFin);
        const estadoSync = entrevista.estadoSync ?? 'pendiente';
        return (
          <article className="agenda-entrevista" key={entrevista.id}>
            <div className="agenda-fecha" aria-hidden="true">
              <strong>{inicio ? inicio.getDate() : '—'}</strong>
              <span>
                {inicio
                  ? inicio.toLocaleDateString(idioma === 'en' ? 'en-US' : 'es-CL', { month: 'short' }).replace('.', '')
                  : ''}
              </span>
            </div>
            <div className="agenda-detalle">
              <div className="agenda-detalle-cabecera">
                <div>
                  <span className="agenda-dia">
                    {inicio ? formatoDia.format(inicio) : t('agenda.fechaPorConfirmar')}
                  </span>
                   <h2>{entrevista.titulo || t('agenda.tituloEntrevista', { nombre: entrevista.candidatoNombre })}</h2>
                  <p>
                    {entrevista.candidatoNombre}
                    {entrevista.folio ? ` · ${entrevista.folio}` : ''}
                    {entrevista.cargo ? ` · ${entrevista.cargo}` : ''}
                  </p>
                </div>
                <div className="agenda-badges">
                  <span className="badge rounded-pill text-bg-light border">
                    {CLAVES_ESTADO[entrevista.estado]
                      ? t(CLAVES_ESTADO[entrevista.estado])
                      : entrevista.estado}
                  </span>
                  <span className={`badge rounded-pill ${CLASES_SYNC[estadoSync] ?? CLASES_SYNC.local}`}>
                    {CLAVES_SYNC[estadoSync] ? t(CLAVES_SYNC[estadoSync]) : estadoSync}
                  </span>
                </div>
              </div>

              <div className="agenda-meta">
                <span>
                  <i className="bi bi-clock" aria-hidden="true" />{' '}
                  {inicio && fin
                    ? `${formatoHora.format(inicio)} – ${formatoHora.format(fin)}`
                    : t('agenda.horarioPorConfirmar')}
                </span>
                {entrevista.lugar && (
                  <span>
                    <i className="bi bi-geo-alt" aria-hidden="true" /> {entrevista.lugar}
                  </span>
                )}
                {entrevista.evaluadorEmail && (
                  <span>
                    <i className="bi bi-person-badge" aria-hidden="true" /> {entrevista.evaluadorEmail}
                  </span>
                )}
              </div>

              {entrevista.errorSync && (
                <p className="agenda-error">
                  <i className="bi bi-exclamation-triangle" aria-hidden="true" /> {entrevista.errorSync}
                </p>
              )}

              <div className="agenda-acciones">
                {entrevista.meetUrl && (
                  <a
                    className="boton boton-primario boton-sm"
                    href={entrevista.meetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <i className="bi bi-camera-video" aria-hidden="true" /> {t('agenda.entrarMeet')}
                  </a>
                )}
                {puedeEvaluar && (
                  <>
                    <button
                      type="button"
                      className="boton boton-secundario boton-sm"
                      onClick={() => onSincronizar?.(entrevista)}
                      disabled={sincronizandoId === entrevista.id}
                    >
                      <i className="bi bi-arrow-repeat" aria-hidden="true" />
                      {sincronizandoId === entrevista.id ? t('agenda.sincronizando') : t('agenda.sincronizar')}
                    </button>
                    <button
                      type="button"
                      className="boton boton-secundario boton-sm"
                      onClick={() => onEditar?.(entrevista)}
                    >
                      <i className="bi bi-pencil" aria-hidden="true" /> {t('agenda.editar')}
                    </button>
                    <button
                      type="button"
                      className={`boton boton-peligro boton-sm${confirmandoId === entrevista.id ? ' boton-confirmar' : ''}`}
                      onClick={() => onEliminar?.(entrevista)}
                      aria-label={
                        confirmandoId === entrevista.id ? t('agenda.confirmarEliminar') : t('comun.eliminar')
                      }
                    >
                      <i className="bi bi-trash" aria-hidden="true" />
                      {confirmandoId === entrevista.id ? t('agenda.confirmar') : t('agenda.eliminar')}
                    </button>
                  </>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
