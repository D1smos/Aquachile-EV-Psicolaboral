import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useIdioma } from '../../context/IdiomaContext.jsx';

const COLUMNAS = ['Pendiente', 'En proceso', 'Finalizada'];
const COLUMNA_UI = {
  Pendiente: { clave: 'pendiente', icono: 'bi-clock-history', tono: 'pendiente' },
  'En proceso': { clave: 'enProceso', icono: 'bi-arrow-repeat', tono: 'proceso' },
  Finalizada: { clave: 'finalizada', icono: 'bi-check2-circle', tono: 'finalizada' },
};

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
  const [arrastrandoId, setArrastrandoId] = useState(null);
  const [columnaSobre, setColumnaSobre] = useState(null);
  const [recienMovidaId, setRecienMovidaId] = useState(null);
  const aterrizajeRef = useRef(null);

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

  useEffect(() => () => {
    if (aterrizajeRef.current) clearTimeout(aterrizajeRef.current);
  }, []);

  const evaluadores = useMemo(() => {
    const lista = datos.tarjetas.map((tarjeta) => tarjeta.evaluador || tarjeta.evaluadorEmail).filter(Boolean);
    if (filtrosAplicados.evaluadorId) lista.push(filtrosAplicados.evaluadorId);
    return [...new Set(lista)];
  }, [datos.tarjetas, filtrosAplicados.evaluadorId]);

  const columnas = useMemo(() => normalizarRespuesta({ tarjetas: datos.tarjetas }).columnas, [datos.tarjetas]);

  const aplicar = useCallback((evento) => {
    evento.preventDefault();
    setFiltrosAplicados({ ...filtros });
  }, [filtros]);

  const limpiar = useCallback(() => {
    setFiltros({ q: '', evaluadorId: '' });
    setFiltrosAplicados({ q: '', evaluadorId: '' });
  }, []);

  const marcarAterrizaje = useCallback((id) => {
    setRecienMovidaId(id);
    if (aterrizajeRef.current) clearTimeout(aterrizajeRef.current);
    aterrizajeRef.current = setTimeout(() => setRecienMovidaId((actual) => (actual === id ? null : actual)), 700);
  }, []);

  const mover = useCallback(async (tarjeta, estadoDestino) => {
    if (soloLectura || !tarjeta?.id || !estadoDestino || estadoDestino === tarjeta.estado) return;
    if (moviendoId === tarjeta.id) return;

    const estadoAnterior = tarjeta.estado;
    const snapshot = datos.tarjetas;
    const payload = { estado: estadoDestino };
    const evaluadorId = tarjeta.evaluadorEmail || (String(tarjeta.evaluador || '').includes('@') ? tarjeta.evaluador : '');
    if (evaluadorId) payload.evaluadorId = evaluadorId;
    const motivo = String(motivos[tarjeta.id] ?? '').trim();
    if (motivo) payload.motivo = motivo;

    setAviso(null);
    setMoviendoId(tarjeta.id);
    setDestinos((previo) => ({ ...previo, [tarjeta.id]: '' }));
    setDatos((previo) => normalizarRespuesta({
      tarjetas: previo.tarjetas.map((item) => (item.id === tarjeta.id ? { ...item, ...payload, estado: estadoDestino } : item)),
    }));
    marcarAterrizaje(tarjeta.id);

    try {
      const respuesta = await api.moverTarjetaKanban(tarjeta.id, payload);
      const tarjetaActualizada = respuesta?.tarjeta ? { ...tarjeta, ...payload, ...respuesta.tarjeta } : { ...tarjeta, ...payload, estado: estadoDestino };
      setDatos((previo) => normalizarRespuesta({
        tarjetas: previo.tarjetas.map((item) => (item.id === tarjeta.id ? { ...item, ...tarjetaActualizada } : item)),
      }));
      setMotivos((previo) => ({ ...previo, [tarjeta.id]: '' }));
      setAviso({ tipo: 'success', texto: respuesta?.mensaje || t('kanban.movida') });
    } catch (capturado) {
      setDatos(normalizarRespuesta({
        tarjetas: snapshot.map((item) => (item.id === tarjeta.id ? { ...item, estado: estadoAnterior } : item)),
      }));
      setAviso({ tipo: 'danger', texto: capturado?.message || t('kanban.errorMover') });
    } finally {
      setMoviendoId((actual) => (actual === tarjeta.id ? null : actual));
    }
  }, [datos.tarjetas, marcarAterrizaje, motivos, moviendoId, soloLectura, t]);

  const onDragStart = useCallback((evento, tarjeta) => {
    if (soloLectura) return;
    evento.dataTransfer.setData('text/plain', String(tarjeta.id));
    evento.dataTransfer.effectAllowed = 'move';
    setArrastrandoId(tarjeta.id);
  }, [soloLectura]);

  const onDragEnd = useCallback(() => {
    setArrastrandoId(null);
    setColumnaSobre(null);
  }, []);

  const onDragOver = useCallback((evento, columna) => {
    if (soloLectura || !arrastrandoId) return;
    evento.preventDefault();
    evento.dataTransfer.dropEffect = 'move';
    setColumnaSobre((actual) => (actual === columna ? actual : columna));
  }, [arrastrandoId, soloLectura]);

  const onDragLeave = useCallback((evento, columna) => {
    const siguiente = evento.relatedTarget;
    if (siguiente && evento.currentTarget.contains(siguiente)) return;
    setColumnaSobre((actual) => (actual === columna ? null : actual));
  }, []);

  const onDrop = useCallback(async (evento, estadoDestino) => {
    evento.preventDefault();
    if (soloLectura) return;
    const id = evento.dataTransfer?.getData('text/plain');
    setColumnaSobre(null);
    setArrastrandoId(null);
    if (!id) return;
    const tarjeta = datos.tarjetas.find((item) => String(item.id) === String(id));
    if (!tarjeta || tarjeta.estado === estadoDestino) return;
    await mover(tarjeta, estadoDestino);
  }, [datos.tarjetas, mover, soloLectura]);

  const totalTarjetas = datos.tarjetas.length;

  return (
    <div className="pagina-dashboard">
      <header className="cabecera-dashboard kanban-cabecera">
        <div>
          <p className="panel-eyebrow">{t('kanban.eyebrow')}</p>
          <h1>{t('kanban.titulo')}</h1>
          <p>{t('kanban.bajada')}</p>
        </div>
        <div className="cabecera-dashboard-acciones kanban-cabecera-acciones">
          {soloLectura && (
            <span className="chip-rol kanban-chip-lectura">
              <i className="bi bi-eye-fill" aria-hidden="true" />{t('jefatura.soloLectura')}
            </span>
          )}
          <span className="kanban-total-pill">
            <i className="bi bi-kanban" aria-hidden="true" />
            {totalTarjetas}
          </span>
        </div>
      </header>

      <section className="panel-filtros kanban-filtros" aria-labelledby="titulo-filtros-kanban">
        <div className="panel-filtros-cabecera">
          <div>
            <p className="panel-eyebrow">{t('jefatura.filtrosEyebrow')}</p>
            <h2 id="titulo-filtros-kanban" className="kanban-seccion-titulo">{t('kanban.filtrosTitulo')}</h2>
          </div>
        </div>
        <form className="row g-3 align-items-end" onSubmit={aplicar}>
          <div className="col-12 col-md-5">
            <label className="etiqueta-campo" htmlFor="kanban-q">{t('kanban.buscar')}</label>
            <input id="kanban-q" name="q" className="control-campo" value={filtros.q} onChange={(e) => setFiltros((p) => ({ ...p, q: e.target.value }))} placeholder={t('kanban.buscarPlaceholder')} />
          </div>
          <div className="col-12 col-md-4">
            <label className="etiqueta-campo" htmlFor="kanban-evaluador">{t('jefatura.filtroEvaluador')}</label>
            <select id="kanban-evaluador" name="evaluadorId" className="control-campo" value={filtros.evaluadorId} onChange={(e) => setFiltros((p) => ({ ...p, evaluadorId: e.target.value }))}>
              <option value="">{t('jefatura.todosEvaluadores')}</option>
              {evaluadores.map((correo) => <option key={`evaluador-${correo}`} value={correo}>{correo}</option>)}
            </select>
          </div>
          <div className="col-12 col-md-3 d-flex gap-2 kanban-filtros-acciones">
            <button type="submit" className="boton boton-primario boton-sm flex-fill">{t('jefatura.aplicar')}</button>
            <button type="button" className="boton boton-secundario boton-sm flex-fill" onClick={limpiar}>{t('jefatura.limpiar')}</button>
          </div>
        </form>
      </section>

      {aviso && <div className={`alerta ${aviso.tipo === 'success' ? 'alerta-exito' : 'alerta-error'}`} role="status">{aviso.texto}</div>}
      {cargando && <Esqueleto texto={t('kanban.cargando')} />}
      {!cargando && error && (
        <div className="alerta alerta-error" role="alert">
          <div><i className="bi bi-exclamation-triangle" aria-hidden="true" /> {error}</div>
          <button type="button" className="boton boton-secundario boton-sm" onClick={() => cargar(filtrosAplicados)}>{t('comun.reintentar')}</button>
        </div>
      )}

      {!cargando && !error && (
        <>
          <div className="kanban-resumen" aria-label="Resumen tablero">
            {COLUMNAS.map((columna) => {
              const ui = COLUMNA_UI[columna];
              return (
                <div key={`resumen-${columna}`} className={`kanban-resumen-item kanban-resumen-item-${ui.tono}`}>
                  <span className="kanban-resumen-punto" aria-hidden="true" />
                  <span>{t(`kanban.${ui.clave}`)}</span>
                  <strong>{(columnas[columna] ?? []).length}</strong>
                </div>
              );
            })}
          </div>

          <div className="kanban-tablero" aria-label={t('kanban.tablero')}>
            {COLUMNAS.map((columna) => {
              const tarjetas = columnas[columna] ?? [];
              const ui = COLUMNA_UI[columna];
              const esDestinoActivo = !soloLectura && Boolean(arrastrandoId) && columnaSobre === columna;
              const origenArrastre = arrastrandoId ? datos.tarjetas.find((item) => item.id === arrastrandoId)?.estado : null;
              const muestraDrop = esDestinoActivo && origenArrastre !== columna;
              return (
                <section
                  key={`columna-${columna}`}
                  className={`kanban-columna kanban-columna-${ui.tono}${muestraDrop ? ' kanban-columna-drop-activa' : ''}${esDestinoActivo && !muestraDrop ? ' kanban-columna-origen' : ''}`}
                  aria-labelledby={`kanban-col-${columna}`}
                  onDragOver={(e) => onDragOver(e, columna)}
                  onDragEnter={(e) => onDragOver(e, columna)}
                  onDragLeave={(e) => onDragLeave(e, columna)}
                  onDrop={(e) => onDrop(e, columna)}
                  data-testid={`columna-${columna}`}
                >
                  <div className="kanban-columna-acento" aria-hidden="true" />
                  <div className="kanban-columna-cabecera">
                    <div className="kanban-columna-titulo-wrap">
                      <span className="kanban-columna-icono" aria-hidden="true"><i className={`bi ${ui.icono}`} /></span>
                      <div>
                        <p className="panel-eyebrow">{t('kanban.columna')}</p>
                        <h2 id={`kanban-col-${columna}`} className="kanban-columna-titulo">{t(`kanban.${ui.clave}`)}</h2>
                      </div>
                    </div>
                    <span className="kanban-contador-pill">{tarjetas.length}</span>
                  </div>

                  <div className="kanban-columna-cuerpo">
                    {muestraDrop && (
                      <div className="kanban-dropzone" aria-hidden="true">
                        <i className="bi bi-box-arrow-in-down" />
                        <span>{t('kanban.soltarParaMover')} {t(`kanban.${ui.clave}`).toLowerCase()}</span>
                      </div>
                    )}
                    {tarjetas.length === 0 ? (
                      <div className={`kanban-vacio${muestraDrop ? ' kanban-vacio-oculto' : ''}`}>
                        <i className="bi bi-inbox" aria-hidden="true" />
                        <p>{t('kanban.sinTarjetas')}</p>
                      </div>
                    ) : (
                      <div className="kanban-lista">
                        {tarjetas.map((tarjeta, indice) => {
                          const indiceCol = COLUMNAS.indexOf(tarjeta.estado);
                          const anterior = indiceCol > 0 ? COLUMNAS[indiceCol - 1] : null;
                          const siguiente = indiceCol >= 0 && indiceCol < COLUMNAS.length - 1 ? COLUMNAS[indiceCol + 1] : null;
                          const sincronizando = moviendoId === tarjeta.id;
                          const arrastrando = arrastrandoId === tarjeta.id;
                          const recienMovida = recienMovidaId === tarjeta.id;
                          return (
                            <article
                              key={tarjeta.id || `${columna}-${indice}`}
                              className={`kanban-tarjeta${!soloLectura ? ' kanban-tarjeta-draggable' : ''}${arrastrando ? ' is-dragging' : ''}${sincronizando ? ' is-syncing' : ''}${recienMovida ? ' is-just-moved' : ''}`}
                              draggable={!soloLectura && !sincronizando}
                              onDragStart={(e) => onDragStart(e, tarjeta)}
                              onDragEnd={onDragEnd}
                              data-testid={`tarjeta-${tarjeta.id}`}
                              aria-busy={sincronizando || undefined}
                            >
                              <div className="kanban-tarjeta-top">
                                <div className="kanban-tarjeta-identidad">
                                  {!soloLectura && <span className="kanban-grip" aria-hidden="true"><i className="bi bi-grip-vertical" /></span>}
                                  <div className="kanban-tarjeta-identidad-texto">
                                    <h3 className="kanban-tarjeta-nombre">{tarjeta.candidato}</h3>
                                    <p className="kanban-tarjeta-cargo">{tarjeta.oferta || tarjeta.cargo || '—'}</p>
                                  </div>
                                </div>
                                <div className="kanban-tarjeta-top-meta">
                                  {sincronizando && <span className="kanban-sync-pill"><span className="spinner-border spinner-border-sm" aria-hidden="true" />{t('kanban.sincronizando')}</span>}
                                  <span className={`kanban-estado-pill kanban-estado-pill-${ui.tono}`}>{tarjeta.estadoProceso || tarjeta.estado}</span>
                                </div>
                              </div>

                              <div className="kanban-tarjeta-meta">
                                <p className="kanban-meta-item"><span className="kanban-meta-label">{t('kanban.folio')}</span><span className="kanban-meta-valor">{tarjeta.folio || '—'}</span></p>
                                <p className="kanban-meta-item"><span className="kanban-meta-label">{t('kanban.responsable')}</span><span className="kanban-meta-valor">{tarjeta.evaluador || tarjeta.evaluadorEmail || t('kanban.sinAsignar')}</span></p>
                                <p className="kanban-meta-item kanban-meta-item-full"><span className="kanban-meta-label">{t('kanban.actualizado')}</span><span className="kanban-meta-valor">{formatearFecha(tarjeta.actualizadoEn)}</span></p>
                              </div>

                              <div className="kanban-tarjeta-acciones">
                                <Link className="boton boton-secundario boton-sm" to={`/candidatos/${encodeURIComponent(tarjeta.id)}/ficha`}>
                                  <i className="bi bi-person-vcard" aria-hidden="true" /> {t('kanban.verFicha')}
                                </Link>
                              </div>

                              {!soloLectura && (
                                <div className="kanban-mover">
                                  {(anterior || siguiente) && (
                                    <div className="kanban-acciones-rapidas" aria-label={`${t('kanban.moverA')}: ${tarjeta.candidato || ''}`.trim()}>
                                      {anterior && (
                                        <button
                                          type="button"
                                          className="boton boton-secundario boton-sm kanban-accion-rapida"
                                          disabled={sincronizando}
                                          aria-label={`${t('kanban.retrocederA')} ${t(`kanban.${COLUMNA_UI[anterior].clave}`)}`}
                                          onClick={() => mover(tarjeta, anterior)}
                                        >
                                          <i className="bi bi-arrow-left-short" aria-hidden="true" /> {t(`kanban.${COLUMNA_UI[anterior].clave}`)}
                                        </button>
                                      )}
                                      {siguiente && (
                                        <button
                                          type="button"
                                          className="boton boton-primario boton-sm kanban-accion-rapida"
                                          disabled={sincronizando}
                                          aria-label={`${t('kanban.avanzarA')} ${t(`kanban.${COLUMNA_UI[siguiente].clave}`)}`}
                                          onClick={() => mover(tarjeta, siguiente)}
                                        >
                                          {t(`kanban.${COLUMNA_UI[siguiente].clave}`)} <i className="bi bi-arrow-right-short" aria-hidden="true" />
                                        </button>
                                      )}
                                    </div>
                                  )}

                                  <label className="etiqueta-campo kanban-label-sm" htmlFor={`destino-${tarjeta.id}`}>{t('kanban.moverA')}</label>
                                  <div className="kanban-mover-fila">
                                    <select
                                      id={`destino-${tarjeta.id}`}
                                      className="control-campo kanban-control-sm"
                                      value={destinos[tarjeta.id] ?? ''}
                                      onChange={(e) => setDestinos((p) => ({ ...p, [tarjeta.id]: e.target.value }))}
                                    >
                                      <option value="">{t('kanban.seleccionaEstado')}</option>
                                      {COLUMNAS.filter((c) => c !== tarjeta.estado).map((c) => (
                                        <option key={`${tarjeta.id || indice}-${c}`} value={c}>{t(`kanban.${COLUMNA_UI[c].clave}`)}</option>
                                      ))}
                                    </select>
                                    <button
                                      type="button"
                                      className="boton boton-primario boton-sm"
                                      disabled={!destinos[tarjeta.id] || sincronizando}
                                      onClick={() => mover(tarjeta, destinos[tarjeta.id])}
                                    >
                                      {sincronizando ? t('kanban.moviendo') : t('kanban.mover')}
                                    </button>
                                  </div>
                                  <label className="etiqueta-campo kanban-label-sm" htmlFor={`motivo-${tarjeta.id}`}>{t('kanban.motivo')}</label>
                                  <input
                                    id={`motivo-${tarjeta.id}`}
                                    className="control-campo kanban-control-sm"
                                    value={motivos[tarjeta.id] ?? ''}
                                    onChange={(e) => setMotivos((p) => ({ ...p, [tarjeta.id]: e.target.value }))}
                                    placeholder={t('kanban.motivoPlaceholder')}
                                    maxLength={300}
                                  />
                                </div>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
