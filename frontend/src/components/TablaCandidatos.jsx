import { useEffect, useRef, useState } from 'react';
import EstadoBadge from './EstadoBadge.jsx';
import { useIdioma } from '../context/IdiomaContext.jsx';
import { formatearFecha, formatearPorcentaje } from '../utils/evaluacionUtils.js';
import { palabrasClaveDeCandidato } from '../utils/candidatos.js';

function Vacio({ hayFiltros, onLimpiar }) {
  const { t } = useIdioma();
  return (
    <tr>
      <td colSpan={6} className="celda-vacia">
        <i className="bi bi-inbox" aria-hidden="true" />
        <p>{hayFiltros ? t('tabla.sinFiltros') : t('tabla.sinPostulaciones')}</p>
        {hayFiltros && (
          <button type="button" className="boton boton-secundario boton-sm" onClick={onLimpiar}>
            {t('tabla.limpiarFiltros')}
          </button>
        )}
      </td>
    </tr>
  );
}

export default function TablaCandidatos({ candidatos, hayFiltros, onLimpiar, onEvaluar, onHistorial, onEditar, onInforme, onEliminar, onFicha, puedeEvaluar }) {
  const { t, traducirIdoneidad } = useIdioma();
  const [confirmando, setConfirmando] = useState(null);
  const temporizador = useRef(null);

  useEffect(() => () => {
    if (temporizador.current) {
      clearTimeout(temporizador.current);
    }
  }, []);

  const pedirConfirmacion = (candidato) => {
    if (confirmando === candidato.id) {
      if (temporizador.current) {
        clearTimeout(temporizador.current);
      }
      setConfirmando(null);
      onEliminar(candidato);
      return;
    }
    setConfirmando(candidato.id);
    if (temporizador.current) {
      clearTimeout(temporizador.current);
    }
    temporizador.current = setTimeout(() => setConfirmando(null), 4000);
  };
  return (
    <div className="tabla-contenedor">
      <table className="tabla-aqua">
        <thead>
          <tr>
            <th scope="col">{t('tabla.candidato')}</th>
            <th scope="col" className="oculto-movil">
              {t('tabla.cargo')}
            </th>
            <th scope="col" className="oculto-movil">
              {t('tabla.postulacion')}
            </th>
            <th scope="col">{t('tabla.estado')}</th>
            <th scope="col">{t('tabla.evaluacion')}</th>
            <th scope="col" className="text-end">
              {t('tabla.acciones')}
            </th>
          </tr>
        </thead>
        <tbody>
          {candidatos.length === 0 ? (
            <Vacio hayFiltros={hayFiltros} onLimpiar={onLimpiar} />
          ) : (
            candidatos.map((candidato) => {
              const palabrasClave = palabrasClaveDeCandidato(candidato);
              return (
              <tr key={candidato.id}>
                <td>
                  <div className="candidato-celda">
                    <strong>{candidato.nombre}</strong>
                    <small>
                      {candidato.rut} · {candidato.correo}
                    </small>
                    <small className="candidato-experiencia">
                      <i className="bi bi-briefcase" aria-hidden="true" />{' '}
                      {t('tabla.experiencia', { n: Number(candidato.aniosExperiencia) || 0 })}
                    </small>
                    {palabrasClave.length > 0 && (
                      <div className="analisis-ia-chips">
                        {palabrasClave.map((palabra) => (
                          <span className="chip chip-ok" key={palabra}>
                            {palabra}
                          </span>
                        ))}
                      </div>
                    )}
                    <small className="d-md-none">
                      {candidato.cargo} · {formatearFecha(candidato.fechaPostulacion)}
                    </small>
                  </div>
                </td>
                <td className="oculto-movil">
                  <span>{candidato.cargo}</span>
                  <small className="bloque">{candidato.familiaCargo}</small>
                </td>
                <td className="oculto-movil">{formatearFecha(candidato.fechaPostulacion)}</td>
                <td>
                  <EstadoBadge estado={candidato.estado} />
                </td>
                <td>
                  {Number.isFinite(candidato.puntaje) ? (
                    <div className="evaluacion-celda">
                      <span className="puntaje-valor">{formatearPorcentaje(candidato.puntaje)}</span>
                      <span className="puntaje-barra" aria-hidden="true">
                        <span
                          className="puntaje-barra-relleno"
                          style={{ width: `${Math.min(candidato.puntaje, 100)}%` }}
                        />
                      </span>
                      <small>{traducirIdoneidad(candidato.idoneidad)}</small>
                    </div>
                  ) : (
                    <span className="sin-evaluacion">{t('comun.sinEvaluar')}</span>
                  )}
                </td>
                <td>
                  <div className="acciones-tabla">
                    {puedeEvaluar && (
                      <button
                        type="button"
                        className="boton boton-primario boton-sm"
                        onClick={() => onEvaluar(candidato)}
                        title={t('tabla.evaluarTitulo')}
                      >
                        <i className="bi bi-clipboard2-check" aria-hidden="true" />
                        <span className="oculto-movil">{t('tabla.evaluar')}</span>
                      </button>
                    )}
                    {puedeEvaluar && (
                      <button
                        type="button"
                        className="boton boton-secundario boton-sm boton-accion"
                        onClick={() => onEditar(candidato)}
                        title={t('tabla.editarTitulo')}
                        aria-label={t('tabla.editarTitulo')}
                      >
                        <i className="bi bi-pencil" aria-hidden="true" />
                        <span className="accion-etiqueta">{t('tabla.editar')}</span>
                      </button>
                    )}
                    {onFicha && (
                      <button
                        type="button"
                        className="boton boton-secundario boton-sm boton-accion"
                        onClick={() => onFicha(candidato)}
                        title={t('tabla.fichaTitulo')}
                        aria-label={t('tabla.abrirFicha')}
                      >
                        <i className="bi bi-person-vcard" aria-hidden="true" />
                        <span className="accion-etiqueta">{t('tabla.ficha')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="boton boton-secundario boton-sm boton-accion"
                      onClick={() => onHistorial(candidato)}
                      title={t('tabla.historialTitulo')}
                      aria-label={t('tabla.historialTitulo')}
                    >
                      <i className="bi bi-clock-history" aria-hidden="true" />
                      <span className="accion-etiqueta">{t('tabla.historial')}</span>
                    </button>
                    <button
                      type="button"
                      className="boton boton-secundario boton-sm boton-accion"
                      onClick={() => onInforme(candidato)}
                      title={t('tabla.pdfTitulo')}
                      aria-label={t('tabla.pdfTitulo')}
                    >
                      <i className="bi bi-file-earmark-pdf" aria-hidden="true" />
                      <span className="accion-etiqueta">PDF</span>
                    </button>
                    {puedeEvaluar && (
                      <>
                        <span className="acciones-divisor" aria-hidden="true" />
                        <button
                          type="button"
                          className={`boton boton-peligro boton-sm boton-accion ${confirmando === candidato.id ? 'boton-confirmar' : ''}`}
                          onClick={() => pedirConfirmacion(candidato)}
                          title={confirmando === candidato.id ? t('tabla.confirmarEliminar') : t('tabla.eliminarTitulo')}
                          aria-label={confirmando === candidato.id ? t('tabla.confirmarEliminar') : t('tabla.eliminarTitulo')}
                        >
                          <i className="bi bi-trash" aria-hidden="true" />
                          <span className="accion-etiqueta">
                            {confirmando === candidato.id ? t('tabla.confirmar') : t('tabla.eliminar')}
                          </span>
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
