import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { useIdioma } from '../context/IdiomaContext.jsx';
import {
  evaluarRespuestas,
  formatearFecha,
  formatearPorcentaje,
  validarRespuestas,
} from '../utils/evaluacionUtils.js';
import CuestionarioEvaluacion from './CuestionarioEvaluacion.jsx';
import EstadoBadge from './EstadoBadge.jsx';

export default function ModalEvaluacion({
  candidato,
  cuestionario,
  estados,
  onCerrar,
  onGuardar,
  onCambiarEstado,
  guardando,
}) {
  const { mostrarToast } = useToast();
  const { t, traducirEstado } = useIdioma();
  const recomendacionPorSemaforo = (semaforo) =>
    t(`modales.recomendar${({ alto: 'Alto', medio: 'Medio', bajo: 'Bajo' })[semaforo] ?? 'SinDatos'}`);
  const [formulario, setFormulario] = useState(() => ({
    respuestas: { ...(candidato.respuestas ?? {}) },
    observaciones: candidato.observaciones ?? '',
    estado: candidato.estado,
  }));
  const [descargando, setDescargando] = useState(null);
  const [asistencia, setAsistencia] = useState(() =>
    candidato.resumenIA
      ? {
          resumen: candidato.resumenIA,
          afinidad: candidato.afinidadIA,
          borrador: candidato.borradorIA,
          borradorObservacion: candidato.borradorIA,
          coincidencias: [],
          fuente: 'local',
        }
      : null,
  );
  const [generando, setGenerando] = useState(false);
  const [focoAsistencia, setFocoAsistencia] = useState('');
  const [ranking, setRanking] = useState(null);

  const cargarRanking = useCallback(async () => {
    try {
      const datos = await api.get(
        `/candidatos/comparar?cargo=${encodeURIComponent(candidato.cargo)}&candidatoId=${candidato.id}`,
      );
      setRanking(datos);
    } catch {
      setRanking(null);
    }
  }, [candidato.cargo, candidato.id]);

  useEffect(() => {
    if (Number.isFinite(asistencia?.afinidad)) {
      cargarRanking();
    }
  }, [asistencia?.afinidad, cargarRanking]);

  useEffect(() => {
    const alPulsarTecla = (evento) => {
      if (evento.key === 'Escape') {
        onCerrar();
      }
    };
    document.addEventListener('keydown', alPulsarTecla);
    return () => document.removeEventListener('keydown', alPulsarTecla);
  }, [onCerrar]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  const validacion = useMemo(
    () => validarRespuestas(formulario.respuestas, cuestionario),
    [formulario.respuestas, cuestionario],
  );

  const previsualizacion = useMemo(
    () => evaluarRespuestas(formulario.respuestas, cuestionario),
    [formulario.respuestas, cuestionario],
  );

  const responder = (preguntaId, valor) => {
    setFormulario((previo) => ({
      ...previo,
      respuestas: { ...previo.respuestas, [preguntaId]: valor },
    }));
  };

  const verCv = async (archivo) => {
    setDescargando(archivo.id);
    try {
      await api.descargarCv(candidato.id, archivo.id, archivo.nombreOriginal);
    } catch (error) {
      mostrarToast(error.message, 'error');
    } finally {
      setDescargando(null);
    }
  };

  const descargar = async (archivo) => {
    setDescargando(archivo.id);
    try {
      await api.descargar(`/candidatos/${candidato.id}/archivos/${archivo.id}`, archivo.nombreOriginal);
    } catch (error) {
      mostrarToast(error.message, 'error');
    } finally {
      setDescargando(null);
    }
  };

  const cambiarEstado = (evento) => {
    const estado = evento.target.value;
    setFormulario((previo) => ({ ...previo, estado }));
    onCambiarEstado(candidato.id, estado);
  };

  const guardar = () => {
    if (!validacion.valido) {
      mostrarToast(t('modales.respondeTodas'), 'advertencia');
      return;
    }
    onGuardar(candidato.id, {
      respuestas: formulario.respuestas,
      observaciones: formulario.observaciones,
      estado: formulario.estado,
    });
  };

  const generarAsistencia = async () => {
    setGenerando(true);
    try {
      const datos = await api.post(`/candidatos/${candidato.id}/asistente`, {
        respuestas: formulario.respuestas,
        puntaje: previsualizacion.puntaje,
        idoneidad: previsualizacion.idoneidad,
        dimensiones: previsualizacion.dimensiones,
        observaciones: formulario.observaciones,
        foco: focoAsistencia,
      });
      setAsistencia(datos.asistencia);
      mostrarToast(
        t(datos.asistencia?.fuente === 'ia' ? 'modales.toastIa' : 'modales.toastLocal'),
        'exito',
      );
      cargarRanking();
    } catch (error) {
      mostrarToast(error.message, 'error');
    } finally {
      setGenerando(false);
    }
  };

  const borradorParaInsertar = asistencia?.borradorObservacion ?? asistencia?.borrador;

  const usarBorrador = () => {
    if (!borradorParaInsertar) {
      return;
    }
    setFormulario((previo) => ({ ...previo, observaciones: borradorParaInsertar }));
    mostrarToast(t('modales.toastCopiada'), 'exito');
  };

  const archivos = candidato.archivos ?? [];

  return (
    <div className="modal-overlay" role="presentation" onMouseDown={onCerrar}>
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
          aria-label={t('modales.evaluacionAria', { nombre: candidato.nombre })}
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <header className="modal-cabecera">
          <div>
            <span className="modal-eyebrow">{t('modales.folio', { folio: candidato.folio })}</span>
            <h3 className="modal-titulo">{candidato.nombre}</h3>
            <p className="modal-subtitulo">
              {candidato.rut} · {candidato.cargo} · {candidato.familiaCargo}
            </p>
          </div>
          <button
            type="button"
            className="boton-icono"
            aria-label={t('modales.cerrarEvaluacion')}
            onClick={onCerrar}
          >
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </header>

        <div className="modal-cuerpo">
          <section className="modal-seccion banda-superior">
            <div className="cabecera-compacta">
              <h4 className="seccion-titulo">{t('modales.datosCandidato')}</h4>
              <dl className="datos-rejilla datos-compactos">
                <div>
                    <dt>{t('modales.correoCampo')}</dt>
                  <dd>{candidato.correo}</dd>
                </div>
                <div>
                    <dt>{t('modales.telefonoCampo')}</dt>
                  <dd>{candidato.telefono}</dd>
                </div>
                <div>
                    <dt>{t('modales.experienciaCampo')}</dt>
                    <dd>{t('comun.anos', { n: candidato.aniosExperiencia })}</dd>
                </div>
                <div>
                    <dt>{t('modales.formacionCampo')}</dt>
                  <dd>{candidato.formacion}</dd>
                </div>
                <div>
                    <dt>{t('modales.disponibilidadCampo')}</dt>
                  <dd>{candidato.disponibilidad}</dd>
                </div>
                <div>
                    <dt>{t('modales.postulacionCampo')}</dt>
                  <dd>{formatearFecha(candidato.fechaPostulacion)}</dd>
                </div>
              </dl>

              <div className="archivos-fila">
                <span className="etiqueta-campo">{t('modales.documentosAdjuntos')}</span>
                {archivos.length === 0 ? (
                    <small className="sin-adjuntos">{t('modales.sinAdjuntos')}</small>
                ) : (
                  <div className="archivos-lista">
                    {archivos.map((archivo) => (
                      <div key={archivo.id} className="archivo-item">
                        {archivo.tipo === 'cv' ? (
                          <>
                            <button
                              type="button"
                              className="boton-adjunto"
                              onClick={() => verCv(archivo)}
                              disabled={descargando === archivo.id}
                            >
                              <i className="bi bi-file-earmark-pdf" aria-hidden="true" />
                              {t('modales.verCv')}
                            </button>
                            <button
                              type="button"
                              className="boton-adjunto boton-adjunto-secundario"
                              onClick={() => descargar(archivo)}
                              disabled={descargando === archivo.id}
                              title={t('comun.descargar')}
                              aria-label={t('modales.descargarCv')}
                            >
                              <i className="bi bi-download" aria-hidden="true" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="boton-adjunto"
                            onClick={() => descargar(archivo)}
                            disabled={descargando === archivo.id}
                          >
                            <i className="bi bi-file-earmark-arrow-down" aria-hidden="true" />
                            {archivo.nombreOriginal}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="estado-fila">
                <label className="etiqueta-campo" htmlFor="estado-proceso">
                  {t('modales.cambiarEstado')}
                </label>
                <select
                  id="estado-proceso-cabecera"
                  className="control-campo control-reducido"
                  value={formulario.estado}
                  onChange={cambiarEstado}
                >
                  {estados.map((estado) => (
                    <option key={estado} value={estado}>
                      {traducirEstado(estado)}
                    </option>
                  ))}
                </select>
                <EstadoBadge estado={formulario.estado} />
              </div>
            </div>
          </section>

          <section className="modal-seccion banda-superior">
            <div className="seccion-cabecera">
              <h4 className="seccion-titulo">{t('modales.analisisCv')}</h4>
              <button
                type="button"
                className="boton boton-secundario boton-sm"
                onClick={generarAsistencia}
                disabled={generando}
              >
                {generando ? (
                  <>
                    <span className="spinner-border spinner-border-sm" aria-hidden="true" /> {t('modales.analizando')}
                  </>
                ) : (
                  <>
                    <i className="bi bi-stars" aria-hidden="true" /> {t('modales.generarAsistencia')}
                  </>
                )}
              </button>
            </div>
            <small className="ayuda-campo" role="note">
              {t('modales.apoyo')}
            </small>
            {asistencia && (
              <div className="asistencia-resultado asistencia-horizontal">
                <div className="asistencia-lado">
                  {Number.isFinite(asistencia.afinidad) ? (
                    <div className="asistencia-afinidad">
                      <span className="puntaje-valor">{asistencia.afinidad}%</span>
                      <span className="puntaje-barra" aria-hidden="true">
                        <span
                          className={`puntaje-barra-relleno semaforo-${asistencia.semaforo ?? 'sin-datos'}`}
                          style={{ width: `${Math.min(asistencia.afinidad, 100)}%` }}
                        />
                      </span>
                    <small>{recomendacionPorSemaforo(asistencia.semaforo)}</small>
                    </div>
                  ) : (
                    <small className="sin-adjuntos">{t('modales.sinCv')}</small>
                  )}
                  {asistencia.faltantes?.length > 0 && (
                    <div className="chips">
                      <small>{t('modales.brechas')}</small>
                      {asistencia.faltantes.map((clave) => (
                        <span key={clave} className="chip chip-brecha">
                          {clave}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="asistencia-lado">
                  {asistencia.datosClave ? (
                    <div className="asistencia-datos-clave">
                      <p>{asistencia.datosClave.resumenEjecutivo || asistencia.resumen}</p>
                      <div className="asistencia-datos-clave-meta">
                        <span><i className="bi bi-briefcase" aria-hidden="true" /> {asistencia.datosClave.cargo || candidato.cargo}</span>
                        <span><i className="bi bi-clock-history" aria-hidden="true" /> {t('modales.anosEstimados', { n: asistencia.datosClave.anosExperienciaEstimados })}</span>
                      </div>
                      {asistencia.datosClave.palabrasClave?.length > 0 && (
                        <div className="chips">
                          {asistencia.datosClave.palabrasClave.map((clave) => (
                            <span key={clave} className="chip chip-ok">{clave}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <p>{asistencia.resumen}</p>
                  )}
                  {asistencia.advertenciaIA && <small>{asistencia.advertenciaIA}</small>}
                </div>
                <details className="asistencia-detalles">
                  <summary>{t('modales.verCriterios')}</summary>
                  {asistencia.criterios_usados?.length > 0 && (
                    <div className="asistencia-datos-clave">
                      <small>{t('modales.criterios')}</small>
                      <div className="chips">
                        {asistencia.criterios_usados.map((criterio) => (
                          <span key={criterio} className="chip chip-ok">{criterio}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {asistencia.limitaciones && (
                    <small className="ayuda-campo">{asistencia.limitaciones}</small>
                  )}
                  {ranking && ranking.total > 0 && (
                    <small className="asistencia-ranking">
                      {ranking.posicion
                        ? t('modales.rankingPosicion', { posicion: ranking.posicion, total: ranking.total, cargo: candidato.cargo })
                        : t(ranking.total === 1 ? 'modales.rankingTotalUno' : 'modales.rankingTotal', { total: ranking.total, cargo: candidato.cargo })}
                    </small>
                  )}
                </details>
              </div>
            )}
          </section>

          <div className="banda-central">
            <section className="modal-seccion">
              <div className="seccion-cabecera">
                <h4 className="seccion-titulo">{t('modales.evaluaciones')}</h4>
                <span className={`indicador-validacion ${validacion.valido ? 'valido' : 'pendiente'}`}>
                  {validacion.valido
                    ? t('modales.completo')
                    : t(validacion.faltantes.length === 1 ? 'modales.faltanUna' : 'modales.faltan', { n: validacion.faltantes.length })}
                </span>
              </div>

              <CuestionarioEvaluacion
                cuestionario={cuestionario}
                respuestas={formulario.respuestas}
                onRespuesta={responder}
                invalidas={validacion.faltantes}
              />
            </section>

            <section className="modal-seccion resumen-evaluacion">
              <h4 className="seccion-titulo">{t('modales.resultado')}</h4>
              <div className="resumen-principal">
                <div className="anillo-puntaje" style={{ '--puntaje': `${previsualizacion.puntaje}` }}>
                  <span>{formatearPorcentaje(previsualizacion.puntaje)}</span>
                </div>
                <div className="resumen-dimensiones">
                  {previsualizacion.dimensiones.map((dimension) => (
                    <div className="dimension-item" key={dimension.id}>
                      <div className="dimension-cabecera">
                        <span>{dimension.nombre}</span>
                        <strong>{formatearPorcentaje(dimension.puntaje)}</strong>
                      </div>
                      <span className="puntaje-barra">
                        <span
                          className="puntaje-barra-relleno"
                          style={{ width: `${Math.min(dimension.puntaje, 100)}%` }}
                        />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="dictamen">
                <span className="etiqueta-campo">{t('modales.idoneidadSugerida')}</span>
                <EstadoBadge idoneidad={previsualizacion.idoneidad} />
              </div>
            </section>
          </div>

          <div className="banda-inferior">
            <section className="modal-seccion">
              <h4 className="seccion-titulo">{t('modales.observacion')}</h4>
              <div className="campo-filtro">
                <label className="etiqueta-campo" htmlFor="foco-asistencia">
                  {t('modales.foco')}
                </label>
                <input
                  id="foco-asistencia"
                  className="control-campo"
                  maxLength={300}
                  placeholder={t('modales.focoPlaceholder')}
                  value={focoAsistencia}
                  onChange={(evento) => setFocoAsistencia(evento.target.value)}
                />
              </div>
              {asistencia && (
                <div className="asistencia-borrador">
                   <small>{t('modales.borrador')}</small>
                  <p>{borradorParaInsertar}</p>
                  <button type="button" className="boton boton-secundario boton-sm" onClick={usarBorrador}>
                    <i className="bi bi-arrow-down-square" aria-hidden="true" /> {t('modales.usarBorrador')}
                  </button>
                </div>
              )}
            </section>

            <section className="modal-seccion">
              <label className="etiqueta-campo" htmlFor="observaciones">
                {t('modales.observaciones')}
              </label>
              <textarea
                id="observaciones"
                className="control-campo"
                rows={3}
                maxLength={1000}
                placeholder={t('modales.observacionesPlaceholder')}
                value={formulario.observaciones}
                onChange={(evento) =>
                  setFormulario((previo) => ({ ...previo, observaciones: evento.target.value }))
                }
              />
              <small className="contador">{formulario.observaciones.length}/1000</small>

              <section className="modal-seccion cierre-proceso">
                <h4 className="seccion-titulo">{t('modales.cierre')}</h4>
                <div className="estado-fila">
                  <label className="etiqueta-campo" htmlFor="estado-proceso">
                    {t('modales.estadoProceso')}
                  </label>
                  <select
                    id="estado-proceso"
                    className="control-campo control-reducido"
                    value={formulario.estado}
                    onChange={cambiarEstado}
                  >
                    {estados.map((estado) => (
                      <option key={estado} value={estado}>
                        {traducirEstado(estado)}
                      </option>
                    ))}
                  </select>
                  <EstadoBadge estado={formulario.estado} />
                </div>
                <p className="nota-aprobacion">
                  <i className="bi bi-envelope-check" aria-hidden="true" />
                  <span>
                    {t('modales.aprobadoAviso', { correo: candidato.correo }).replace(
                      'Aprobado',
                      traducirEstado('Aprobado'),
                    )}
                  </span>
                </p>
              </section>
            </section>
          </div>
        </div>

        <footer className="modal-pie">
          <button type="button" className="boton boton-secundario" onClick={onCerrar}>
            {t('comun.cancelar')}
          </button>
          <button
            type="button"
            className="boton boton-primario"
            onClick={guardar}
            disabled={guardando || !validacion.valido}
          >
            {guardando ? (
              <>
                <span className="spinner-border spinner-border-sm" aria-hidden="true" /> {t('comun.guardando')}
              </>
            ) : (
              <>
                <i className="bi bi-save" aria-hidden="true" /> {t('modales.guardarEvaluacion')}
              </>
            )}
          </button>
        </footer>
      </div>
    </div>
  );
}
