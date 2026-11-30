import { Link } from 'react-router-dom';
import { useIdioma } from '../context/IdiomaContext.jsx';
import Marca from './Marca.jsx';

export default function Footer({ compacto = false }) {
  const { t } = useIdioma();
  const anio = new Date().getFullYear();

  if (compacto) {
    return (
      <footer className="pie-pagina pie-compacto">
        <div className="contenedor pie-interno">
          <p className="pie-legal">
            © {anio} AquaChile ·{' '}
            <Link to="/privacidad" className="enlace-pie">
              {t('footer.privacidad')}
            </Link>
          </p>
        </div>
      </footer>
    );
  }

  return (
    <footer className="pie-pagina">
      <div className="contenedor pie-interno">
        <Marca compacta />
        <p className="pie-texto">{t('footer.texto')}</p>
        <p className="pie-legal">
          {t('footer.derechos', { anio })} ·{' '}
          <Link to="/privacidad" className="enlace-pie">
            {t('footer.privacidad')}
          </Link>
        </p>
      </div>
    </footer>
  );
}
