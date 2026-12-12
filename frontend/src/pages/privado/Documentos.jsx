import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useIdioma } from '../../context/IdiomaContext.jsx';
import ModalTextoDocumento from '../../components/ModalTextoDocumento.jsx';

const POR_PAGINA = 15;
const FILTROS_INICIALES = { q: '', tipo: '', desde: '', hasta: '' };
const formatearFecha = (valor, idioma) => {
  if (!valor) return '—';
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime())
    ? '—'
    : fecha.toLocaleDateString(idioma === 'en' ? 'en-US' : 'es-CL');
};

const formatearTamano = (bytes) => {
  const valor = Number(bytes);
  if (!Number.isFinite(valor) || valor <= 0) {
    return '—';
  }
  if (valor < 1024) {
    return `${valor} B`;
  }
  if (valor < 1024 * 1024) {
    return `${(valor / 1024).toFixed(1)} KB`;
  }
  return `${(valor / (1024 * 1024)).toFixed(1)} MB`;
};

const etiquetaTipo = (t, valor) => {
  const claves = {
    cv: 'documentos.curriculum',
    antecedentes: 'documentos.antecedentes',
    informe: 'documentos.informe',
    prueba: 'documentos.prueba',
    informe_psicolaboral: 'documentos.informePsicolaboral',
    notas_entrevista: 'documentos.notasEntrevista',
  };
  return claves[valor] ? t(claves[valor]) : (valor || '—');
};

export default function Documentos() {
  const { usuario } = useAuth();
  const { t, idioma } = useIdioma();
  const { mostrarToast } = useToast();
  const puedeEvaluar = usuario?.rol === 'psicologo';
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState({ archivos: [], total: 0, porPagina: POR_PAGINA });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [archivoTexto, setArchivoTexto] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const parametros = new URLSearchParams({ pagina: String(pagina), porPagina: String(POR_PAGINA) });
      for (const [clave, valor] of Object.entries(filtros)) {
        if (String(valor ?? '').trim() !== '') {
          parametros.append(clave, String(valor).trim());
        }
      }
      const respuesta = await api.get(`/archivos?${parametros.toString()}`);
      setDatos(respuesta);
    } catch (capturado) {
      setError(capturado.message);
    } finally {
      setCargando(false);
    }
  }, [filtros, pagina]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const modificarFiltro = (evento) => {
    setPagina(1);
    setFiltros((previos) => ({ ...previos, [evento.target.name]: evento.target.value }));
  };

  const limpiar = () => {
    setPagina(1);
    setFiltros(FILTROS_INICIALES);
  };

  const abrirArchivo = async (archivo, modo) => {
    try {
      const datosUrl = await api.get(
        `/candidatos/${archivo.candidatoId}/archivos/${archivo.id}/url?modo=${modo}`,
      );
      if (datosUrl.url) {
        window.open(datosUrl.url, '_blank', 'noopener');
      } else if (modo === 'download') {
        await api.descargar(datosUrl.descargaUrl, archivo.nombreOriginal);
      } else {
        await api.abrir(datosUrl.previewUrl);
      }
    } catch (capturado) {
      mostrarToast(capturado.message, 'error');
    }
  };

  const totalPaginas = Math.max(1, Math.ceil(datos.total / POR_PAGINA));
  const hayFiltros = Object.values(filtros).some((valor) => String(valor).trim() !== '');

  return (
    <div className="pagina-documentos">
      <header className="cabecera-dashboard">
        <div>
          <h1>{t('documentos.titulo')}</h1>
          <p>{t('documentos.bajada')}</p>
        </div>
        <div className="cabecera-dashboard-acciones">
          <Link to="/dashboard" className="boton boton-secundario">
            <i className="bi bi-arrow-left" aria-hidden="true" /> {t('documentos.volver')}
          </Link>
        </div>
      </header>

      <section className="panel-filtros" aria-label={t('documentos.filtrosAria')}>
        <div className="filtros-cabecera">
          <h2 className="filtros-titulo">
            <i className="bi bi-funnel" aria-hidden="true" /> {t('documentos.filtros')}
          </h2>
          <span className="filtros-total">
            {t(datos.total === 1 ? 'documentos.total' : 'documentos.totalPlural', { n: datos.total })}
          </span>
        </div>

        <div className="filtros-grid">
          <div className="campo-filtro">
            <label className="etiqueta-campo" htmlFor="documento-busqueda">
              {t('documentos.busqueda')}
            </label>
            <div className="campo-con-icono">
              <i className="bi bi-search" aria-hidden="true" />
              <input
                id="documento-busqueda"
                name="q"
                type="search"
                className="control-campo"
                maxLength={80}
                placeholder={t('documentos.buscarPlaceholder')}
                value={filtros.q}
                onChange={modificarFiltro}
              />
            </div>
          </div>

          <div className="campo-filtro">
            <label className="etiqueta-campo" htmlFor="documento-tipo">
              {t('documentos.tipo')}
            </label>
            <select
              id="documento-tipo"
              name="tipo"
              className="control-campo"
              value={filtros.tipo}
              onChange={modificarFiltro}
            >
              <option value="">{t('documentos.todosTipos')}</option>
              <option value="cv">{t('documentos.curriculum')}</option>
              <option value="antecedentes">{t('documentos.antecedentes')}</option>
            </select>
          </div>

          <div className="campo-filtro">
            <label className="etiqueta-campo" htmlFor="documento-desde">
              {t('documentos.desde')}
            </label>
            <input
              id="documento-desde"
              name="desde"
              type="date"
              className="control-campo"
              value={filtros.desde}
              onChange={modificarFiltro}
            />
          </div>

          <div className="campo-filtro">
            <label className="etiqueta-campo" htmlFor="documento-hasta">
              {t('documentos.hasta')}
            </label>
            <input
              id="documento-hasta"
              name="hasta"
              type="date"
              className="control-campo"
              value={filtros.hasta}
              onChange={modificarFiltro}
            />
          </div>

          <div className="campo-filtro campo-accion">
            <button
              type="button"
              className="boton boton-secundario w-100"
              onClick={limpiar}
              disabled={!hayFiltros}
            >
              <i className="bi bi-arrow-counterclockwise" aria-hidden="true" /> {t('documentos.limpiar')}
            </button>
          </div>
        </div>
      </section>

      {cargando && (
        <div className="cargando-panel" role="status" aria-live="polite">
          <span className="spinner-border text-primary" aria-hidden="true" />
          <p>{t('documentos.cargando')}</p>
        </div>
      )}

      {!cargando && error && (
        <div className="alerta alerta-error" role="alert">
          <div>
            <i className="bi bi-exclamation-triangle" aria-hidden="true" /> {error}
          </div>
          <button type="button" className="boton boton-secundario boton-sm" onClick={cargar}>
            {t('comun.reintentar')}
          </button>
        </div>
      )}

      {!cargando && !error && (
        <section className="panel-tabla">
          <div className="panel-tabla-cabecera">
            <h2>{t('documentos.disponibles')}</h2>
            <span>{t('documentos.ordenados')}</span>
          </div>
          <div className="tabla-contenedor">
            <table className="tabla-aqua">
              <thead>
                <tr>
                  <th scope="col">{t('documentos.documento')}</th>
                  <th scope="col">{t('documentos.candidato')}</th>
                  <th scope="col" className="oculto-movil">
                    {t('documentos.tipo')}
                  </th>
                  <th scope="col" className="oculto-movil">
                    {t('documentos.tamano')}
                  </th>
                  <th scope="col" className="oculto-movil">
                    {t('documentos.cargado')}
                  </th>
                  <th scope="col" className="text-end">
                    {t('documentos.acciones')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {datos.archivos.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="celda-vacia">
                      <i className="bi bi-inbox" aria-hidden="true" />
                      <p>
                        {hayFiltros
                          ? t('documentos.sinCoincidencias')
                          : t('documentos.sinDocumentos')}
                      </p>
                    </td>
                  </tr>
                ) : (
                  datos.archivos.map((archivo) => {
                    const tipoDocumento = archivo.tipoDocumento || archivo.tipo;
                    const consentimiento = archivo.consentimientoTranscripcion ?? archivo.autorizacionTranscripcion;
                    const estadoExtraccion = archivo.estadoExtraccion;
                    return (
                    <tr key={archivo.id}>
                      <td>
                        <strong>{archivo.nombreOriginal}</strong>
                        {tipoDocumento === 'notas_entrevista' && (
                          <div className="mt-1">
                            <span className={`badge rounded-pill ${consentimiento ? 'text-bg-success' : 'text-bg-warning'}`}>
                              {consentimiento ? t('documentos.consentimientoOtorgado') : t('documentos.consentimientoPendiente')}
                            </span>
                          </div>
                        )}
                      </td>
                      <td>
                        <Link to={`/candidatos/${archivo.candidatoId}/ficha`}>
                          {archivo.candidatoNombre}
                        </Link>
                        <small className="bloque">{archivo.folio}</small>
                      </td>
                      <td className="oculto-movil">
                        <span className="badge text-bg-light border">{etiquetaTipo(t, tipoDocumento)}</span>
                        {estadoExtraccion && <small className="bloque text-muted">{estadoExtraccion}</small>}
                      </td>
                      <td className="oculto-movil">{formatearTamano(archivo.tamano)}</td>
                      <td className="oculto-movil">{formatearFecha(archivo.creadoEn, idioma)}</td>
                      <td>
                        <div className="acciones-tabla">
                          <button
                            type="button"
                            className="boton boton-secundario boton-sm boton-accion"
                            onClick={() => setArchivoTexto(archivo)}
                            title={t('documentos.verTexto')}
                            aria-label={t('documentos.verTexto')}
                          >
                            <i className="bi bi-file-text" aria-hidden="true" />
                            <span className="accion-etiqueta">{t('documentos.texto')}</span>
                          </button>
                          <button
                            type="button"
                            className="boton boton-secundario boton-sm boton-accion"
                            onClick={() => abrirArchivo(archivo, 'preview')}
                          >
                            <i className="bi bi-eye" aria-hidden="true" />
                            <span className="accion-etiqueta">{t('documentos.ver')}</span>
                          </button>
                          <button
                            type="button"
                            className="boton boton-secundario boton-sm boton-accion"
                            onClick={() => abrirArchivo(archivo, 'download')}
                          >
                            <i className="bi bi-download" aria-hidden="true" />
                            <span className="accion-etiqueta">{t('documentos.descargar')}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {totalPaginas > 1 && (
            <nav className="paginacion" aria-label={t('documentos.paginaAria')}>
              <button
                type="button"
                className="boton boton-secundario boton-sm"
                onClick={() => setPagina((previa) => Math.max(1, previa - 1))}
                disabled={pagina <= 1}
              >
                {t('comun.anterior')}
              </button>
              <span>
                {t('comun.pagina', { actual: pagina, total: totalPaginas })}
              </span>
              <button
                type="button"
                className="boton boton-secundario boton-sm"
                onClick={() => setPagina((previa) => Math.min(totalPaginas, previa + 1))}
                disabled={pagina >= totalPaginas}
              >
                {t('comun.siguiente')}
              </button>
            </nav>
          )}
        </section>
      )}

      {archivoTexto && (
        <ModalTextoDocumento
          candidatoId={archivoTexto.candidatoId}
          archivo={archivoTexto}
          puedeEvaluar={puedeEvaluar}
          onCerrar={() => setArchivoTexto(null)}
          onReprocesado={cargar}
        />
      )}
    </div>
  );
}
