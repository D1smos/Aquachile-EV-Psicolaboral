import { Link } from 'react-router-dom';
import { useIdioma } from '../../context/IdiomaContext.jsx';

export default function Privacidad() {
  const { t } = useIdioma();

  return (
    <div className="pagina-legal">
      <section className="hero-postulacion hero-legal">
        <div className="contenedor">
          <span className="hero-etiqueta">{t('privacidad.etiqueta')}</span>
          <h1>{t('privacidad.titulo')}</h1>
          <p>{t('privacidad.bajada')}</p>
        </div>
      </section>

      <section className="contenedor seccion-legal">
        <article className="legal-panel">
          <p className="legal-fecha">{t('privacidad.actualizacion')}</p>

          <h2>{t('privacidad.h1')}</h2>
          <p>
            {t('privacidad.p1Pre')}{' '}
            <a href="mailto:reclutamiento@aquachile.cl">reclutamiento@aquachile.cl</a>
            {t('privacidad.p1Post')}
          </p>

          <h2>{t('privacidad.h2')}</h2>
          <p>{t('privacidad.p2')}</p>
          <ul>
            <li>{t('privacidad.l1')}</li>
            <li>{t('privacidad.l2')}</li>
            <li>{t('privacidad.l3')}</li>
            <li>{t('privacidad.l4')}</li>
          </ul>

          <h2>{t('privacidad.h3')}</h2>
          <p>{t('privacidad.p3')}</p>

          <h2>{t('privacidad.h4')}</h2>
          <p>{t('privacidad.p4')}</p>

          <h2>{t('privacidad.h5')}</h2>
          <p>{t('privacidad.p5')}</p>

          <h2>{t('privacidad.h6')}</h2>
          <p>{t('privacidad.p6')}</p>

          <h2>{t('privacidad.h7')}</h2>
          <p>{t('privacidad.p7')}</p>

          <h2>{t('privacidad.h8')}</h2>
          <p>
            {t('privacidad.p8Pre')}{' '}
            <a href="mailto:reclutamiento@aquachile.cl">reclutamiento@aquachile.cl</a>
            {t('privacidad.p8Post')}
          </p>

          <h2>{t('privacidad.h9')}</h2>
          <p>{t('privacidad.p9')}</p>

          <h2>{t('privacidad.h10')}</h2>
          <p>{t('privacidad.p10')}</p>

          <h2>{t('privacidad.h11')}</h2>
          <p>{t('privacidad.p11')}</p>

          <div className="legal-acciones">
            <Link to="/postulacion" className="boton boton-primario">
              {t('privacidad.volver')}
            </Link>
            <Link to="/consulta" className="boton boton-secundario">
              {t('privacidad.consultar')}
            </Link>
          </div>
        </article>
      </section>
    </div>
  );
}
