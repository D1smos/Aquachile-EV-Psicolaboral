import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useIdioma } from '../../context/IdiomaContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  calcularMetricas,
  filtrarCandidatos,
  formatearPorcentaje,
  ordenarCandidatos,
} from '../../utils/evaluacionUtils.js';
import { construirConsultaCandidatos } from '../../utils/candidatos.js';
import FiltrosCandidatos from '../../components/FiltrosCandidatos.jsx';
import TablaCandidatos from '../../components/TablaCandidatos.jsx';
import TarjetaMetrica from '../../components/TarjetaMetrica.jsx';
import ModalEvaluacion from '../../components/ModalEvaluacion.jsx';
import ModalHistorial from '../../components/ModalHistorial.jsx';
import ModalNuevoCandidato from '../../components/ModalNuevoCandidato.jsx';
import GestionOfertas from '../../components/GestionOfertas.jsx';


const sincronizarSeguimientoLocal = (candidatoActualizado) => {
  try {
    const raw = localStorage.getItem('aquachile_ultima_postulacion');
    if (!raw) return;
    const previo = JSON.parse(raw);
    if (previo?.folio === candidatoActualizado?.folio || previo?.id === candidatoActualizado?.id) {
      localStorage.setItem('aquachile_ultima_postulacion', JSON.stringify({ ...previo, ...candidatoActualizado }));
    }
  } catch {
    // Ignorar error de almacenamiento
  }
};

const FILTROS_INICIALES = {
  busqueda: '',
  cargo: '',
  estado: '',
  desde: '',
  hasta: '',
  minExperiencia: '',
  palabrasClave: '',
};
const POR_PAGINA = 8;

function Esqueleto() {
  const { t } = useIdioma();
  return (
    <div className="cargando-panel" role="status" aria-live="polite">
      <span className="spinner-border text-primary" aria-hidden="true" />
      <p>{t('dashboard.cargando')}</p>
    </div>
  );
}

function ErrorCarga({ mensaje, onReintentar }) {
  const { t } = useIdioma();
  return (
    <div className="alerta alerta-error" role="alert">
      <div>
        <i className="bi bi-exclamation-triangle" aria-hidden="true" /> {mensaje}
      </div>
      <button type="button" className="boton boton-secundario boton-sm" onClick={onReintentar}>
        {t('comun.reintentar')}
      </button>
    </div>
  );
}

export default function Dashboard() {
  const { mostrarToast } = useToast();
  const { usuario } = useAuth();
  const { t, traducirIdoneidad } = useIdioma();
  const navegar = useNavigate();
  const puedeEvaluar = usuario?.rol === 'psicologo';
  const esAnalista = usuario?.rol === 'analista';
  const esJefatura = usuario?.rol === 'jefatura';
  const puedeEditar = puedeEvaluar && !esJefatura;
  const [candidatos, setCandidatos] = useState([]);
  const [catalogo, setCatalogo] = useState(null);
  const [cuestionario, setCuestionario] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [pagina, setPagina] = useState(1);
  const [seleccion, setSeleccion] = useState(null);
  const [historialDe, setHistorialDe] = useState(null);
  const [mostrarNuevo, setMostrarNuevo] = useState(false);
  const [editando, setEditando] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [ultimoCorreo, setUltimoCorreo] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const [datosCandidatos, datosCatalogo, datosCuestionario] = await Promise.all([
        api.get('/candidatos'),
        api.get('/catalogos'),
        api.get('/catalogos/evaluacion'),
      ]);
      setCandidatos(datosCandidatos.candidatos);
      setCatalogo(datosCatalogo);
      setCuestionario(datosCuestionario);
    } catch (capturado) {
      setError(capturado.message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const consultaCandidatos = useMemo(
    () => construirConsultaCandidatos(filtros),
    [filtros],
  );
  const ultimaConsulta = useRef(consultaCandidatos);

  const refrescar = useCallback(async () => {
    try {
      const datos = await api.get(consultaCandidatos);
      setCandidatos(datos.candidatos);
    } catch (capturado) {
      if (capturado.codigo === 401) {
        setError(capturado.message);
      }
    }
  }, [consultaCandidatos]);

  useEffect(() => {
    if (ultimaConsulta.current === consultaCandidatos) {
      return undefined;
    }
    ultimaConsulta.current = consultaCandidatos;
    const temporizador = window.setTimeout(async () => {
      try {
        const datos = await api.get(consultaCandidatos);
        setCandidatos(datos.candidatos);
        setError(null);
      } catch (capturado) {
        setError(capturado.message);
      }
    }, 250);
    return () => window.clearTimeout(temporizador);
  }, [consultaCandidatos]);

  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === 'visible') {
        refrescar();
      }
    };
    const intervalo = window.setInterval(refrescar, 30000);
    window.addEventListener('focus', refrescar);
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      window.clearInterval(intervalo);
      window.removeEventListener('focus', refrescar);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [refrescar]);

  useEffect(() => {
    setPagina(1);
  }, [filtros]);

  const metricas = useMemo(() => calcularMetricas(candidatos), [candidatos]);

  const candidatosFiltrados = useMemo(
    () => ordenarCandidatos(filtrarCandidatos(candidatos, filtros)),
    [candidatos, filtros],
  );

  const totalPaginas = Math.max(1, Math.ceil(candidatosFiltrados.length / POR_PAGINA));
  const paginaActual = Math.min(pagina, totalPaginas);
  const candidatosPagina = candidatosFiltrados.slice(
    (paginaActual - 1) * POR_PAGINA,
    paginaActual * POR_PAGINA,
  );

  const cargos = useMemo(
    () =>
      Object.values(catalogo?.familiasCargos ?? {})
        .flat()
        .sort((a, b) => a.localeCompare(b, 'es')),
    [catalogo],
  );

  const hayFiltros = useMemo(
    () => Object.values(filtros).some((valor) => String(valor).trim() !== ''),
    [filtros],
  );

  const limpiarFiltros = () => setFiltros(FILTROS_INICIALES);

  const cambiarEstado = async (id, estado) => {
    try {
      const datos = await api.patch(`/candidatos/${id}/estado`, { estado });
      setCandidatos((previos) =>
        previos.map((candidato) => (candidato.id === id ? datos.candidato : candidato)),
      );
      setSeleccion((previo) => (previo?.id === id ? datos.candidato : previo));
      sincronizarSeguimientoLocal(datos.candidato);
      if (datos.correo) setUltimoCorreo({ ...datos.correo, mensaje: datos.mensaje, fecha: new Date().toISOString() });
      if (datos.correo?.enviado) {
        mostrarToast(`${datos.mensaje}${t('dashboard.toastCorreo')}`, 'exito');
      } else if (datos.correo) {
        mostrarToast(
          `${datos.mensaje}${t('dashboard.toastSinCorreo', { motivo: datos.correo.motivo })}`,
          'advertencia',
        );
      } else {
        mostrarToast(datos.mensaje, 'exito');
      }
    } catch (capturado) {
      mostrarToast(capturado.message, 'error');
    }
  };

  const alGuardarCandidato = (candidato, esEdicion) => {
    setCandidatos((previos) =>
      esEdicion
        ? previos.map((previo) => (previo.id === candidato.id ? candidato : previo))
        : [candidato, ...previos],
    );
    setMostrarNuevo(false);
    setEditando(null);
  };

  const descargarCsv = async () => {
    try {
      const parametros = new URLSearchParams();
      for (const [clave, valor] of Object.entries(filtros)) {
        if (String(valor ?? '').trim() !== '') {
          parametros.append(clave, String(valor).trim());
        }
      }
      const sufijo = parametros.toString();
      await api.descargar(`/candidatos/exportar.csv${sufijo ? `?${sufijo}` : ''}`, 'candidatos.csv');
      mostrarToast(t('dashboard.toastCsv'), 'exito');
    } catch (capturado) {
      mostrarToast(capturado.message, 'error');
    }
  };

  const descargarInforme = async (candidato) => {
    try {
      await api.descargar(`/candidatos/${candidato.id}/informe.pdf`, `ficha-${candidato.folio}.pdf`);
      mostrarToast(t('dashboard.toastPdf'), 'exito');
    } catch (capturado) {
      mostrarToast(capturado.message, 'error');
    }
  };

  const eliminarCandidato = async (candidato) => {
    try {
      const datos = await api.eliminar(`/candidatos/${candidato.id}`);
      setCandidatos((previos) => previos.filter((previo) => previo.id !== candidato.id));
      if (seleccion?.id === candidato.id) {
        setSeleccion(null);
      }
      if (historialDe?.id === candidato.id) {
        setHistorialDe(null);
      }
      mostrarToast(datos.mensaje, 'exito');
    } catch (capturado) {
      mostrarToast(capturado.message, 'error');
    }
  };

  const guardarEvaluacion = async (id, contenido) => {
    setGuardando(true);
    try {
      const datos = await api.post(`/candidatos/${id}/evaluacion`, contenido);
      setCandidatos((previos) =>
        previos.map((candidato) => (candidato.id === id ? datos.candidato : candidato)),
      );
      setSeleccion(null);
      const mensaje = t('dashboard.toastEvaluacion', {
        idoneidad: traducirIdoneidad(datos.candidato.idoneidad),
      });
      if (datos.correo) setUltimoCorreo({ ...datos.correo, mensaje, fecha: new Date().toISOString() });
      if (datos.correo?.enviado) {
        mostrarToast(`${mensaje}${t('dashboard.toastCorreo')}`, 'exito');
      } else if (datos.correo) {
        mostrarToast(
          `${mensaje}${t('dashboard.toastSinCorreo', { motivo: datos.correo.motivo })}`,
          'advertencia',
        );
      } else {
        mostrarToast(mensaje, 'exito');
      }
    } catch (capturado) {
      mostrarToast(capturado.message, 'error');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="pagina-dashboard">
      <header className="cabecera-dashboard" id="resumen">
        <div>
          <h1>{t('dashboard.titulo')}</h1>
          <p>{t('dashboard.bajada')}</p>
          {usuario && (
            <p className="modal-subtitulo">
              {t('dashboard.conectado', { nombre: usuario.nombre })}
              <span className="chip-rol">
                {usuario.rol === 'psicologo' ? t('login.rolEvaluador') : t('login.rolAnalista')}
              </span>
            </p>
          )}
        </div>
        <div className="cabecera-dashboard-acciones">
          {puedeEditar && (
            <button type="button" className="boton boton-primario" onClick={() => setMostrarNuevo(true)}>
              <i className="bi bi-person-plus-fill" aria-hidden="true" /> {t('dashboard.nuevo')}
            </button>
          )}
          {esJefatura && <span className="chip-rol">{t('nav.soloLectura')}</span>}
          <button type="button" className="boton boton-secundario" onClick={descargarCsv}>
            <i className="bi bi-file-earmark-spreadsheet" aria-hidden="true" /> {t('dashboard.exportar')}
          </button>
          <button
            type="button"
            className="boton boton-secundario"
            onClick={() => navegar('/documentos')}
          >
            <i className="bi bi-folder2-open" aria-hidden="true" /> {t('comun.documentos')}
          </button>
          <button type="button" className="boton boton-secundario" onClick={cargar} disabled={cargando}>
            <i className="bi bi-arrow-clockwise" aria-hidden="true" /> {t('dashboard.actualizar')}
          </button>
        </div>
      </header>

      {cargando && <Esqueleto />}

      {!cargando && error && <ErrorCarga mensaje={error} onReintentar={cargar} />}

      {!cargando && !error && (
        <>
          {ultimoCorreo && (
            <div className={`alerta ${ultimoCorreo.enviado ? 'alerta-ok' : 'alerta-advertencia'}`} role="status" aria-live="polite">
              <div>
                <strong>{t('dashboard.correoEstadoTitulo')}:</strong>{' '}
                {ultimoCorreo.enviado ? t('dashboard.correoEnviado') : t('dashboard.correoNoEnviado')}
                {ultimoCorreo.tipo ? ` · ${ultimoCorreo.tipo}` : ''}
                {ultimoCorreo.destinatario ? ` · ${ultimoCorreo.destinatario}` : ''}
                {ultimoCorreo.motivo ? ` · ${ultimoCorreo.motivo}` : ''}
              </div>
            </div>
          )}
          <section className="rejilla-kpi row g-3" id="metricas" aria-label={t('dashboard.metricasAria')}>
            <div className="col-6 col-md-4 col-xl-3">
              <TarjetaMetrica
                titulo={t('dashboard.total')}
                valor={metricas.totalCandidatos}
                detalle={t('dashboard.pendientes', { n: metricas.porEstado.Pendiente })}
                tono="azul"
                icono="bi-people-fill"
              />
            </div>
            <div className="col-6 col-md-4 col-xl-3">
              <TarjetaMetrica
                titulo={t('dashboard.mes')}
                valor={metricas.postulacionesMes}
                detalle={t('dashboard.mesDetalle')}
                tono="cian"
                icono="bi-calendar-plus-fill"
              />
            </div>
            <div className="col-6 col-md-4 col-xl-3">
              <TarjetaMetrica
                titulo={t('dashboard.completadas')}
                valor={formatearPorcentaje(metricas.pctEvaluacionesCompletadas)}
                detalle={t('dashboard.completadasDetalle', {
                  hechas: metricas.evaluacionesCompletadas,
                  total: metricas.totalCandidatos,
                })}
                tono="verde"
                icono="bi-clipboard2-check-fill"
              />
            </div>
            <div className="col-6 col-md-4 col-xl-3">
              <TarjetaMetrica
                titulo={t('dashboard.aprobados')}
                valor={metricas.porEstado.Aprobado}
                detalle={t('dashboard.aprobadosDetalle', {
                  rechazados: metricas.porEstado.Rechazado,
                  proceso: metricas.porEstado['En Proceso'],
                })}
                tono="naranja"
                icono="bi-patch-check-fill"
              />
            </div>
          </section>

          <FiltrosCandidatos
            filtros={filtros}
            onCambiar={setFiltros}
            cargos={cargos}
            estados={catalogo?.estados ?? []}
            total={candidatosFiltrados.length}
            onLimpiar={limpiarFiltros}
          />

          <section className="panel-tabla" id="candidatos">
            <div className="panel-tabla-cabecera">
              <h2>{t('dashboard.candidatos')}</h2>
              <span>{t('dashboard.ordenados')}</span>
            </div>
            <TablaCandidatos
              candidatos={candidatosPagina}
              hayFiltros={hayFiltros}
              onLimpiar={limpiarFiltros}
              onEvaluar={setSeleccion}
              onHistorial={setHistorialDe}
              onEditar={setEditando}
              onInforme={descargarInforme}
              onEliminar={eliminarCandidato}
              onFicha={(candidato) => navegar(`/candidatos/${candidato.id}/ficha`)}
              puedeEvaluar={puedeEditar}
            />
            {totalPaginas > 1 && (
              <nav className="paginacion" aria-label={t('dashboard.paginaAria')}>
                <button
                  type="button"
                  className="boton boton-secundario boton-sm"
                  onClick={() => setPagina((previa) => Math.max(1, previa - 1))}
                  disabled={paginaActual <= 1}
                >
                  {t('comun.anterior')}
                </button>
                <span>
                  {t('comun.pagina', { actual: paginaActual, total: totalPaginas })}
                </span>
                <button
                  type="button"
                  className="boton boton-secundario boton-sm"
                  onClick={() => setPagina((previa) => Math.min(totalPaginas, previa + 1))}
                  disabled={paginaActual >= totalPaginas}
                >
                  {t('comun.siguiente')}
                </button>
              </nav>
            )}
          </section>
          {esAnalista && <GestionOfertas mostrarToast={mostrarToast} />}
        </>
      )}

      {seleccion && cuestionario && puedeEditar && (
        <ModalEvaluacion
          candidato={seleccion}
          cuestionario={cuestionario}
          estados={catalogo?.estados ?? []}
          guardando={guardando}
          onCerrar={() => setSeleccion(null)}
          onGuardar={guardarEvaluacion}
          onCambiarEstado={cambiarEstado}
        />
      )}

      {historialDe && (
        <ModalHistorial candidato={historialDe} onCerrar={() => setHistorialDe(null)} />
      )}

      {mostrarNuevo && puedeEditar && (
        <ModalNuevoCandidato
          catalogo={catalogo}
          onCerrar={() => setMostrarNuevo(false)}
          onGuardado={alGuardarCandidato}
        />
      )}

      {editando && puedeEditar && (
        <ModalNuevoCandidato
          catalogo={catalogo}
          candidatoExistente={editando}
          onCerrar={() => setEditando(null)}
          onGuardado={alGuardarCandidato}
        />
      )}
    </div>
  );
}
