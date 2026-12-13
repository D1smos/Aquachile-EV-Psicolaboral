import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useIdioma } from '../context/IdiomaContext.jsx';

export const claveTutorial = (usuario) =>
  `aquachile_tutorial_visto_${String(usuario?.email || usuario?.rol || 'usuario')
    .toLowerCase()
    .replace(/[^a-z0-9@._-]+/g, '_')}`;

function pasosPorRol(rol, t) {
  const base = {
    analista: [
      { id: 'bienvenida', selector: '[data-tour="nav-dashboard"]', ruta: '/dashboard', titulo: t('tutorial.analista.1.titulo'), texto: t('tutorial.analista.1.texto'), accion: t('tutorial.accion.panel') },
      { id: 'ofertas', selector: '[data-tour="nav-ofertas"]', ruta: '/dashboard', titulo: t('tutorial.analista.2.titulo'), texto: t('tutorial.analista.2.texto'), accion: t('tutorial.accion.ofertas') },
      { id: 'kanban', selector: '[data-tour="nav-kanban"]', ruta: '/kanban', titulo: t('tutorial.analista.3.titulo'), texto: t('tutorial.analista.3.texto'), accion: t('tutorial.accion.kanban') },
      { id: 'jefatura', selector: '[data-tour="nav-jefatura"]', ruta: '/jefatura', titulo: t('tutorial.analista.4.titulo'), texto: t('tutorial.analista.4.texto'), accion: t('tutorial.accion.jefatura') },
    ],
    jefatura: [
      { id: 'bienvenida', selector: '[data-tour="nav-jefatura"]', ruta: '/jefatura', titulo: t('tutorial.jefatura.1.titulo'), texto: t('tutorial.jefatura.1.texto'), accion: t('tutorial.accion.jefatura') },
      { id: 'kanban', selector: '[data-tour="nav-kanban"]', ruta: '/kanban', titulo: t('tutorial.jefatura.2.titulo'), texto: t('tutorial.jefatura.2.texto'), accion: t('tutorial.accion.kanban') },
      { id: 'agenda', selector: '[data-tour="btn-tutorial"]', ruta: '/agenda', titulo: t('tutorial.jefatura.3.titulo'), texto: t('tutorial.jefatura.3.texto'), accion: t('tutorial.accion.agenda') },
    ],
    evaluador: [
      { id: 'bienvenida', selector: '[data-tour="nav-dashboard"]', ruta: '/dashboard', titulo: t('tutorial.evaluador.1.titulo'), texto: t('tutorial.evaluador.1.texto'), accion: t('tutorial.accion.panel') },
      { id: 'agenda', selector: '[data-tour="nav-agenda"]', ruta: '/agenda', titulo: t('tutorial.evaluador.2.titulo'), texto: t('tutorial.evaluador.2.texto'), accion: t('tutorial.accion.agenda') },
      { id: 'documentos', selector: '[data-tour="nav-documentos"]', ruta: '/documentos', titulo: t('tutorial.evaluador.3.titulo'), texto: t('tutorial.evaluador.3.texto'), accion: t('tutorial.accion.documentos') },
      { id: 'kanban', selector: '[data-tour="nav-kanban"]', ruta: '/kanban', titulo: t('tutorial.evaluador.4.titulo'), texto: t('tutorial.evaluador.4.texto'), accion: t('tutorial.accion.kanban') },
    ],
  };
  const lista = base[rol] || base.evaluador;
  return lista.map((p) => ({ ...p, roles: [rol || 'evaluador'] }));
}

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export default function TutorialGuiado({ abierto, alCerrar, usuario: usuarioProp }) {
  const { t } = useIdioma();
  const auth = useAuth();
  const usuario = usuarioProp ?? auth?.usuario;
  const navigate = useNavigate();
  const location = useLocation();
  const [indice, setIndice] = useState(0);
  const [rect, setRect] = useState(null);
  const [listo, setListo] = useState(false);
  const cardRef = useRef(null);

  const pasos = useMemo(() => pasosPorRol(usuario?.rol, t), [usuario?.rol, t]);
  const total = pasos.length;
  const paso = pasos[Math.min(indice, total - 1)] || pasos[0];
  const progreso = Math.round(((Math.min(indice, total - 1) + 1) / Math.max(total, 1)) * 100);

  const medir = useCallback(() => {
    if (!abierto || !paso?.selector) { setRect(null); setListo(true); return; }
    const el = document.querySelector(paso.selector);
    if (!el) { setRect(null); setListo(true); return; }
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) { setRect(null); setListo(true); return; }
    setRect({ top: r.top - 8, left: r.left - 8, width: r.width + 16, height: r.height + 16 });
    setListo(true);
  }, [abierto, paso]);

  useEffect(() => { if (abierto) { setIndice(0); setListo(false); } }, [abierto]);

  useEffect(() => {
    if (!abierto || !paso) return;
    setListo(false);
    if (paso.ruta && location.pathname !== paso.ruta) {
      navigate(paso.ruta);
    }
    // wait render/navigation
    let raf1 = 0; let raf2 = 0; let tmo = 0;
    const run = () => {
      const el = paso.selector ? document.querySelector(paso.selector) : null;
      if (el && typeof el.scrollIntoView === 'function') {
        try { el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' }); } catch { /* noop */ }
      }
      raf1 = requestAnimationFrame(() => { raf2 = requestAnimationFrame(medir); });
    };
    tmo = window.setTimeout(run, 120);
    return () => { window.clearTimeout(tmo); cancelAnimationFrame(raf1); cancelAnimationFrame(raf2); };
  }, [abierto, indice, paso, location.pathname, navigate, medir]);

  useEffect(() => {
    if (!abierto) return undefined;
    const onResize = () => medir();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => { window.removeEventListener('resize', onResize); window.removeEventListener('scroll', onResize, true); };
  }, [abierto, medir]);

  useEffect(() => {
    if (!abierto) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); cerrar(true); } };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  if (!abierto || !usuario) return null;

  const cerrar = (guardar = false) => {
    if (guardar) {
      try { localStorage.setItem(claveTutorial(usuario), '1'); } catch { /* sin localStorage */ }
    }
    alCerrar?.();
  };

  const ir = (delta) => setIndice((i) => clamp(i + delta, 0, total - 1));
  const spotlight = rect && rect.width > 0 && rect.height > 0;

  const cardStyle = (() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
    const width = Math.min(420, vw - 32);
    if (!spotlight) return { position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width, zIndex: 10002 };
    const spaceBelow = vh - (rect.top + rect.height);
    const placeBelow = spaceBelow > 260 || rect.top < 180;
    const top = placeBelow ? clamp(rect.top + rect.height + 16, 16, vh - 320) : clamp(rect.top - 260, 16, vh - 320);
    const left = clamp(rect.left, 16, vw - width - 16);
    return { position: 'fixed', top, left, width, zIndex: 10002 };
  })();

  return (
    <div role="dialog" aria-modal="true" aria-label={t('tutorial.titulo')} style={{ position: 'fixed', inset: 0, zIndex: 10000 }}>
      {spotlight ? (
        <div aria-hidden="true" style={{ position: 'fixed', top: rect.top, left: rect.left, width: rect.width, height: rect.height, borderRadius: 12, boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.66)', border: '2px solid #38BDF8', transition: 'all .2s ease', pointerEvents: 'none' }} />
      ) : (
        <div aria-hidden="true" style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)' }} />
      )}

      <div ref={cardRef} className="card border-0 shadow-lg" style={cardStyle}>
        <div className="card-header" style={{ background: '#0B4F6C', color: '#fff' }}>
          <div className="d-flex justify-content-between align-items-start gap-2">
            <div>
              <p className="mb-1 small text-uppercase" style={{ opacity: 0.85 }}>{t('tutorial.eyebrow')}</p>
              <h2 className="h6 mb-0">{t('tutorial.titulo')}</h2>
            </div>
            <button type="button" className="btn-close btn-close-white" aria-label={t('tutorial.omitir')} onClick={() => cerrar(true)} />
          </div>
        </div>
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="badge text-bg-light border">{t('tutorial.paso', { actual: indice + 1, total })}</span>
            <span className="small text-muted">{usuario?.nombre || usuario?.email}</span>
          </div>
          <div className="progress mb-3" role="progressbar" aria-label={t('tutorial.progreso')} aria-valuenow={progreso} aria-valuemin={0} aria-valuemax={100} style={{ height: 8 }}>
            <div className="progress-bar" style={{ width: `${progreso}%`, backgroundColor: '#2E8B57' }} />
          </div>
          <h3 className="h6" style={{ color: '#0B4F6C' }}>{paso?.titulo}</h3>
          <p className="mb-2 text-secondary">{paso?.texto}</p>
          <p className="mb-0 small"><strong style={{ color: '#0B4F6C' }}>{t('tutorial.accionSugerida')}:</strong> <span className="text-secondary">{paso?.accion || t('tutorial.accion.panel')}</span></p>
          {!spotlight && listo && <p className="mt-2 mb-0 small text-muted">{t('tutorial.fallback')}</p>}
        </div>
        <div className="card-footer d-flex justify-content-between gap-2 bg-white">
          <button type="button" className="boton boton-secundario" onClick={() => cerrar(true)}>{t('tutorial.omitir')}</button>
          <div className="d-flex gap-2">
            <button type="button" className="boton boton-secundario" onClick={() => ir(-1)} disabled={indice === 0}>{t('tutorial.anterior')}</button>
            {indice < total - 1 ? (
              <button type="button" className="boton boton-primario" onClick={() => ir(1)}>{t('tutorial.siguiente')}</button>
            ) : (
              <button type="button" className="boton boton-primario" onClick={() => cerrar(true)}>{t('tutorial.finalizar')}</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
