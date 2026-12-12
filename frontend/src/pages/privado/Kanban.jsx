import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useIdioma } from '../../context/IdiomaContext.jsx';

const COLUMNAS = ['Pendiente', 'En proceso', 'Finalizada'];

function formatearFecha(valor) {
  if (!valor) return '—';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return String(valor);
  return fecha.toLocaleString('es-CL');
}

function normalizarRespuesta(datos) {
  const tarjetas = Array.isArray(datos?.tarjetas) ? datos.tarjetas : [];
  const columnas = { Pendiente: [], 'En proceso': [], Finalizada: [] };
  if (datos?.columnas && typeof datos.columnas === 'object') {
    for (const nombre of COLUMNAS) {
      columnas[nombre] = Array.isArray(datos.columnas[nombre]) ? datos.columnas[nombre] : [];
    }
  } else {
    for (const tarjeta of tarjetas) {
      const estado = COLUMNAS.includes(tarjeta?.estado) ? tarjeta.estado : 'Pendiente';
      columnas[estado].push(tarjeta);
    }
  }
  return { tarjetas, columnas };
}

function Esqueleto({ texto }) {
  return (
    <div className="cargando-panel" role="status" aria-live="polite">
      <span className="spinner-border text-primary" aria-hidden="true" />
      <p>{texto}</p>
    </div>
  );
}

export default function Kanban() {
  const { usuario } = useAuth();
  const { t } = useIdioma();
  const soloLectura = usuario?.rol === 'jefatura';
  const [datos, setDatos] = useState({ tarjetas: [], columnas: { Pendiente: [], 'En proceso': [], Finalizada: [] } });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [moviendoId, setMoviendoId] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [filtros, setFiltros] = useState({ q: '', evaluadorId: '' });
  const [filtrosAplicados, setFiltrosAplicados] = useState({ q: '', evaluadorId: '' });
  const [destinos, setDestinos] = useState({});
  const [motivos, setMotivos] = useState({});

  const cargar = useCallback(async (actuales) => {
    setCargando(true);
    setError(null);
    try {
      const respuesta = await api.obtenerKanban(actuales);
      setDatos(normalizarRespuesta(respuesta));
    } catch (capturado) {
      setError(capturado.message || 'No se pudo cargar el tablero.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar(filtrosAplicados);
  }, [cargar, filtrosAplicados]);

  const evaluadores = useMemo(() => {
    const lista = datos.tarjetas.map((tarjeta) => tarjeta.evaluador || tarjeta.evaluadorEmail).filter(Boolean);
    if (filtrosAplicados.evaluadorId) lista.push(filtrosAplicados.evaluadorId);
    return [...new Set(lista)];
  }, [datos.tarjetas, filtrosAplicados.evaluadorId]);

  const aplicar = (evento) => {
    evento.preventDefault();
    setFiltrosAplicados({ ...filtros });
  };

  const limpiar = () => {
    setFiltros({ q: '', evaluadorId: '' });
    setFiltrosAplicados({ q: '', evaluadorId: '' });
  };

  const mover = async (tarjeta, estadoDestino) => {
    if (soloLectura || !tarjeta?.id || !estadoDestino || estadoDestino === tarjeta.estado) return;
    setMoviendoId(tarjeta.id);
    setAviso(null);
    try {
      const payload = { estado: estadoDestino };
      if (tarjeta.evaluador || tarjeta.evaluadorEmail) payload.evaluadorId = tarjeta.evaluadorEmail || tarjeta.evaluador;
      const motivo = String(motivos[tarjeta.id] ?? '').trim();
      if (motivo) payload.motivo = motivo;
      const respuesta = await api.moverTarjetaKanban(tarjeta.id, payload);
      const tarjetaActualizada = respuesta?.tarjeta ? { ...tarjeta, ...respuesta.tarjeta } : { ...tarjeta, estado: estadoDestino };
      setDatos((previo) => {
        const sinActual = previo.tarjetas.map((item) => (item.id === tarjeta.id ? tarjetaActualizada : item));
        return normalizarRespuesta({ tarjetas: sinActual });
      });
      setMotivos((previo) => ({ ...previo, [tarjeta.id]: '' }));
      setAviso({ tipo: 'success', texto: respuesta?.mensaje || t('kanban.movida') });
    } catch (capturado) {
      setAviso({ tipo: 'danger', texto: capturado.message || t('kanban.errorMover') });
    } finally {
      setMoviendoId(null);
    }
  };

  const onDragStart = (evento, tarjeta) => {
    if (soloLectura) return;
    evento.dataTransfer.setData('text/plain', tarjeta.id);
    evento.dataTransfer.effectAllowed = 'move';
  };

  const onDrop = async (evento, estadoDestino) => {
    evento.preventDefault();
    if (soloLectura) return;
    const id = evento.dataTransfer.getData('text/plain');
    const tarjeta = datos.tarjetas.find((item) => item.id === id);
    if (tarjeta) await mover(tarjeta, estadoDestino);
  };

  return (
    <div className="pagina-dashboard">
      <header className="panel-cabecera">
        <div>
          <p className="panel-eyebrow">{t('kanban.eyebrow')}</p>
          <h1 className="panel-titulo">{t('kanban.titulo')}</h1>
          <p className="panel-subtitulo">{t('kanban.bajada')}</p>
        </div>
        <div className="panel-cabecera-acciones">
          {soloLectura && (
            <span className="badge text-bg-warning">
              <i className="bi bi-eye-fill me-1" aria-hidden="true" />{t('jefatura.soloLectura')}
            </span>
          )}
        </div>
      </header>

      <section className="panel-bloque" aria-labelledby="titulo-filtros-kanban">
        <div className="panel-bloque-cabecera">
          <div>
            <p className="panel-eyebrow">{t('jefatura.filtrosEyebrow')}</p>
            <h2 id="titulo-filtros-kanban" className="panel-bloque-titulo">{t('kanban.filtrosTitulo')}</h2>
          </div>
        </div>
        <form className="row g-3 align-items-end" onSubmit={aplicar}>
          <div className="col-12 col-md-5">
            <label className="form-label" htmlFor="kanban-q">{t('kanban.buscar')}</label>
            <input id="kanban-q" name="q" className="form-control" value={filtros.q} onChange={(e) => setFiltros((p) => ({ ...p, q: e.target.value }))} placeholder={t('kanban.buscarPlaceholder')} />
          </div>
          <div className="col-12 col-md-4">
            <label className="form-label" htmlFor="kanban-evaluador">{t('jefatura.filtroEvaluador')}</label>
            <select id="kanban-evaluador" name="evaluadorId" className="form-select" value={filtros.evaluadorId} onChange={(e) => setFiltros((p) => ({ ...p, evaluadorId: e.target.value }))}>
              <option value="">{t('jefatura.todosEvaluadores')}</option>
              {evaluadores.map((correo) => <option key={correo} value={correo}>{correo}</option>)}
            </select>
          </div>
          <div className="col-12 col-md-3 d-flex gap-2">
            <button type="submit" className="btn btn-primary flex-fill">{t('jefatura.aplicar')}</button>
            <button type="button" className="btn btn-outline-secondary flex-fill" onClick={limpiar}>{t('jefatura.limpiar')}</button>
          </div>
        </form>
      </section>

      {aviso && <div className={`alert alert-${aviso.tipo}`} role="status">{aviso.texto}</div>}
      {cargando && <Esqueleto texto={t('kanban.cargando')} />}
      {!cargando && error && (
        <div className="alerta alerta-error" role="alert">
          <div><i className="bi bi-exclamation-triangle" aria-hidden="true" /> {error}</div>
          <button type="button" className="boton boton-secundario boton-sm" onClick={() => cargar(filtrosAplicados)}>{t('comun.reintentar')}</button>
        </div>
      )}

      {!cargando && !error && (
        <div className="row g-3" aria-label={t('kanban.tablero')}>
          {COLUMNAS.map((columna) => {
            const tarjetas = datos.columnas[columna] ?? [];
            return (
              <div className="col-12 col-lg-4" key={columna}>
                <section
                  className="panel-bloque h-100"
                  aria-labelledby={`kanban-col-${columna}`}
                  onDragOver={(e) => { if (!soloLectura) e.preventDefault(); }}
                  onDrop={(e) => onDrop(e, columna)}
                  data-testid={`columna-${columna}`}
                >
                  <div className="panel-bloque-cabecera">
                    <div>
                      <p className="panel-eyebrow">{t('kanban.columna')}</p>
                      <h2 id={`kanban-col-${columna}`} className="panel-bloque-titulo">{t(`kanban.${columna === 'En proceso' ? 'enProceso' : columna.toLowerCase()}`)}</h2>
                    </div>
                    <span className="badge text-bg-light">{tarjetas.length}</span>
                  </div>

                  {tarjetas.length === 0 ? (
                    <p className="text-muted mb-0">{t('kanban.sinTarjetas')}</p>
                  ) : (
                    <div className="d-flex flex-column gap-3">
                      {tarjetas.map((tarjeta) => (
                        <article
                          key={tarjeta.id}
                          className="card border-0 shadow-sm"
                          draggable={!soloLectura}
                          onDragStart={(e) => onDragStart(e, tarjeta)}
                          data-testid={`tarjeta-${tarjeta.id}`}
                        >
                          <div className="card-body d-flex flex-column gap-2">
                            <div className="d-flex justify-content-between gap-2">
                              <div>
                                <h3 className="h6 mb-1">{tarjeta.candidato}</h3>
                                <p className="mb-0 text-muted small">{tarjeta.oferta || tarjeta.cargo || '—'}</p>
                              </div>
                              <span className="badge text-bg-secondary align-self-start">{tarjeta.estadoProceso || tarjeta.estado}</span>
                            </div>
                            <p className="mb-0 small"><strong>{t('kanban.folio')}:</strong> {tarjeta.folio || '—'}</p>
                            <p className="mb-0 small"><strong>{t('kanban.responsable')}:</strong> {tarjeta.evaluador || tarjeta.evaluadorEmail || t('kanban.sinAsignar')}</p>
                            <p className="mb-0 small text-muted"><strong>{t('kanban.actualizado')}:</strong> {formatearFecha(tarjeta.actualizadoEn)}</p>
                            <div className="d-flex gap-2 flex-wrap">
                              <Link className="btn btn-sm btn-outline-primary" to={`/candidatos/${encodeURIComponent(tarjeta.id)}/ficha`}>
                                {t('kanban.verFicha')}
                              </Link>
                            </div>

                            {!soloLectura && (
                              <div className="border-top pt-2 mt-1 d-grid gap-2">
                                <label className="form-label small mb-0" htmlFor={`destino-${tarjeta.id}`}>{t('kanban.moverA')}</label>
                                <div className="d-flex gap-2">
                                  <select
                                    id={`destino-${tarjeta.id}`}
                                    className="form-select form-select-sm"
                                    value={destinos[tarjeta.id] ?? ''}
                                    onChange={(e) => setDestinos((p) => ({ ...p, [tarjeta.id]: e.target.value }))}
                                  >
                                    <option value="">{t('kanban.seleccionaEstado')}</option>
                                    {COLUMNAS.filter((c) => c !== tarjeta.estado).map((c) => (
                                      <option key={c} value={c}>{t(`kanban.${c === 'En proceso' ? 'enProceso' : c.toLowerCase()}`)}</option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-primary"
                                    disabled={!destinos[tarjeta.id] || moviendoId === tarjeta.id}
                                    onClick={() => mover(tarjeta, destinos[tarjeta.id])}
                                  >
                                    {moviendoId === tarjeta.id ? t('kanban.moviendo') : t('kanban.mover')}
                                  </button>
                                </div>
                                <label className="form-label small mb-0" htmlFor={`motivo-${tarjeta.id}`}>{t('kanban.motivo')}</label>
                                <input
                                  id={`motivo-${tarjeta.id}`}
                                  className="form-control form-control-sm"
                                  value={motivos[tarjeta.id] ?? ''}
                                  onChange={(e) => setMotivos((p) => ({ ...p, [tarjeta.id]: e.target.value }))}
                                  placeholder={t('kanban.motivoPlaceholder')}
                                  maxLength={300}
                                />
                              </div>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
