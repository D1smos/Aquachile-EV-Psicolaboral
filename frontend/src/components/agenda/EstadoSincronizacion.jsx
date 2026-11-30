import { useState } from 'react';
import { useToast } from '../../context/ToastContext.jsx';
import { useIdioma } from '../../context/IdiomaContext.jsx';
import {
  desconectarGoogle,
  obtenerUrlConexionGoogle,
} from '../../services/calendario.js';

export default function EstadoSincronizacion({ estado, puedeGestionar, onActualizar }) {
  const { mostrarToast } = useToast();
  const { t } = useIdioma();
  const [procesando, setProcesando] = useState(false);

  const conectar = async () => {
    setProcesando(true);
    try {
      const datos = await obtenerUrlConexionGoogle();
      if (datos?.url) {
        window.location.assign(datos.url);
        return;
      }
      mostrarToast(t('agenda.toastNoConexion'), 'error');
    } catch (capturado) {
      mostrarToast(capturado.message, 'error');
    } finally {
      setProcesando(false);
    }
  };

  const desconectar = async () => {
    setProcesando(true);
    try {
      await desconectarGoogle();
      mostrarToast(t('agenda.toastDesconectado'), 'exito');
      await onActualizar?.();
    } catch (capturado) {
      mostrarToast(capturado.message, 'error');
    } finally {
      setProcesando(false);
    }
  };

  const conectado = Boolean(estado?.conectado);
  const configurado = Boolean(estado?.configurado);
  const habilitado = Boolean(estado?.habilitado);

  return (
    <section className="agenda-sync" aria-label={t('agenda.syncAria')}>
      <div className="agenda-sync-icono" aria-hidden="true">
        <i className={`bi ${conectado ? 'bi-calendar2-check-fill' : 'bi-google'}`} />
      </div>
      <div className="agenda-sync-texto">
        <h2>Google Calendar</h2>
        {!habilitado && (
          <p>
            {t('agenda.deshabilitada')}
          </p>
        )}
        {habilitado && !configurado && (
          <p>{t('agenda.faltanCredenciales')}</p>
        )}
        {habilitado && configurado && conectado && (
          <p>
            {t('agenda.conectada')}
          </p>
        )}
        {habilitado && configurado && !conectado && (
          <p>{t('agenda.conectarAyuda')}</p>
        )}
      </div>
      {puedeGestionar && habilitado && configurado && (
        <div className="agenda-sync-acciones">
          {conectado ? (
            <button
              type="button"
              className="boton boton-secundario boton-sm"
              onClick={desconectar}
              disabled={procesando}
            >
              <i className="bi bi-plug" aria-hidden="true" /> {t('agenda.desconectar')}
            </button>
          ) : (
            <button
              type="button"
              className="boton boton-primario boton-sm"
              onClick={conectar}
              disabled={procesando}
            >
              <i className="bi bi-google" aria-hidden="true" /> {t('agenda.conectar')}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
