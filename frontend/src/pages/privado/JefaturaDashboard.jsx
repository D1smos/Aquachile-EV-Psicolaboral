import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../services/api.js';
import { useIdioma } from '../../context/IdiomaContext.jsx';

const FILTROS_INICIALES = { evaluadorId: '', estado: '', desde: '', hasta: '' };

const ESTADOS_PROCESO = ['Pendiente', 'En Proceso', 'Aprobado', 'Rechazado'];

function Esqueleto({ texto }) {
  return (
    <div className="jefatura-estado-carga jefatura-esqueleto" role="status" aria-live="polite" aria-busy="true">
      <div className="jefatura-esqueleto-kpis" aria-hidden="true">
        {Array.from({ length: 6 }).map((_, i) => (
          <span key={i} className="jefatura-esqueleto-card" />
        ))}
      </div>
      <div className="jefatura-esqueleto-texto">
        <span className="spinner-border spinner-border-sm text-primary" aria-hidden="true" />
        <span>{texto}</span>
      </div>
    </div>
  );
}

function ErrorCarga({ mensaje, onReintentar, textoReintentar }) {
  return (
    <div className="alerta alerta-error jefatura-alerta" role="alert">
      <div className="jefatura-alerta-contenido">
        <i className="bi bi-exclamation-triangle" aria-hidden="true" /> <span>{mensaje}</span>
      </div>
      <button type="button" className="boton boton-secundario boton-sm" onClick={onReintentar}>
        {textoReintentar}
      </button>
    </div>
  );
}

function Kpi({ etiqueta, valor, icono, tono = 'primary', detalle }) {
  return (
    <article className={`jefatura-kpi jefatura-kpi-${tono}`}>
      <div className="jefatura-kpi-top">
        <span className="jefatura-kpi-icono" aria-hidden="true">
          <i className={`bi ${icono}`} />
        </span>
        <p className="jefatura-kpi-etiqueta">{etiqueta}</p>
      </div>
      <p className="jefatura-kpi-valor">{valor ?? 0}</p>
      <p className="jefatura-kpi-detalle">{detalle}</p>
    </article>
  );
}

function formatearFecha(valor) {
  if (!valor) return '—';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return String(valor);
  return fecha.toLocaleDateString('es-CL');
}

function inicialEvaluador(valor) {
  const texto = String(valor ?? '').trim();
  return texto ? texto.charAt(0).toUpperCase() : '·';
}

export default function JefaturaDashboard() {
  const { t } = useIdioma();
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [filtrosAplicados, setFiltrosAplicados] = useState(FILTROS_INICIALES);
  const [resumen, setResumen] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [vistaCarga, setVistaCarga] = useState('todas');

  const cargar = useCallback(async (actuales) => {
    setCargando(true);
    setError(null);
    try {
      const datos = await api.resumenJefatura(actuales);
      setResumen(datos);
    } catch (capturado) {
      setError(capturado.message || 'No se pudo cargar el resumen.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar(filtrosAplicados);
  }, [cargar, filtrosAplicados]);

  const evaluadores = useMemo(() => {
    const desdeCarga = (resumen?.cargaPorEvaluador ?? []).map((item) => item.evaluador).filter(Boolean);
    const seleccionado = filtrosAplicados.evaluadorId;
    const todos = seleccionado ? [seleccionado, ...desdeCarga] : desdeCarga;
    return [...new Set(todos)];
  }, [resumen, filtrosAplicados.evaluadorId]);

  const totales = resumen?.totales ?? {};
  const carga = resumen?.cargaPorEvaluador ?? [];
  const atrasados = resumen?.casosAtrasados ?? [];
  const maxCarga = Math.max(1, ...carga.map((item) => Number(item.total) || 0));

  const atrasosPorEvaluador = new Map();
  for (const caso of atrasados) {
    const clave = caso.evaluador || '';
    atrasosPorEvaluador.set(clave, (atrasosPorEvaluador.get(clave) ?? 0) + 1);
  }
  const cargaVisible = carga.filter((item) => {
    if (vistaCarga === 'pendientes') return Number(item.pendientes) > 0;
    if (vistaCarga === 'atrasos') return (atrasosPorEvaluador.get(item.evaluador) ?? 0) > 0;
    return true;
  });

  const distribucion = useMemo(() => {
    const total = Number(totales.postulaciones) || 0;
    const items = [
      { clave: 'pendientes', etiqueta: t('jefatura.kpiPendientes'), valor: Number(totales.solicitudesPendientes) || 0, tono: 'warning' },
      { clave: 'enCurso', etiqueta: t('jefatura.kpiEnCurso'), valor: Number(totales.procesosEnCurso) || 0, tono: 'info' },
      { clave: 'finalizadas', etiqueta: t('jefatura.kpiFinalizadas'), valor: Number(totales.evaluacionesFinalizadas) || 0, tono: 'success' },
      { clave: 'atrasados', etiqueta: t('jefatura.kpiAtrasados'), valor: Number(totales.casosAtrasados) || 0, tono: 'danger' },
    ];
    return items.map((item) => ({
      ...item,
      porcentaje: total > 0 ? Math.round((item.valor / total) * 100) : 0,
    }));
  }, [totales, t]);

  const aplicar = (evento) => {
    evento.preventDefault();
    setFiltrosAplicados({ ...filtros });
  };

  const limpiar = () => {
    setFiltros(FILTROS_INICIALES);
    setFiltrosAplicados(FILTROS_INICIALES);
  };

  const modificar = (evento) => {
    const { name, value } = evento.target;
    setFiltros((previo) => ({ ...previo, [name]: value }));
  };

  const hayFiltros = Boolean(
    filtrosAplicados.evaluadorId || filtrosAplicados.estado || filtrosAplicados.desde || filtrosAplicados.hasta,
  );

  return (
    <div className="pagina-dashboard jefatura-pagina">
      <header className="jefatura-header">
        <div className="jefatura-header-copy">
          <p className="panel-eyebrow">{t('jefatura.eyebrow')}</p>
          <h1 className="panel-titulo jefatura-titulo">{t('jefatura.titulo')}</h1>
          <p className="panel-subtitulo jefatura-subtitulo">{t('jefatura.bajada')}</p>
          <span className="jefatura-badge-lectura" aria-label={t('jefatura.soloLectura')}>
            <i className="bi bi-eye-fill" aria-hidden="true" />
            {t('jefatura.soloLectura')}
          </span>
        </div>
        <div className="jefatura-header-acciones">
          <button type="button" className="boton boton-secundario boton-sm" onClick={() => cargar(filtrosAplicados)}>
            <i className="bi bi-arrow-clockwise" aria-hidden="true" />
            {t('comun.reintentar')}
          </button>
        </div>
      </header>

      <section className={`panel-bloque jefatura-filtros-card${hayFiltros ? ' jefatura-filtros-activos' : ''}`} aria-labelledby="titulo-filtros-jefatura">
        <div className="panel-bloque-cabecera jefatura-seccion-cabecera">
          <div>
            <p className="panel-eyebrow">{t('jefatura.filtrosEyebrow')}</p>
            <h2 id="titulo-filtros-jefatura" className="panel-bloque-titulo">{t('jefatura.filtrosTitulo')}</h2>
          </div>
        </div>

        <form className="jefatura-filtros" onSubmit={aplicar}>
          <div className="jefatura-campo">
            <label className="etiqueta-campo jefatura-label" htmlFor="evaluadorId">{t('jefatura.filtroEvaluador')}</label>
            <select id="evaluadorId" name="evaluadorId" className="control-campo jefatura-control" value={filtros.evaluadorId} onChange={modificar}>
              <option value="">{t('jefatura.todosEvaluadores')}</option>
              {evaluadores.map((correo) => (
                <option key={correo} value={correo}>{correo}</option>
              ))}
            </select>
          </div>

          <div className="jefatura-campo">
            <label className="etiqueta-campo jefatura-label" htmlFor="estado">{t('jefatura.filtroEstado')}</label>
            <select id="estado" name="estado" className="control-campo jefatura-control" value={filtros.estado} onChange={modificar}>
              <option value="">{t('jefatura.todosEstados')}</option>
              {ESTADOS_PROCESO.map((estado) => (
                <option key={estado} value={estado}>{estado}</option>
              ))}
            </select>
          </div>

          <div className="jefatura-campo">
            <label className="etiqueta-campo jefatura-label" htmlFor="desde">{t('jefatura.desde')}</label>
            <input id="desde" name="desde" type="date" className="control-campo jefatura-control" value={filtros.desde} onChange={modificar} />
          </div>

          <div className="jefatura-campo">
            <label className="etiqueta-campo jefatura-label" htmlFor="hasta">{t('jefatura.hasta')}</label>
            <input id="hasta" name="hasta" type="date" className="control-campo jefatura-control" value={filtros.hasta} onChange={modificar} />
          </div>

          <div className="jefatura-campo jefatura-campo-acciones">
            <span className="etiqueta-campo jefatura-label jefatura-label-spacer" aria-hidden="true">&nbsp;</span>
            <div className="jefatura-filtros-botones">
              <button type="submit" className="boton boton-primario boton-sm">
                <i className="bi bi-funnel" aria-hidden="true" />{t('jefatura.aplicar')}
              </button>
              <button
                type="button"
                className={`boton boton-secundario boton-sm jefatura-limpiar${hayFiltros ? ' jefatura-limpiar-activo' : ''}`}
                onClick={limpiar}
              >
                {t('jefatura.limpiar')}
              </button>
            </div>
          </div>
        </form>
      </section>

      {cargando && <Esqueleto texto={t('jefatura.cargando')} />}

      {!cargando && error && (
        <ErrorCarga
          mensaje={error}
          onReintentar={() => cargar(filtrosAplicados)}
          textoReintentar={t('comun.reintentar')}
        />
      )}

      {!cargando && !error && (
        <>
          <section className="panel-bloque jefatura-kpis-bloque" aria-labelledby="titulo-kpis-jefatura">
            <div className="panel-bloque-cabecera jefatura-seccion-cabecera">
              <div>
                <p className="panel-eyebrow">{t('jefatura.kpisEyebrow')}</p>
                <h2 id="titulo-kpis-jefatura" className="panel-bloque-titulo">{t('jefatura.kpisTitulo')}</h2>
              </div>
              {resumen?.generadoEn && (
                <p className="jefatura-actualizado">{t('jefatura.actualizado')}: <strong>{formatearFecha(resumen.generadoEn)}</strong></p>
              )}
            </div>

            <div className="jefatura-kpis">
              <Kpi etiqueta={t('jefatura.kpiPostulaciones')} valor={totales.postulaciones} icono="bi-people-fill" tono="primary" detalle={t('jefatura.kpisEyebrow')} />
              <Kpi etiqueta={t('jefatura.kpiPendientes')} valor={totales.solicitudesPendientes} icono="bi-inbox-fill" tono="warning" detalle={t('jefatura.colPendientes')} />
              <Kpi etiqueta={t('jefatura.kpiEntrevistas')} valor={totales.entrevistasAgendadas} icono="bi-calendar2-check-fill" tono="info" detalle={t('jefatura.kpiEntrevistas')} />
              <Kpi etiqueta={t('jefatura.kpiEnCurso')} valor={totales.procesosEnCurso} icono="bi-hourglass-split" tono="secondary" detalle={t('jefatura.colEnProceso')} />
              <Kpi etiqueta={t('jefatura.kpiFinalizadas')} valor={totales.evaluacionesFinalizadas} icono="bi-check-circle-fill" tono="success" detalle={t('jefatura.colFinalizadas')} />
              <Kpi etiqueta={t('jefatura.kpiAtrasados')} valor={totales.casosAtrasados} icono="bi-exclamation-triangle-fill" tono="danger" detalle={t('jefatura.atrasosTitulo')} />
            </div>
          </section>

          <div className="jefatura-grid-analitico">
            <section className="panel-bloque jefatura-analitica-card" aria-labelledby="titulo-distribucion-jefatura">
              <div className="panel-bloque-cabecera jefatura-seccion-cabecera">
                <div>
                  <p className="panel-eyebrow">{t('jefatura.cargaEyebrow')}</p>
                  <h2 id="titulo-distribucion-jefatura" className="panel-bloque-titulo">{t('jefatura.kpisTitulo')}</h2>
                </div>
                <span className="jefatura-contador-pill">{totales.postulaciones ?? 0}</span>
              </div>

              <div className="jefatura-distribucion">
                {distribucion.map((item) => (
                  <div key={item.clave} className="jefatura-barra-fila">
                    <div className="jefatura-barra-meta">
                      <span className="jefatura-barra-etiqueta">{item.etiqueta}</span>
                      <span className="jefatura-barra-valor">
                        <strong>{item.valor}</strong>
                        <span className="jefatura-barra-pct">{item.porcentaje}%</span>
                      </span>
                    </div>
                    <div className="jefatura-barra-track" role="progressbar" aria-label={item.etiqueta} aria-valuenow={item.porcentaje} aria-valuemin="0" aria-valuemax="100">
                      <div className={`jefatura-barra-fill jefatura-barra-fill-${item.tono}`} style={{ width: `${item.porcentaje}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel-bloque jefatura-analitica-card" aria-labelledby="titulo-resumen-jefatura">
              <div className="panel-bloque-cabecera jefatura-seccion-cabecera">
                <div>
                  <p className="panel-eyebrow">{t('jefatura.atrasosEyebrow')}</p>
                  <h2 id="titulo-resumen-jefatura" className="panel-bloque-titulo">{t('jefatura.atrasosTitulo')}</h2>
                </div>
                <span className={`jefatura-contador-pill${(totales.casosAtrasados ?? 0) > 0 ? ' jefatura-contador-pill-alerta' : ''}`}>{totales.casosAtrasados ?? 0}</span>
              </div>

              <div className="jefatura-resumen-lista">
                <div className="jefatura-resumen-item">
                  <span className="jefatura-resumen-label">{t('jefatura.kpiPostulaciones')}</span>
                  <strong className="jefatura-resumen-valor">{totales.postulaciones ?? 0}</strong>
                </div>
                <div className="jefatura-resumen-item">
                  <span className="jefatura-resumen-label">{t('jefatura.kpiEntrevistas')}</span>
                  <strong className="jefatura-resumen-valor">{totales.entrevistasAgendadas ?? 0}</strong>
                </div>
                <div className="jefatura-resumen-item">
                  <span className="jefatura-resumen-label">{t('jefatura.kpiEnCurso')}</span>
                  <strong className="jefatura-resumen-valor">{totales.procesosEnCurso ?? 0}</strong>
                </div>
                <div className="jefatura-resumen-item">
                  <span className="jefatura-resumen-label">{t('jefatura.kpiFinalizadas')}</span>
                  <strong className="jefatura-resumen-valor">{totales.evaluacionesFinalizadas ?? 0}</strong>
                </div>
                <div className="jefatura-resumen-item jefatura-resumen-item-alerta">
                  <span className="jefatura-resumen-label">{t('jefatura.kpiAtrasados')}</span>
                  <strong className="jefatura-resumen-valor">{totales.casosAtrasados ?? 0}</strong>
                </div>
              </div>
              <p className="jefatura-resumen-nota">
                <i className="bi bi-shield-check" aria-hidden="true" />
                {t('jefatura.soloLectura')}
              </p>
            </section>
          </div>

          <section className="panel-bloque jefatura-tabla-card" aria-labelledby="titulo-carga-jefatura">
            <div className="panel-bloque-cabecera jefatura-seccion-cabecera">
              <div>
                <p className="panel-eyebrow">{t('jefatura.cargaEyebrow')}</p>
                <h2 id="titulo-carga-jefatura" className="panel-bloque-titulo">{t('jefatura.cargaTitulo')}</h2>
              </div>
              <div className="jefatura-carga-herramientas">
                <label className="etiqueta-campo jefatura-label" htmlFor="filtroCarga">{t('jefatura.filtroCarga')}</label>
                <select
                  id="filtroCarga"
                  className="control-campo jefatura-control"
                  value={vistaCarga}
                  onChange={(evento) => setVistaCarga(evento.target.value)}
                >
                  <option value="todas">{t('jefatura.cargaTodas')}</option>
                  <option value="pendientes">{t('jefatura.cargaPendientes')}</option>
                  <option value="atrasos">{t('jefatura.cargaAtrasos')}</option>
                </select>
                <span className="jefatura-contador-pill">{cargaVisible.length}</span>
              </div>
            </div>

            {cargaVisible.length === 0 ? (
              <div className="jefatura-vacio">
                <i className="bi bi-people" aria-hidden="true" />
                <p>{t('jefatura.sinCarga')}</p>
              </div>
            ) : (
              <div className="table-responsive jefatura-tabla-wrap">
                <table className="table align-middle jefatura-tabla">
                  <thead>
                    <tr>
                      <th scope="col">{t('jefatura.colEvaluador')}</th>
                      <th scope="col" className="jefatura-th-num">{t('jefatura.colTotal')}</th>
                      <th scope="col" className="jefatura-th-num">{t('jefatura.colPendientes')}</th>
                      <th scope="col" className="jefatura-th-num">{t('jefatura.colEnProceso')}</th>
                      <th scope="col" className="jefatura-th-num">{t('jefatura.colFinalizadas')}</th>
                      <th scope="col" className="jefatura-th-num">{t('jefatura.colAtrasados')}</th>
                      <th scope="col" style={{ minWidth: '220px' }}>{t('jefatura.colCarga')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cargaVisible.map((item) => {
                      const total = Number(item.total) || 0;
                      const porcentaje = Math.round((total / maxCarga) * 100);
                      return (
                        <tr key={item.evaluador}>
                          <td className="jefatura-td-principal">
                            <div className="jefatura-evaluador">
                              <span className="jefatura-avatar" aria-hidden="true">{inicialEvaluador(item.evaluador)}</span>
                              <span className="jefatura-evaluador-mail">{item.evaluador}</span>
                            </div>
                          </td>
                          <td className="jefatura-td-num"><strong>{total}</strong></td>
                          <td className="jefatura-td-num"><span className="jefatura-pill jefatura-pill-warning">{item.pendientes ?? 0}</span></td>
                          <td className="jefatura-td-num"><span className="jefatura-pill jefatura-pill-info">{item.enProceso ?? 0}</span></td>
                          <td className="jefatura-td-num"><span className="jefatura-pill jefatura-pill-success">{item.finalizadas ?? 0}</span></td>
                          <td className="jefatura-td-num"><span className="jefatura-pill jefatura-pill-danger">{atrasosPorEvaluador.get(item.evaluador) ?? 0}</span></td>
                          <td>
                            <div className="jefatura-carga-linea">
                              <div className="jefatura-barra-track jefatura-barra-track-tabla" role="progressbar" aria-label={`${t('jefatura.colCarga')} ${item.evaluador}`} aria-valuenow={porcentaje} aria-valuemin="0" aria-valuemax="100">
                                <div className="jefatura-barra-fill jefatura-barra-fill-primary" style={{ width: `${porcentaje}%` }} />
                              </div>
                              <span className="jefatura-carga-pct">{porcentaje}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="panel-bloque jefatura-tabla-card" aria-labelledby="titulo-atrasos-jefatura">
            <div className="panel-bloque-cabecera jefatura-seccion-cabecera">
              <div>
                <p className="panel-eyebrow">{t('jefatura.atrasosEyebrow')}</p>
                <h2 id="titulo-atrasos-jefatura" className="panel-bloque-titulo">{t('jefatura.atrasosTitulo')}</h2>
              </div>
              <span className={`jefatura-contador-pill${atrasados.length > 0 ? ' jefatura-contador-pill-alerta' : ''}`}>{atrasados.length}</span>
            </div>

            {atrasados.length === 0 ? (
              <div className="jefatura-vacio">
                <i className="bi bi-check2-circle" aria-hidden="true" />
                <p>{t('jefatura.sinAtrasos')}</p>
              </div>
            ) : (
              <div className="table-responsive jefatura-tabla-wrap">
                <table className="table align-middle jefatura-tabla">
                  <thead>
                    <tr>
                      <th scope="col">{t('jefatura.colFolio')}</th>
                      <th scope="col">{t('jefatura.colCandidato')}</th>
                      <th scope="col">{t('jefatura.colOferta')}</th>
                      <th scope="col">{t('jefatura.colEvaluador')}</th>
                      <th scope="col">{t('jefatura.colEstado')}</th>
                      <th scope="col">{t('jefatura.colFechaLimite')}</th>
                      <th scope="col" className="jefatura-th-num">{t('jefatura.colDiasAtraso')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {atrasados.map((caso) => (
                      <tr key={caso.id || caso.folio}>
                        <td className="jefatura-td-principal"><strong>{caso.folio}</strong></td>
                        <td>{caso.candidato}</td>
                        <td>{caso.oferta}</td>
                        <td>{caso.evaluador || '—'}</td>
                        <td><span className="jefatura-pill jefatura-pill-neutral">{caso.estado}</span></td>
                        <td className="jefatura-td-num">{formatearFecha(caso.fechaLimite)}</td>
                        <td className="jefatura-td-num">
                          <span className="jefatura-pill jefatura-pill-danger">{caso.diasAtraso ?? 0}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
