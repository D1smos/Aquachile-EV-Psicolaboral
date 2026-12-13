import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '../context/ToastContext.jsx';
import { useIdioma } from '../context/IdiomaContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  obtenerTextoDocumento,
  reprocesarDocumento,
  subirDocumentoCandidato,
} from '../services/analisisIA.js';
import { formatearFecha } from '../utils/evaluacionUtils.js';
import ModalTextoDocumento from './ModalTextoDocumento.jsx';

const CLASE_ESTADO = {
  ok: 'text-bg-success',
  sin_texto: 'text-bg-warning',
  error: 'text-bg-danger',
  no_soportado: 'text-bg-secondary',
};

const TIPOS_DOCUMENTO = ['cv', 'antecedentes', 'informe', 'prueba', 'informe_psicolaboral', 'notas_entrevista'];
const LIMITE_MB = 10;
const EXTENSIONES = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'txt'];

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

export default function DocumentosCandidato({
  candidato,
  puedeEvaluar = false,
  onActualizado,
  onAbrirArchivo,
}) {
  const { mostrarToast } = useToast();
  const { t } = useIdioma();
  const { usuario } = useAuth();
  const soloLectura = usuario?.rol === 'jefatura' || !puedeEvaluar;
  const [metadatos, setMetadatos] = useState({});
  const [tipo, setTipo] = useState('cv');
  const [archivoSeleccionado, setArchivoSeleccionado] = useState(null);
  const [consentimientoTranscripcion, setConsentimientoTranscripcion] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [reprocesandoId, setReprocesandoId] = useState(null);
  const [archivoTexto, setArchivoTexto] = useState(null);
  const entradaRef = useRef(null);
  const archivos = candidato?.archivos ?? [];
  const carpetaCodigo = candidato?.carpetaPrivada?.codigo || candidato?.folio || '—';
  const carpetaNombre = candidato?.carpetaPrivada?.nombre || candidato?.nombre || '—';

  const cargarMetadatos = useCallback(async () => {
    const lista = candidato?.archivos ?? [];
    if (!candidato?.id || lista.length === 0) {
      setMetadatos({});
      return;
    }
    const pares = await Promise.all(
      lista.map(async (archivo) => {
        try {
          const datos = await obtenerTextoDocumento(candidato.id, archivo.id);
          return [archivo.id, datos];
        } catch (capturado) {
          return [
            archivo.id,
            {
              estado: capturado.codigo === 404 ? 'sin_texto' : 'error',
              error: capturado.message,
            },
          ];
        }
      }),
    );
    setMetadatos(Object.fromEntries(pares));
  }, [candidato?.archivos, candidato?.id]);

  useEffect(() => {
    cargarMetadatos();
  }, [cargarMetadatos]);

  const subir = async (evento) => {
    evento.preventDefault();
    if (soloLectura) return;
    if (!archivoSeleccionado) {
      mostrarToast(t('documentos.toastSelecciona'), 'advertencia');
      return;
    }
    const extension = String(archivoSeleccionado.name ?? '').split('.').pop()?.toLowerCase() ?? '';
    if (!EXTENSIONES.includes(extension)) {
      mostrarToast(t('documentos.errorFormato'), 'error');
      return;
    }
    if (archivoSeleccionado.size > LIMITE_MB * 1024 * 1024) {
      mostrarToast(t('documentos.errorTamano', { n: LIMITE_MB }), 'error');
      return;
    }
    if (tipo === 'informe_psicolaboral') {
      const esPdf = extension === 'pdf' && String(archivoSeleccionado.type ?? '').toLowerCase().includes('pdf');
      if (!esPdf) {
        mostrarToast(t('documentos.errorInformePdf'), 'error');
        return;
      }
    }
    if (tipo === 'notas_entrevista' && !consentimientoTranscripcion) {
      mostrarToast(t('documentos.errorConsentimiento'), 'error');
      return;
    }
    const datos = new FormData();
    datos.append('archivo', archivoSeleccionado);
    datos.append('tipo', tipo);
    if (tipo === 'notas_entrevista') {
      datos.append('autorizacionTranscripcion', String(consentimientoTranscripcion));
    }
    setSubiendo(true);
    try {
      await subirDocumentoCandidato(candidato.id, datos);
      mostrarToast(t('documentos.toastCargado'), 'exito');
      setArchivoSeleccionado(null);
      setConsentimientoTranscripcion(false);
      if (entradaRef.current) {
        entradaRef.current.value = '';
      }
      await onActualizado?.();
    } catch (capturado) {
      mostrarToast(capturado.message, 'error');
    } finally {
      setSubiendo(false);
    }
  };

  const reprocesar = async (archivo) => {
    setReprocesandoId(archivo.id);
    try {
      await reprocesarDocumento(candidato.id, archivo.id);
      await cargarMetadatos();
      await onActualizado?.();
      mostrarToast(t('documentos.toastReprocesado'), 'exito');
    } catch (capturado) {
      mostrarToast(capturado.message, 'error');
    } finally {
      setReprocesandoId(null);
    }
  };

  const etiquetaTipo = (valor) => {
    const claves = {
      cv: 'documentos.curriculum',
      antecedentes: 'documentos.antecedentes',
      informe: 'documentos.informe',
      prueba: 'documentos.prueba',
      informe_psicolaboral: 'documentos.informePsicolaboral',
      notas_entrevista: 'documentos.notasEntrevista',
    };
    return t(claves[valor] ?? 'documentos.informe');
  };

  return (
    <section className="ficha-seccion" aria-label={t('documentos.titulo')}>
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
        <div>
          <h2 className="mb-1">{t('documentos.titulo')}</h2>
          <p className="text-muted small mb-0">
            <i className="bi bi-folder-lock me-1" aria-hidden="true" />
            {t('documentos.carpetaPrivada')}: <strong>{carpetaNombre}</strong> · <code>{carpetaCodigo}</code>
          </p>
        </div>
        <span className="badge text-bg-secondary">
          <i className="bi bi-shield-lock me-1" aria-hidden="true" />{t('documentos.accesoRestringido')}
        </span>
      </div>

      {!soloLectura && (
        <form className="documento-subida no-imprimir" onSubmit={subir}>
          <div className="documento-subida-campos">
            <div className="campo-filtro">
              <label className="etiqueta-campo" htmlFor="documento-archivo">
                {t('documentos.nuevo')}
              </label>
              <input
                ref={entradaRef}
                id="documento-archivo"
                type="file"
                className="control-campo"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.txt"
                onChange={(evento) => setArchivoSeleccionado(evento.target.files?.[0] ?? null)}
              />
            </div>
            <div className="campo-filtro">
              <label className="etiqueta-campo" htmlFor="documento-tipo">
                {t('documentos.tipo')}
              </label>
              <select
                id="documento-tipo"
                className="control-campo"
                value={tipo}
                onChange={(evento) => setTipo(evento.target.value)}
              >
                {TIPOS_DOCUMENTO.map((valor) => (
                  <option key={valor} value={valor}>{etiquetaTipo(valor)}</option>
                ))}
              </select>
            </div>
            <div className="campo-filtro campo-accion">
              <button type="submit" className="boton boton-primario w-100" disabled={subiendo}>
                {subiendo ? (
                  <>
                    <span className="spinner-border spinner-border-sm" aria-hidden="true" /> {t('documentos.subiendo')}
                  </>
                ) : (
                  <>
                    <i className="bi bi-cloud-arrow-up" aria-hidden="true" /> {t('documentos.cargar')}
                  </>
                )}
              </button>
            </div>
          </div>
          {tipo === 'informe_psicolaboral' && (
            <p className="text-muted small mb-0 mt-2">{t('documentos.ayudaInformePdf')}</p>
          )}
          {tipo === 'notas_entrevista' && (
            <div className="form-check mt-2">
              <input
                id="autorizacion-transcripcion"
                className="form-check-input"
                type="checkbox"
                checked={consentimientoTranscripcion}
                onChange={(evento) => setConsentimientoTranscripcion(evento.target.checked)}
              />
              <label className="form-check-label small" htmlFor="autorizacion-transcripcion">
                {t('documentos.consentimientoTranscripcionLabel')}
              </label>
            </div>
          )}
        </form>
      )}

      {archivos.length === 0 ? (
        <p className="ficha-vacio">{t('documentos.sinAdjuntos')}</p>
      ) : (
        <div className="tabla-contenedor">
          <table className="tabla-aqua">
            <thead>
              <tr>
                <th scope="col">{t('documentos.documento')}</th>
                <th scope="col">{t('documentos.tipo')}</th>
                <th scope="col" className="oculto-movil">{t('documentos.extraccion')}</th>
                <th scope="col" className="oculto-movil">{t('documentos.experiencia')}</th>
                <th scope="col" className="oculto-movil">{t('documentos.tamano')}</th>
                <th scope="col" className="oculto-movil">{t('documentos.cargado')}</th>
                <th scope="col" className="text-end no-imprimir">{t('documentos.acciones')}</th>
              </tr>
            </thead>
            <tbody>
              {archivos.map((archivo) => {
                const meta = metadatos[archivo.id];
                const estado = meta?.estado ?? archivo.estadoExtraccion;
                const tipoDocumento = archivo.tipoDocumento || archivo.tipo;
                const consentimiento = archivo.consentimientoTranscripcion ?? archivo.autorizacionTranscripcion;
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
                      <span className="badge text-bg-light border">{etiquetaTipo(tipoDocumento)}</span>
                    </td>
                    <td className="oculto-movil">
                      {estado ? (
                        <span className={`badge rounded-pill ${CLASE_ESTADO[estado] ?? 'text-bg-secondary'}`}>
                          {t(({ ok: 'documentos.textoExtraido', sin_texto: 'documentos.sinTextoUtil', error: 'documentos.errorExtraccion', no_soportado: 'documentos.noSoportadoCorto' })[estado] ?? 'documentos.noSoportadoCorto')}
                        </span>
                      ) : (
                        <span className="text-muted">{t('documentos.leyendo')}</span>
                      )}
                    </td>
                    <td className="oculto-movil">
                      {meta?.anosExperiencia !== undefined ? t('comun.anos', { n: meta.anosExperiencia }) : '—'}
                    </td>
                    <td className="oculto-movil">{formatearTamano(archivo.tamano)}</td>
                    <td className="oculto-movil">{formatearFecha(archivo.creadoEn)}</td>
                    <td className="text-end no-imprimir">
                      <div className="ficha-acciones ficha-acciones-compactas">
                        <button
                          type="button"
                          className="boton boton-secundario boton-sm"
                          onClick={() => setArchivoTexto(archivo)}
                        >
                          <i className="bi bi-file-text" aria-hidden="true" /> {t('documentos.texto')}
                        </button>
                        {onAbrirArchivo && (
                          <>
                            <button
                              type="button"
                              className="boton boton-secundario boton-sm"
                              onClick={() => onAbrirArchivo(archivo, 'preview')}
                            >
                              <i className="bi bi-eye" aria-hidden="true" /> {t('documentos.ver')}
                            </button>
                            <button
                              type="button"
                              className="boton boton-secundario boton-sm"
                              onClick={() => onAbrirArchivo(archivo, 'download')}
                            >
                              <i className="bi bi-download" aria-hidden="true" /> {t('documentos.descargar')}
                            </button>
                          </>
                        )}
                        {!soloLectura && (
                          <button
                            type="button"
                            className="boton boton-secundario boton-sm"
                            onClick={() => reprocesar(archivo)}
                            disabled={reprocesandoId === archivo.id}
                          >
                            {reprocesandoId === archivo.id ? (
                              <>
                                <span className="spinner-border spinner-border-sm" aria-hidden="true" /> {t('documentos.procesando')}
                              </>
                            ) : (
                              <>
                                <i className="bi bi-arrow-repeat" aria-hidden="true" /> {t('documentos.reprocesar')}
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {archivos.some((archivo) => (metadatos[archivo.id]?.palabrasClave ?? []).length > 0) && (
        <div className="documento-palabras-clave">
          <small>{t('documentos.palabras')}</small>
          <div className="analisis-ia-chips">
            {archivos.flatMap((archivo) =>
              (metadatos[archivo.id]?.palabrasClave ?? []).map((palabra) => (
                <span className="chip chip-ok" key={`${archivo.id}-${palabra}`}>
                  {palabra}
                </span>
              )),
            )}
          </div>
        </div>
      )}

      {archivoTexto && (
        <ModalTextoDocumento
          candidatoId={candidato.id}
          archivo={archivoTexto}
          puedeEvaluar={puedeEvaluar}
          onCerrar={() => setArchivoTexto(null)}
          onReprocesado={() => {
            cargarMetadatos();
            onActualizado?.();
          }}
        />
      )}
    </section>
  );
}
