import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import Footer from '../components/Footer.jsx';
import Sidebar from '../components/Sidebar.jsx';
import TutorialGuiado from '../components/TutorialGuiado.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { claveTutorial } from '../utils/tutorial.js';
import { useIdioma } from '../context/IdiomaContext.jsx';
import './AppLayout.css';

const claseTemaRol = (rol) => {
  if (rol === 'psicologo') {
    return 'tema-rol-evaluador';
  }
  if (rol === 'analista') {
    return 'tema-rol-analista';
  }
  return '';
};

const RUTAS_PRIVADAS = ['/dashboard', '/kanban', '/jefatura', '/documentos', '/agenda', '/candidatos/'];

// Mantiene una única rama del layout para todas las rutas internas, de modo que
// Sidebar y TutorialGuiado no se desmonten al navegar entre módulos.
const esRutaPrivada = (pathname) =>
  RUTAS_PRIVADAS.some((ruta) =>
    pathname === ruta || pathname.startsWith(ruta.endsWith('/') ? ruta : `${ruta}/`));

export default function AppLayout() {
  const { pathname } = useLocation();
  const { usuario } = useAuth();
  const { t } = useIdioma();
  const privada = esRutaPrivada(pathname);
  const temaRol = claseTemaRol(usuario?.rol);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [tutorialAbierto, setTutorialAbierto] = useState(false);
  const abrirMenuLateral = useCallback(() => setMenuAbierto(true), []);
  const cerrarMenuLateral = useCallback(() => setMenuAbierto(false), []);
  const cerrarTutorial = useCallback(() => {
    setTutorialAbierto(false);
    setMenuAbierto(false);
  }, []);

  useEffect(() => {
    if (!privada || !usuario) return;
    try {
      if (!localStorage.getItem(claveTutorial(usuario))) {
        setTutorialAbierto(true);
      }
    } catch {
      /* sin localStorage */
    }
  }, [privada, usuario]);

  useEffect(() => {
    setMenuAbierto(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuAbierto) {
      return undefined;
    }

    const alRedimensionar = () => {
      if (window.innerWidth >= 1024) {
        setMenuAbierto(false);
      }
    };

    const overflowAnterior = document.body.style.overflow;
    const alPresionar = (evento) => {
      if (evento.key === 'Escape') {
        setMenuAbierto(false);
      }
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', alPresionar);
    window.addEventListener('resize', alRedimensionar);

    return () => {
      document.body.style.overflow = overflowAnterior;
      window.removeEventListener('keydown', alPresionar);
      window.removeEventListener('resize', alRedimensionar);
    };
  }, [menuAbierto]);

  if (privada) {
    return (
      <div className={`app-layout app-layout-privado ${temaRol}`}>
        <Sidebar
          abierto={menuAbierto}
          onCerrar={() => setMenuAbierto(false)}
          onAbrirTutorial={() => setTutorialAbierto(true)}
        />

        {menuAbierto && (
          <button
            type="button"
            className="menu-overlay"
            aria-label={t('nav.cerrarMenu')}
            onClick={() => setMenuAbierto(false)}
          />
        )}

        <TutorialGuiado
          abierto={tutorialAbierto}
          alCerrar={cerrarTutorial}
          alAbrirMenuLateral={abrirMenuLateral}
          alCerrarMenuLateral={cerrarMenuLateral}
          usuario={usuario}
        />

        <div className="app-contenido-privado">
          <header className="barra-privada-movil">
            <button
              type="button"
              className="boton-menu-privado"
              aria-label={menuAbierto ? t('nav.cerrarMenu') : t('nav.abrirMenu')}
              aria-controls="menu-lateral"
              aria-expanded={menuAbierto}
              onClick={() => setMenuAbierto((abierto) => !abierto)}
            >
              <i className={`bi ${menuAbierto ? 'bi-x-lg' : 'bi-list'}`} aria-hidden="true" />
            </button>
            <span className="barra-privada-titulo">{t('comun.panelGestion')}</span>
          </header>

          <main className="layout-main contenido-privado animar-entrada">
            <Outlet />
          </main>

          <Footer compacto />
        </div>
      </div>
    );
  }

  return (
    <div className="app-layout">
      <Navbar />
      <main key={pathname} className="layout-main animar-entrada">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
