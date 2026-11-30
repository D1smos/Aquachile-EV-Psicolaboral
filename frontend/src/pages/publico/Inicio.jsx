import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import EstadoBadge from '../../components/EstadoBadge.jsx';
import { useIdioma } from '../../context/IdiomaContext.jsx';
import { api } from '../../services/api.js';

const CLAVE_SEGUIMIENTO = 'aquachile_ultima_postulacion';

const PASOS = [
  {
    numero: '01',
    icono: 'bi-pencil-square',
    claveTitulo: 'inicio.paso1Titulo',
    claveDetalle: 'inicio.paso1Detalle',
  },
  {
    numero: '02',
    icono: 'bi-clipboard2-check',
    claveTitulo: 'inicio.paso2Titulo',
    claveDetalle: 'inicio.paso2Detalle',
  },
  {
    numero: '03',
    icono: 'bi-patch-check',
    claveTitulo: 'inicio.paso3Titulo',
    claveDetalle: 'inicio.paso3Detalle',
  },
];

const leerSeguimientoLocal = () => {
  try {
    const guardado = localStorage.getItem(CLAVE_SEGUIMIENTO);
    return guardado ? JSON.parse(guardado) : null;
  } catch {
    return null;
  }
};

const calcularEtapa = (estado) => {
  if (!estado) {
    return 0;
  }
  if (estado === 'Pendiente') {
    return 1;
  }
  if (estado === 'En Proceso') {
    return 2;
  }
  return 3;
};

export default function Inicio() {
  const { t } = useIdioma();
  const [seguimiento, setSeguimiento] = useState(leerSeguimientoLocal);

  useEffect(() => {
    const actual = leerSeguimientoLocal();
    if (!actual?.folio || !actual?.rut) {
      return undefined;
    }

    let activo = true;
    api
      .post('/postulaciones/consulta', { folio: actual.folio, rut: actual.rut })
      .then((datos) => {
        const remoto = datos?.candidato ?? datos?.postulacion;
        if (activo && remoto) {
          const actualizado = { ...actual, ...remoto };
          setSeguimiento(actualizado);
          try {
            localStorage.setItem(CLAVE_SEGUIMIENTO, JSON.stringify(actualizado));
          } catch {
            // Ignorar error de almacenamiento
          }
        }
      })
      .catch((error) => {
        if (activo && error?.codigo === 404) {
          setSeguimiento(null);
          try {
            localStorage.removeItem(CLAVE_SEGUIMIENTO);
          } catch {
            // Ignorar error de almacenamiento
          }
        }
      });

    return () => {
      activo = false;
    };
  }, []);

  const etapa = calcularEtapa(seguimiento?.estado);
  const clasePaso1 = etapa > 1 ? 'completado' : etapa === 1 ? 'activo' : '';
  const clasePaso2 = etapa > 2 ? 'completado' : etapa === 2 ? 'activo' : '';
  const clasePaso3 = etapa === 3 ? 'completado' : '';

  return (
    <div className="pagina-inicio">
      <section className="hero-postulacion hero-inicio">
        <div className="contenedor hero-inicio-grid">
          <div className="hero-inicio-copia">
            <span className="hero-etiqueta">
              <span className="hero-etiqueta-punto" aria-hidden="true" />
              {t('inicio.etiqueta')}
            </span>
            <h1>
              {t('inicio.titulo1')}
              <br />
              <span>{t('inicio.titulo2')}</span>
            </h1>
            <p className="hero-inicio-bajada">{t('inicio.bajada')}</p>
            <div className="hero-inicio-acciones">
              <Link to="/postulacion" className="boton boton-primario boton-lg">
                {t('inicio.comenzar')}
                <i className="bi bi-arrow-right" aria-hidden="true" />
              </Link>
              <Link to="/login" className="boton boton-secundario boton-lg">
                <i className="bi bi-shield-check" aria-hidden="true" />
                {t('inicio.acceso')}
              </Link>
            </div>
            <Link to="/consulta" className="enlace-consulta-hero">
              {t('inicio.yaPostulaste')}
              <i className="bi bi-arrow-right" aria-hidden="true" />
            </Link>
          </div>

          <div className="hero-panel">
            <div className="hero-panel-cabecera">
              <div>
                <span className="hero-panel-eyebrow">{t('inicio.seguimiento')}</span>
                <strong>{seguimiento ? seguimiento.nombre : t('inicio.tuPostulacion')}</strong>
                <small>
                  {seguimiento
                    ? t('inicio.folioCargo', {
                        folio: seguimiento.folio,
                        cargo: seguimiento.cargo,
                      })
                    : t('inicio.sinEnviar')}
                </small>
              </div>
              {seguimiento ? (
                <EstadoBadge estado={seguimiento.estado} />
              ) : (
                <span className="estado-badge estado-pendiente">{t('inicio.sinIniciar')}</span>
              )}
            </div>
            <ol className="hero-panel-pasos">
              <li className={clasePaso1}>
                <span className="hero-panel-marca">
                  {etapa > 1 ? <i className="bi bi-check2" /> : '1'}
                </span>
                <div>
                  <strong>{t('inicio.paso1')}</strong>
                  <small>
                    {etapa >= 1 ? t('inicio.paso1Hecho') : t('inicio.paso1Pendiente')}
                  </small>
                </div>
              </li>
              <li className={clasePaso2}>
                <span className="hero-panel-marca">
                  {etapa > 2 ? <i className="bi bi-check2" /> : '2'}
                </span>
                <div>
                  <strong>{t('inicio.paso2')}</strong>
                  <small>
                    {etapa === 2
                      ? t('inicio.paso2Activa')
                      : etapa > 2
                        ? t('inicio.paso2Hecha')
                        : t('inicio.paso2Pendiente')}
                  </small>
                </div>
              </li>
              <li className={clasePaso3}>
                <span className="hero-panel-marca">
                  {etapa === 3 ? <i className="bi bi-check2" /> : '3'}
                </span>
                <div>
                  <strong>{t('inicio.paso3')}</strong>
                  <small>
                    {etapa === 3
                      ? t('inicio.paso3Hecha', { estado: seguimiento.estado })
                      : t('inicio.paso3Pendiente')}
                  </small>
                </div>
              </li>
            </ol>
            <div className="hero-panel-pie">
              <i className="bi bi-shield-check" />
              {t('inicio.confidencial')}
              <span>{t('inicio.etapa', { n: etapa })}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="contenedor seccion-proceso" aria-labelledby="titulo-proceso">
        <div className="seccion-proceso-panel">
          <div className="seccion-proceso-encabezado">
            <span className="seccion-eyebrow">{t('inicio.comoFunciona')}</span>
            <h2 id="titulo-proceso">{t('inicio.tresPasos')}</h2>
            <p>{t('inicio.procesoDetalle')}</p>
          </div>
          <ol className="rejilla-proceso">
            {PASOS.map((paso) => (
              <li key={paso.numero} className="paso-proceso">
                <div className="paso-proceso-cabecera">
                  <span className="paso-proceso-numero">{paso.numero}</span>
                  <i className={`bi ${paso.icono}`} aria-hidden="true" />
                </div>
                <h3>{t(paso.claveTitulo)}</h3>
                <p>{t(paso.claveDetalle)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="contenedor cierre-inicio">
        <div className="cierre-inicio-panel">
          <div>
            <span className="seccion-eyebrow">{t('inicio.cierreEtiqueta')}</span>
            <h2>{t('inicio.cierreTitulo')}</h2>
            <p>{t('inicio.cierreTexto')}</p>
          </div>
          <Link to="/postulacion" className="boton boton-primario boton-lg">
            {t('inicio.comenzar')}
            <i className="bi bi-arrow-right" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
