import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useIdioma } from '../context/IdiomaContext.jsx';
import Marca from './Marca.jsx';
import SelectorIdioma from './SelectorIdioma.jsx';

export default function Navbar() {
  const { usuario, cerrarSesion } = useAuth();
  const { t } = useIdioma();
  const ubicacion = useLocation();
  const [menuAbierto, setMenuAbierto] = useState(false);

  useEffect(() => {
    setMenuAbierto(false);
  }, [ubicacion.pathname]);

  const cerrarMenu = () => setMenuAbierto(false);

  return (
    <header className="barra-nav">
      <div className="contenedor barra-nav-interna">
        <Link to="/" className="enlace-marca" onClick={cerrarMenu}>
          <Marca />
        </Link>

        <button
          type="button"
          className="boton-menu"
          aria-label={menuAbierto ? t('nav.cerrarMenu') : t('nav.abrirMenu')}
          aria-expanded={menuAbierto}
          onClick={() => setMenuAbierto((abierto) => !abierto)}
        >
          <span />
          <span />
          <span />
        </button>

        <nav className={`navegacion ${menuAbierto ? 'navegacion-abierta' : ''}`}>
          <NavLink to="/" end className="enlace-nav" onClick={cerrarMenu}>
            {t('nav.inicio')}
          </NavLink>
          <NavLink to="/ofertas" className="enlace-nav" onClick={cerrarMenu}>
            {t('nav.ofertas')}
          </NavLink>
          <NavLink to="/postulacion" className="enlace-nav" onClick={cerrarMenu}>
            {t('nav.postulacion')}
          </NavLink>
          <NavLink to="/consulta" className="enlace-nav" onClick={cerrarMenu}>
            {t('nav.consulta')}
          </NavLink>

          {usuario ? (
            <>
              <NavLink to="/dashboard" className="enlace-nav" onClick={cerrarMenu}>
                {t('nav.dashboard')}
              </NavLink>
              <NavLink to="/documentos" className="enlace-nav" onClick={cerrarMenu}>
                {t('nav.documentos')}
              </NavLink>
              <button
                type="button"
                className="boton boton-secundario boton-sm"
                onClick={() => {
                  cerrarMenu();
                  cerrarSesion();
                }}
              >
                {t('nav.cerrarSesion')}
              </button>
            </>
          ) : (
            <NavLink to="/login" className="boton boton-primario boton-sm" onClick={cerrarMenu}>
              {t('nav.iniciarSesion')}
            </NavLink>
          )}

          <SelectorIdioma />
        </nav>
      </div>
    </header>
  );
}
