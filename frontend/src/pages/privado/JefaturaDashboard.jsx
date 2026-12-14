import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../services/api.js';
import { useIdioma } from '../../context/IdiomaContext.jsx';
import TarjetaMetrica from '../../components/TarjetaMetrica.jsx';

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
      <header className="cabecera-dashboard">
        <div>
          <p className="panel-eyebrow">{t('jefatura.eyebrow')}</p>
          <h1>{t('jefatura.titulo')}</h1>
          <p>{t('jefatura.bajada')}</p>
        </div>
        <div className="cabecera-dashboard-acciones">
          <span className="chip-rol" aria-label={t('jefatura.soloLectura')}>
            <i className="bi bi-eye-fill" aria-hidden="true" />
            {t('jefatura.soloLectura')}
          </span>
        </div>
      </header>

      <section className="panel-filtros" aria-labelledby="titulo-filtros-jefatura">
        <div className="panel-filtros-cabecera">
          <div>
            <p className="panel-eyebrow">{t('jefatura.filtrosEyebrow')}</p>
            <h2 id="titulo-filtros-jefatura" className="panel-bloque-titulo">{t('jefatura.filtrosTitulo')}</h2>
          </div>
        </div>

        <form onSubmit={aplicar}>
          <div className="filtros-grid">
            <div>
              <label className="etiqueta-campo" htmlFor="evaluadorId">{t('jefatura.filtroEvaluador')}</label>
              <select id="evaluadorId" name="evaluadorId" className="control-campo" value={filtros.evaluadorId} onChange={modificar}>
                <option value="">{t('jefatura.todosEvaluadores')}</option>
                {evaluadores.map((correo) => (
                  <option key={correo} value={correo}>{correo}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="etiqueta-campo" htmlFor="estado">{t('jefatura.filtroEstado')}</label>
              <select id="estado" name="estado" className="control-campo" value={filtros.estado} onChange={modificar}>
                <option value="">{t('jefatura.todosEstados')}</option>
                {ESTADOS_PROCESO.map((estado) => (
                  <option key={estado} value={estado}>{estado}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="etiqueta-campo" htmlFor="desde">{t('jefatura.desde')}</label>
              <input id="desde" name="desde" type="date" className="control-campo" value={filtros.desde} onChange={modificar} />
            </div>

            <div>
              <label className="etiqueta-campo" htmlFor="hasta">{t('jefatura.hasta')}</label>
              <input id="hasta" name="hasta" type="date" className="control-campo" value={filtros.hasta} onChange={modificar} />
            </div>
          </div>

          <div className="filtros-acciones">
            <button type="submit" className="boton boton-primario">
              <i className="bi bi-funnel" aria-hidden="true" />{t('jefatura.aplicar')}
            </button>
            <button type="button" className="boton boton-secundario" onClick={limpiar}>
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
          <section className="panel-tabla" aria-labelledby="titulo-kpis-jefatura">
            <div className="panel-tabla-cabecera">
              <div>
                <p className="panel-eyebrow">{t('jefatura.kpisEyebrow')}</p>
                <h2 id="titulo-kpis-jefatura">{t('jefatura.kpisTitulo')}</h2>
              </div>
              {resumen?.generadoEn && (
                <span>{t('jefatura.actualizado')}: {formatearFecha(resumen.generadoEn)}</span>
              )}
            </div>

            <div className="rejilla-kpi row g-3">
              <div className="col-6 col-md-4 col-xl-2">
                <TarjetaMetrica titulo={t('jefatura.kpiPostulaciones')} valor={totales.postulaciones} icono="bi-people-fill" tono="azul" />
              </div>
              <div className="col-6 col-md-4 col-xl-2">
                <TarjetaMetrica titulo={t('jefatura.kpiPendientes')} valor={totales.solicitudesPendientes} icono="bi-inbox-fill" tono="naranja" />
              </div>
              <div className="col-6 col-md-4 col-xl-2">
                <TarjetaMetrica titulo={t('jefatura.kpiEntrevistas')} valor={totales.entrevistasAgendadas} icono="bi-calendar2-check-fill" tono="cian" />
              </div>
              <div className="col-6 col-md-4 col-xl-2">
                <TarjetaMetrica titulo={t('jefatura.kpiEnCurso')} valor={totales.procesosEnCurso} icono="bi-hourglass-split" tono="azul" />
              </div>
              <div className="col-6 col-md-4 col-xl-2">
                <TarjetaMetrica titulo={t('jefatura.kpiFinalizadas')} valor={totales.evaluacionesFinalizadas} icono="bi-check-circle-fill" tono="verde" />
              </div>
              <div className="col-6 col-md-4 col-xl-2">
                <TarjetaMetrica titulo={t('jefatura.kpiAtrasados')} valor={totales.casosAtrasados} icono="bi-exclamation-triangle-fill" tono="rojo" />
              </div>
            </div>
          </section>

          <section className="panel-tabla" aria-labelledby="titulo-carga-jefatura">
            <div className="panel-tabla-cabecera">
              <div>
                <p className="panel-eyebrow">{t('jefatura.cargaEyebrow')}</p>
                <h2 id="titulo-carga-jefatura">{t('jefatura.cargaTitulo')}</h2>
              </div>
            </div>

            {carga.length === 0 ? (
              <p className="text-muted mb-0">{t('jefatura.sinCarga')}</p>
            ) : (
              <div className="tabla-jefatura-scroll">
                <table className="tabla-jefatura">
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

          <section className="panel-tabla" aria-labelledby="titulo-atrasos-jefatura">
            <div className="panel-tabla-cabecera">
              <div>
                <p className="panel-eyebrow">{t('jefatura.atrasosEyebrow')}</p>
                <h2 id="titulo-atrasos-jefatura">{t('jefatura.atrasosTitulo')}</h2>
              </div>
              <div className="filtros-total">{atrasados.length}</div>
            </div>

            {atrasados.length === 0 ? (
              <p className="text-muted mb-0">{t('jefatura.sinAtrasos')}</p>
            ) : (
              <div className="tabla-jefatura-scroll">
                <table className="tabla-jefatura">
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
