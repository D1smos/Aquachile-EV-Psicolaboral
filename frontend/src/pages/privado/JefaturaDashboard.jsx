import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../services/api.js';
import { useIdioma } from '../../context/IdiomaContext.jsx';

const FILTROS_INICIALES = { evaluadorId: '', estado: '', desde: '', hasta: '' };

const ESTADOS_PROCESO = ['Pendiente', 'En Proceso', 'Finalizado', 'Aprobado', 'No Aprobado'];

function Esqueleto({ texto }) {
  return (
    <div className="cargando-panel" role="status" aria-live="polite">
      <span className="spinner-border text-primary" aria-hidden="true" />
      <p>{texto}</p>
    </div>
  );
}

function ErrorCarga({ mensaje, onReintentar, textoReintentar }) {
  return (
    <div className="alerta alerta-error" role="alert">
      <div>
        <i className="bi bi-exclamation-triangle" aria-hidden="true" /> {mensaje}
      </div>
      <button type="button" className="boton boton-secundario boton-sm" onClick={onReintentar}>
        {textoReintentar}
      </button>
    </div>
  );
}

function Kpi({ etiqueta, valor, icono, tono = 'primary' }) {
  return (
    <article className={`tarjeta-metrica tarjeta-metrica-${tono}`}>
      <div className="tarjeta-metrica-icono" aria-hidden="true">
        <i className={`bi ${icono}`} />
      </div>
      <div className="tarjeta-metrica-cuerpo">
        <p className="tarjeta-metrica-valor">{valor ?? 0}</p>
        <p className="tarjeta-metrica-etiqueta">{etiqueta}</p>
      </div>
    </article>
  );
}

function formatearFecha(valor) {
  if (!valor) return '—';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return String(valor);
  return fecha.toLocaleDateString('es-CL');
}

export default function JefaturaDashboard() {
  const { t } = useIdioma();
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [filtrosAplicados, setFiltrosAplicados] = useState(FILTROS_INICIALES);
  const [resumen, setResumen] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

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

  return (
    <div className="pagina-dashboard">
      <header className="panel-cabecera">
        <div>
          <p className="panel-eyebrow">{t('jefatura.eyebrow')}</p>
          <h1 className="panel-titulo">{t('jefatura.titulo')}</h1>
          <p className="panel-subtitulo">{t('jefatura.bajada')}</p>
        </div>
        <div className="panel-cabecera-acciones">
          <span className="badge text-bg-warning" aria-label={t('jefatura.soloLectura')}>
            <i className="bi bi-eye-fill me-1" aria-hidden="true" />
            {t('jefatura.soloLectura')}
          </span>
        </div>
      </header>

      <section className="panel-bloque" aria-labelledby="titulo-filtros-jefatura">
        <div className="panel-bloque-cabecera">
          <div>
            <p className="panel-eyebrow">{t('jefatura.filtrosEyebrow')}</p>
            <h2 id="titulo-filtros-jefatura" className="panel-bloque-titulo">{t('jefatura.filtrosTitulo')}</h2>
          </div>
        </div>

        <form className="row g-3 align-items-end" onSubmit={aplicar}>
          <div className="col-12 col-md-6 col-xl-3">
            <label className="form-label" htmlFor="evaluadorId">{t('jefatura.filtroEvaluador')}</label>
            <select id="evaluadorId" name="evaluadorId" className="form-select" value={filtros.evaluadorId} onChange={modificar}>
              <option value="">{t('jefatura.todosEvaluadores')}</option>
              {evaluadores.map((correo) => (
                <option key={correo} value={correo}>{correo}</option>
              ))}
            </select>
          </div>

          <div className="col-12 col-md-6 col-xl-3">
            <label className="form-label" htmlFor="estado">{t('jefatura.filtroEstado')}</label>
            <select id="estado" name="estado" className="form-select" value={filtros.estado} onChange={modificar}>
              <option value="">{t('jefatura.todosEstados')}</option>
              {ESTADOS_PROCESO.map((estado) => (
                <option key={estado} value={estado}>{estado}</option>
              ))}
            </select>
          </div>

          <div className="col-12 col-md-6 col-xl-2">
            <label className="form-label" htmlFor="desde">{t('jefatura.desde')}</label>
            <input id="desde" name="desde" type="date" className="form-control" value={filtros.desde} onChange={modificar} />
          </div>

          <div className="col-12 col-md-6 col-xl-2">
            <label className="form-label" htmlFor="hasta">{t('jefatura.hasta')}</label>
            <input id="hasta" name="hasta" type="date" className="form-control" value={filtros.hasta} onChange={modificar} />
          </div>

          <div className="col-12 col-xl-2 d-flex gap-2">
            <button type="submit" className="btn btn-primary flex-fill">
              <i className="bi bi-funnel me-1" aria-hidden="true" />{t('jefatura.aplicar')}
            </button>
            <button type="button" className="btn btn-outline-secondary flex-fill" onClick={limpiar}>
              {t('jefatura.limpiar')}
            </button>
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
          <section className="panel-bloque" aria-labelledby="titulo-kpis-jefatura">
            <div className="panel-bloque-cabecera">
              <div>
                <p className="panel-eyebrow">{t('jefatura.kpisEyebrow')}</p>
                <h2 id="titulo-kpis-jefatura" className="panel-bloque-titulo">{t('jefatura.kpisTitulo')}</h2>
              </div>
              {resumen?.generadoEn && (
                <p className="text-muted small mb-0">{t('jefatura.actualizado')}: {formatearFecha(resumen.generadoEn)}</p>
              )}
            </div>

            <div className="tarjetas-metricas">
              <Kpi etiqueta={t('jefatura.kpiPostulaciones')} valor={totales.postulaciones} icono="bi-people-fill" tono="primary" />
              <Kpi etiqueta={t('jefatura.kpiPendientes')} valor={totales.solicitudesPendientes} icono="bi-inbox-fill" tono="warning" />
              <Kpi etiqueta={t('jefatura.kpiEntrevistas')} valor={totales.entrevistasAgendadas} icono="bi-calendar2-check-fill" tono="info" />
              <Kpi etiqueta={t('jefatura.kpiEnCurso')} valor={totales.procesosEnCurso} icono="bi-hourglass-split" tono="secondary" />
              <Kpi etiqueta={t('jefatura.kpiFinalizadas')} valor={totales.evaluacionesFinalizadas} icono="bi-check-circle-fill" tono="success" />
              <Kpi etiqueta={t('jefatura.kpiAtrasados')} valor={totales.casosAtrasados} icono="bi-exclamation-triangle-fill" tono="danger" />
            </div>
          </section>

          <section className="panel-bloque" aria-labelledby="titulo-carga-jefatura">
            <div className="panel-bloque-cabecera">
              <div>
                <p className="panel-eyebrow">{t('jefatura.cargaEyebrow')}</p>
                <h2 id="titulo-carga-jefatura" className="panel-bloque-titulo">{t('jefatura.cargaTitulo')}</h2>
              </div>
            </div>

            {carga.length === 0 ? (
              <p className="text-muted mb-0">{t('jefatura.sinCarga')}</p>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle">
                  <thead>
                    <tr>
                      <th scope="col">{t('jefatura.colEvaluador')}</th>
                      <th scope="col">{t('jefatura.colTotal')}</th>
                      <th scope="col">{t('jefatura.colPendientes')}</th>
                      <th scope="col">{t('jefatura.colEnProceso')}</th>
                      <th scope="col">{t('jefatura.colFinalizadas')}</th>
                      <th scope="col" style={{ minWidth: '180px' }}>{t('jefatura.colCarga')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {carga.map((item) => {
                      const total = Number(item.total) || 0;
                      const porcentaje = Math.round((total / maxCarga) * 100);
                      return (
                        <tr key={item.evaluador}>
                          <td>{item.evaluador}</td>
                          <td><strong>{total}</strong></td>
                          <td>{item.pendientes ?? 0}</td>
                          <td>{item.enProceso ?? 0}</td>
                          <td>{item.finalizadas ?? 0}</td>
                          <td>
                            <div className="progress" role="progressbar" aria-label={`${t('jefatura.colCarga')} ${item.evaluador}`} aria-valuenow={porcentaje} aria-valuemin="0" aria-valuemax="100">
                              <div className="progress-bar" style={{ width: `${porcentaje}%` }}>{porcentaje}%</div>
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

          <section className="panel-bloque" aria-labelledby="titulo-atrasos-jefatura">
            <div className="panel-bloque-cabecera">
              <div>
                <p className="panel-eyebrow">{t('jefatura.atrasosEyebrow')}</p>
                <h2 id="titulo-atrasos-jefatura" className="panel-bloque-titulo">{t('jefatura.atrasosTitulo')}</h2>
              </div>
              <span className="badge text-bg-light">{atrasados.length}</span>
            </div>

            {atrasados.length === 0 ? (
              <p className="text-muted mb-0">{t('jefatura.sinAtrasos')}</p>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle">
                  <thead>
                    <tr>
                      <th scope="col">{t('jefatura.colFolio')}</th>
                      <th scope="col">{t('jefatura.colCandidato')}</th>
                      <th scope="col">{t('jefatura.colOferta')}</th>
                      <th scope="col">{t('jefatura.colEvaluador')}</th>
                      <th scope="col">{t('jefatura.colEstado')}</th>
                      <th scope="col">{t('jefatura.colFechaLimite')}</th>
                      <th scope="col">{t('jefatura.colDiasAtraso')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {atrasados.map((caso) => (
                      <tr key={caso.id || caso.folio}>
                        <td><strong>{caso.folio}</strong></td>
                        <td>{caso.candidato}</td>
                        <td>{caso.oferta}</td>
                        <td>{caso.evaluador || '—'}</td>
                        <td>{caso.estado}</td>
                        <td>{formatearFecha(caso.fechaLimite)}</td>
                        <td>
                          <span className="badge text-bg-danger">{caso.diasAtraso ?? 0}</span>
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
