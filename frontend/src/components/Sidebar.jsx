import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useIdioma } from '../context/IdiomaContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Marca from './Marca.jsx';
import SelectorIdioma from './SelectorIdioma.jsx';

const SECCIONES = [
  { id: 'resumen', clave: 'nav.resumen', icono: 'bi-grid-1x2-fill' },
  { id: 'metricas', clave: 'nav.metricas', icono: 'bi-bar-chart-line-fill' },
  { id: 'candidatos', clave: 'nav.candidatos', icono: 'bi-people-fill' },
];

const inicialesDe = (nombre) =>
  String(nombre ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0])
    .join('')
    .toUpperCase() || 'AC';

export default function Sidebar({ abierto = false, onCerrar, onAbrirTutorial }) {
  const { usuario, cerrarSesion } = useAuth();
  const { t, traducirRol } = useIdioma();
  const { mostrarToast } = useToast();
  const navegar = useNavigate();
  const { pathname, hash } = useLocation();
  const [activa, setActiva] = useState('resumen');

  const rol = traducirRol(usuario?.rol);
  const esAnalista = usuario?.rol === 'analista';
  const esJefatura = usuario?.rol === 'jefatura';
  const puedeVerJefatura = usuario?.rol === 'jefatura' || usuario?.rol === 'analista';
  const enDashboard = pathname.startsWith('/dashboard');
  const seccionActiva = pathname.startsWith('/candidatos/')
    ? 'candidatos'
    : enDashboard
      ? activa
      : null;

  useEffect(() => {
    if (!enDashboard) {
      return undefined;
    }

    const actualizar = () => {
      const metricas = document.getElementById('metricas');
      const candidatos = document.getElementById('candidatos');
      if (!metricas && !candidatos) {
        return;
      }

      const limite = window.scrollY + Math.min(96, window.innerHeight * 0.12);
      const inicioDe = (elemento) => elemento.getBoundingClientRect().top + window.scrollY;

      if (candidatos && limite >= inicioDe(candidatos) - 24) {
        setActiva('candidatos');
      } else if (metricas && limite >= inicioDe(metricas) - 24) {
        setActiva('metricas');
      } else {
        setActiva('resumen');
      }
    };

    actualizar();
    window.addEventListener('scroll', actualizar, { passive: true });
    window.addEventListener('resize', actualizar);

    const panel = document.querySelector('.pagina-dashboard');
    const observador = panel ? new MutationObserver(actualizar) : null;
    observador?.observe(panel, { childList: true, subtree: true });

    return () => {
      window.removeEventListener('scroll', actualizar);
      window.removeEventListener('resize', actualizar);
      observador?.disconnect();
    };
  }, [enDashboard]);

  useEffect(() => {
    if (!enDashboard) {
      return;
    }
    const destino = hash.replace('#', '');
    if (!destino) {
      setActiva('resumen');
      return;
    }
    setActiva(destino);
    window.requestAnimationFrame(() => {
      document.getElementById(destino)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, [enDashboard, hash]);

  const irASeccion = (id) => {
    onCerrar?.();

    if (!enDashboard) {
      navegar(`/dashboard#${id}`);
      return;
    }

    setActiva(id);
    navegar({ pathname: '/dashboard', hash: id === 'resumen' ? '' : id }, { replace: true });

    if (id === 'resumen') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    window.requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const salir = () => {
    cerrarSesion();
    mostrarToast(t('nav.sesionCerrada'), 'info');
    onCerrar?.();
    navegar('/login', { replace: true });
  };

  return (
    <aside
      id="menu-lateral"
      className={`menu-lateral${abierto ? ' menu-lateral-abierto' : ''}`}
      aria-label={t('nav.ariaMenu')}
    >
      <div className="menu-cabecera">
        <Link to="/dashboard" className="menu-marca" onClick={onCerrar}>
          <Marca />
        </Link>
        <button
          type="button"
          className="menu-cerrar"
          aria-label={t('nav.cerrarMenu')}
          onClick={onCerrar}
        >
          <i className="bi bi-x-lg" aria-hidden="true" />
        </button>
      </div>

      <p className="menu-etiqueta">{t('nav.panelInterno')}</p>

      <div className="menu-idioma" data-tour="selector-idioma">
        <SelectorIdioma />
      </div>

      {!esJefatura && (
        <nav className="menu-nav" aria-label={t('nav.seccionesPanel')} data-tour="nav-dashboard">
          {SECCIONES.map((seccion) => (
            <button
              key={seccion.id}
              type="button"
              className={`menu-enlace${seccionActiva === seccion.id ? ' activo' : ''}`}
              aria-current={seccionActiva === seccion.id ? 'true' : undefined}
              onClick={() => irASeccion(seccion.id)}
            >
              <i className={`bi ${seccion.icono}`} aria-hidden="true" />
              <span>{t(seccion.clave)}</span>
            </button>
          ))}
        </nav>
      )}

      <div className="menu-secundario">
        <button
          type="button"
          className="menu-enlace menu-enlace-suave"
          data-tour="btn-tutorial"
          onClick={() => {
            onCerrar?.();
            onAbrirTutorial?.();
          }}
        >
          <i className="bi bi-question-circle" aria-hidden="true" />
          <span>{t('nav.tutorial')}</span>
        </button>
        {puedeVerJefatura && (
          <NavLink
            to="/jefatura"
            data-tour="nav-jefatura"
            className={({ isActive }) => `menu-enlace menu-enlace-suave${isActive ? ' activo' : ''}`}
            onClick={onCerrar}
          >
            <i className="bi bi-speedometer2" aria-hidden="true" />
            <span>{t('nav.panelJefatura')}</span>
          </NavLink>
        )}
        <NavLink
          to="/kanban"
          data-tour="nav-kanban"
          className={({ isActive }) => `menu-enlace menu-enlace-suave${isActive ? ' activo' : ''}`}
          onClick={onCerrar}
        >
          <i className="bi bi-kanban" aria-hidden="true" />
          <span>{t('nav.kanban')}</span>
        </NavLink>
        {esAnalista && (
          <button
            type="button"
            data-tour="nav-ofertas"
            className={`menu-enlace menu-enlace-suave${hash === '#ofertas-admin' ? ' activo' : ''}`}
            aria-current={hash === '#ofertas-admin' ? 'true' : undefined}
            onClick={() => irASeccion('ofertas-admin')}
          >
            <i className="bi bi-briefcase-fill" aria-hidden="true" />
            <span>{t('nav.ofertas')}</span>
          </button>
        )}
        {!esJefatura && (
          <>
            <NavLink
              to="/agenda"
              data-tour="nav-agenda"
              className={({ isActive }) => `menu-enlace menu-enlace-suave${isActive ? ' activo' : ''}`}
              onClick={onCerrar}
            >
              <i className="bi bi-calendar2-week" aria-hidden="true" />
              <span>{t('nav.agenda')}</span>
            </NavLink>
            <NavLink
              to="/documentos"
              data-tour="nav-documentos"
              className={({ isActive }) => `menu-enlace menu-enlace-suave${isActive ? ' activo' : ''}`}
              onClick={onCerrar}
            >
              <i className="bi bi-folder2-open" aria-hidden="true" />
              <span>{t('nav.documentos')}</span>
            </NavLink>
          </>
        )}
        <Link to="/" className="menu-enlace menu-enlace-suave" onClick={onCerrar}>
          <i className="bi bi-globe2" aria-hidden="true" />
          <span>{t('nav.sitioPublico')}</span>
          <i className="bi bi-box-arrow-up-right menu-externo" aria-hidden="true" />
        </Link>
      </div>

      <div className="menu-pie">
        <div className="menu-usuario">
          <span className="menu-avatar" aria-hidden="true">
            {inicialesDe(usuario?.nombre)}
          </span>
          <div className="menu-usuario-datos">
            <strong>{usuario?.nombre ?? t('nav.usuario')}</strong>
            <small title={usuario?.email}>
              {rol}
              {esJefatura ? ` · ${t('nav.soloLectura')}` : ''} · {usuario?.email}
            </small>
          </div>
        </div>
        <button type="button" className="menu-salir" onClick={salir}>
          <i className="bi bi-box-arrow-right" aria-hidden="true" />
          <span>{t('nav.cerrarSesion')}</span>
        </button>
      </div>
    </aside>
  );
}
