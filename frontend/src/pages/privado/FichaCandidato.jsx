import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useIdioma } from '../../context/IdiomaContext.jsx';
import EstadoBadge from '../../components/EstadoBadge.jsx';
import DocumentosCandidato from '../../components/DocumentosCandidato.jsx';
import PanelAnalisisIA from '../../components/ia/PanelAnalisisIA.jsx';
import { formatearPorcentaje } from '../../utils/evaluacionUtils.js';
import './ficha-impresion.css';

const Campo = ({ etiqueta, children }) => (
  <div className="ficha-campo">
    <small>{etiqueta}</small>
    <strong>{children ?? '—'}</strong>
  </div>
);
const fechaLocalizada = (valor, idioma) => {
  if (!valor) return '—';
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime())
    ? '—'
    : new Intl.DateTimeFormat(idioma === 'en' ? 'en-US' : 'es-CL', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(fecha).replace('.', '');
};

export default function FichaCandidato() {
  const { id } = useParams();
  const { usuario } = useAuth();
  const { t, idioma, traducirEstado, traducirIdoneidad, traducirRol } = useIdioma();
  const { mostrarToast } = useToast();
  const puedeEvaluar = usuario?.rol === 'psicologo';
  const esJefatura = usuario?.rol === 'jefatura';
  const [ficha, setFicha] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const datos = await api.get(`/candidatos/${id}/ficha`);
      setFicha(datos);
    } catch (capturado) {
      setError(capturado.message);
    } finally {
      setCargando(false);
    }
  }, [id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const candidato = ficha?.candidato;
  const historial = ficha?.historial ?? [];

  const abrirArchivo = async (archivo, modo) => {
    try {
      const datos = await api.get(
        `/candidatos/${id}/archivos/${archivo.id}/url?modo=${modo}`,
      );
      if (datos.url) {
        window.open(datos.url, '_blank', 'noopener');
      } else if (modo === 'download') {
        await api.descargar(datos.descargaUrl, archivo.nombreOriginal);
      } else {
        await api.abrir(datos.previewUrl);
      }
    } catch (capturado) {
      mostrarToast(capturado.message, 'error');
    }
  };

  const descargarPdf = async () => {
    try {
      await api.descargar(`/candidatos/${id}/informe.pdf`, `ficha-${candidato.folio}.pdf`);
      mostrarToast(t('ficha.toastPdf'), 'exito');
    } catch (capturado) {
      mostrarToast(capturado.message, 'error');
    }
  };

  const compartir = async () => {
    const url = `${window.location.origin}/candidatos/${id}/ficha`;
    const texto = t('ficha.compartirTexto', { nombre: candidato.nombre, folio: candidato.folio });
    try {
      if (navigator.share) {
        await navigator.share({ title: t('ficha.compartirTitulo'), text: texto, url });
        return;
      }
      await navigator.clipboard.writeText(`${texto}: ${url}`);
      mostrarToast(t('ficha.toastCopiado'), 'exito');
    } catch {
      mostrarToast(t('ficha.toastCompartir'), 'advertencia');
    }
  };

  const enviarPorCorreo = () => {
    const url = `${window.location.origin}/candidatos/${id}/ficha`;
    const asunto = encodeURIComponent(t('ficha.compartirAsunto', { folio: candidato.folio }));
    const cuerpo = encodeURIComponent(
      t('ficha.compartirCuerpo', { nombre: candidato.nombre, folio: candidato.folio, url }),
    );
    window.location.href = `mailto:?subject=${asunto}&body=${cuerpo}`;
  };

  if (cargando) {
    return (
      <div className="pagina-ficha">
        <div className="cargando-panel" role="status" aria-live="polite">
          <span className="spinner-border text-primary" aria-hidden="true" />
          <p>{t('ficha.cargando')}</p>
        </div>
      </div>
    );
  }

  if (error || !candidato) {
    return (
      <div className="pagina-ficha">
        <div className="alerta alerta-error" role="alert">
          <div>
            <i className="bi bi-exclamation-triangle" aria-hidden="true" />{' '}
            {error ?? t('ficha.noEncontrada')}
          </div>
          <div className="ficha-acciones">
            <button type="button" className="boton boton-secundario boton-sm" onClick={cargar}>
              {t('comun.reintentar')}
            </button>
            <Link to="/dashboard" className="boton boton-secundario boton-sm">
              {t('comun.volverDashboard')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pagina-ficha">
      <div className="ficha-acciones no-imprimir">
        <Link to="/dashboard" className="boton boton-secundario boton-sm">
          <i className="bi bi-arrow-left" aria-hidden="true" /> {t('ficha.volver')}
        </Link>
        <button type="button" className="boton boton-primario boton-sm" onClick={() => window.print()}>
          <i className="bi bi-printer" aria-hidden="true" /> {t('ficha.imprimir')}
        </button>
        <button type="button" className="boton boton-secundario boton-sm" onClick={descargarPdf}>
          <i className="bi bi-file-earmark-pdf" aria-hidden="true" /> {t('ficha.descargarPdf')}
        </button>
        <button type="button" className="boton boton-secundario boton-sm" onClick={compartir}>
          <i className="bi bi-share" aria-hidden="true" /> {t('ficha.compartir')}
        </button>
        <button type="button" className="boton boton-secundario boton-sm" onClick={enviarPorCorreo}>
          <i className="bi bi-envelope" aria-hidden="true" /> {t('ficha.enviarCorreo')}
        </button>
        {puedeEvaluar && !esJefatura && (
          <Link
            to={`/agenda?candidato=${candidato.id}`}
            className="boton boton-secundario boton-sm"
          >
            <i className="bi bi-calendar-plus" aria-hidden="true" /> {t('ficha.agendar')}
          </Link>
        )}
        {esJefatura && <span className="chip-rol">{t('nav.soloLectura')}</span>}
      </div>

      <article className="ficha-hoja">
        <header className="ficha-cabecera">
          <div>
            <span className="ficha-eyebrow">{t('ficha.eyebrow', { folio: candidato.folio })}</span>
            <h1>{candidato.nombre}</h1>
            <p>
              {candidato.cargo} · {candidato.familiaCargo}
            </p>
          </div>
          <EstadoBadge estado={candidato.estado} />
        </header>

        {/* Bloque superior compacto: datos clave + acciones rápidas */}
        <section className="ficha-seccion ficha-datos-compactos" aria-label={t('ficha.datosAria')}>
          <div className="ficha-grid ficha-grid-compacto">
            <Campo etiqueta={t('ficha.rut')}>{candidato.rut}</Campo>
            <Campo etiqueta={t('ficha.correo')}>{candidato.correo}</Campo>
            <Campo etiqueta={t('ficha.telefono')}>{candidato.telefono}</Campo>
            <Campo etiqueta={t('ficha.formacion')}>{candidato.formacion}</Campo>
            <Campo etiqueta={t('ficha.disponibilidad')}>{candidato.disponibilidad}</Campo>
            <Campo etiqueta={t('ficha.anios')}>{candidato.aniosExperiencia}</Campo>
            <Campo etiqueta={t('ficha.fechaPostulacion')}>
              {fechaLocalizada(candidato.fechaPostulacion, idioma)}
            </Campo>
            <Campo etiqueta={t('ficha.estadoActual')}>{traducirEstado(candidato.estado)}</Campo>
            <Campo etiqueta={t('ficha.consentimiento')}>
              {candidato.consentimiento ? t('ficha.aceptado') : t('ficha.noRegistrado')}
            </Campo>
          </div>
          {candidato.motivacion && (
            <div className="ficha-texto">
              <small>{t('ficha.motivacion')}</small>
              <p>{candidato.motivacion}</p>
            </div>
          )}
          {candidato.observaciones && (
            <div className="ficha-texto">
              <small>{t('ficha.observaciones')}</small>
              <p>{candidato.observaciones}</p>
            </div>
          )}
        </section>

        {/* Zona de trabajo en 2 columnas */}
        <div className="ficha-trabajo-grid">
          <div className="ficha-trabajo-col ficha-trabajo-col-izq">
            <PanelAnalisisIA candidato={candidato} puedeEvaluar={puedeEvaluar} />
          </div>
          <div className="ficha-trabajo-col ficha-trabajo-col-der">
            <DocumentosCandidato
              candidato={candidato}
              puedeEvaluar={puedeEvaluar}
              onActualizado={cargar}
              onAbrirArchivo={abrirArchivo}
            />

            <section className="ficha-seccion" aria-label={t('ficha.evaluacionAria')}>
              <h2>{t('ficha.evaluacion')}</h2>
              <div className="ficha-grid">
                <Campo etiqueta={t('ficha.puntaje')}>
                  {Number.isFinite(candidato.puntaje) ? formatearPorcentaje(candidato.puntaje) : t('comun.sinEvaluar')}
                </Campo>
                <Campo etiqueta={t('ficha.idoneidad')}>{traducirIdoneidad(candidato.idoneidad)}</Campo>
                <Campo etiqueta={t('ficha.evaluadoPor')}>{traducirRol(candidato.evaluadoPor) ?? candidato.evaluadoPor}</Campo>
                <Campo etiqueta={t('ficha.fechaEvaluacion')}>
                  {fechaLocalizada(candidato.fechaEvaluacion, idioma)}
                </Campo>
              </div>
            </section>

            <section className="ficha-seccion" aria-label={t('ficha.historialAria')}>
              <h2>{t('ficha.historial')}</h2>
              {historial.length === 0 ? (
                <p className="ficha-vacio">{t('ficha.historialVacio')}</p>
              ) : (
                <ol className="linea-tiempo">
                  {historial.map((evento) => (
                    <li key={evento.id} className="linea-tiempo-item">
                      <span className="linea-tiempo-punto" aria-hidden="true" />
                      <div className="linea-tiempo-contenido">
                        <strong>
                          {evento.etapaAnterior
                            ? `${traducirEstado(evento.etapaAnterior)} → ${traducirEstado(evento.etapaNueva)}`
                            : t('ficha.registro', { etapa: traducirEstado(evento.etapaNueva) })}
                        </strong>
                        <small>
                          {fechaLocalizada(evento.creadoEn, idioma)}
                          {evento.responsable ? ` · ${evento.responsable}` : ''}
                        </small>
                        {evento.motivo && <p>{evento.motivo}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </div>

        <footer className="ficha-pie">
          {t('ficha.pie', { fecha: new Date().toLocaleDateString(idioma === 'en' ? 'en-US' : 'es-CL') })}
        </footer>
      </article>
    </div>
  );
}
