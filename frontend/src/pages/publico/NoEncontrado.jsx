import { Link } from 'react-router-dom';
import { useIdioma } from '../../context/IdiomaContext.jsx';

export default function NoEncontrado() {
  const { t } = useIdioma();

  return (
    <div className="pagina-postulacion">
      <section className="hero-postulacion pagina-no-encontrada">
        <span className="hero-etiqueta">{t('noEncontrado.etiqueta')}</span>
        <h1>{t('noEncontrado.titulo')}</h1>
        <p>{t('noEncontrado.texto')}</p>
        <div className="cabecera-dashboard-acciones">
          <Link to="/" className="boton boton-primario boton-lg">
            <i className="bi bi-house" aria-hidden="true" /> {t('noEncontrado.inicio')}
          </Link>
          <Link to="/postulacion" className="boton boton-secundario boton-lg">
            <i className="bi bi-arrow-right" aria-hidden="true" /> {t('noEncontrado.postular')}
          </Link>
        </div>
      </section>
    </div>
  );
}
