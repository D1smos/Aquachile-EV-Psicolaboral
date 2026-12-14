import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useIdioma } from '../context/IdiomaContext.jsx';
import { claveTutorial, normalizarRuta } from '../utils/tutorial.js';

function pasosPorRol(rol, t) {
  const base = {
    analista: [
      { id: 'bienvenida', selector: '[data-tour="nav-dashboard"]', ruta: '/dashboard', titulo: t('tutorial.analista.1.titulo'), texto: t('tutorial.analista.1.texto'), accion: t('tutorial.accion.panel') },
      { id: 'ofertas', selector: '[data-tour="nav-ofertas"]', ruta: '/dashboard', titulo: t('tutorial.analista.2.titulo'), texto: t('tutorial.analista.2.texto'), accion: t('tutorial.accion.ofertas') },
      { id: 'kanban', selector: '[data-tour="nav-kanban"]', ruta: '/kanban', titulo: t('tutorial.analista.3.titulo'), texto: t('tutorial.analista.3.texto'), accion: t('tutorial.accion.kanban') },
      { id: 'documentos', selector: '[data-tour="nav-documentos"]', ruta: '/documentos', titulo: t('tutorial.analista.4.titulo'), texto: t('tutorial.analista.4.texto'), accion: t('tutorial.accion.documentos') },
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

const MARGEN = 16;
const SEPARACION = 14;
const ANCHO_MAXIMO_TARJETA = 420;
const ALTO_ESTIMADO_TARJETA = 320;
const MARGEN_COMODIDAD = 24;

const clamp = (valor, minimo, maximo) =>
  Math.min(Math.max(valor, minimo), Math.max(minimo, maximo));

function zonaComoda(rect, altoTarjeta, vw, vh) {
  const visible =
    rect.top >= MARGEN_COMODIDAD &&
    rect.left >= MARGEN_COMODIDAD &&
    rect.bottom <= vh - MARGEN_COMODIDAD &&
    rect.right <= vw - MARGEN_COMODIDAD;
  if (!visible) return false;
  const anchoTarjeta = Math.min(ANCHO_MAXIMO_TARJETA, vw - MARGEN * 2);
  const espacioAbajo = vh - rect.bottom - SEPARACION - MARGEN;
  const espacioArriba = rect.top - SEPARACION - MARGEN;
  const espacioDerecha = vw - rect.right - SEPARACION - MARGEN;
  const espacioIzquierda = rect.left - SEPARACION - MARGEN;
  return (
    espacioAbajo >= altoTarjeta ||
    espacioArriba >= altoTarjeta ||
    espacioDerecha >= anchoTarjeta ||
    espacioIzquierda >= anchoTarjeta
  );
}

function calcularPosicion(rect, altoTarjeta, vwEntrada, vhEntrada) {
  const vw = Number.isFinite(vwEntrada) && vwEntrada > 0 ? vwEntrada : 1024;
  const vh = Number.isFinite(vhEntrada) && vhEntrada > 0 ? vhEntrada : 768;
  const ancho = Math.min(ANCHO_MAXIMO_TARJETA, Math.max(200, vw - MARGEN * 2));
  const alto = Number.isFinite(altoTarjeta) && altoTarjeta > 0 ? altoTarjeta : ALTO_ESTIMADO_TARJETA;
  const rectValido =
    rect &&
    Number.isFinite(rect.top) &&
    Number.isFinite(rect.left) &&
    Number.isFinite(rect.width) &&
    Number.isFinite(rect.height);
  if (!rectValido) {
    return {
      posicion: 'centro',
      style: {
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: ancho,
        zIndex: 10002,
      },
    };
  }

  const centroX = rect.left + rect.width / 2;
  const centroY = rect.top + rect.height / 2;
  const bordeInferior = rect.top + rect.height;
  const bordeDerecho = rect.left + rect.width;
  const izquierdaCentrada = clamp(centroX - ancho / 2, MARGEN, vw - ancho - MARGEN);
  const arribaCentrado = clamp(centroY - alto / 2, MARGEN, vh - alto - MARGEN);
  const espacioAbajo = vh - bordeInferior - SEPARACION - MARGEN;
  const espacioArriba = rect.top - SEPARACION - MARGEN;
  const espacioDerecha = vw - bordeDerecho - SEPARACION - MARGEN;
  const espacioIzquierda = rect.left - SEPARACION - MARGEN;

  let posicion;
  let top;
  let left;

  if (espacioAbajo >= alto) {
    posicion = 'abajo';
    top = bordeInferior + SEPARACION;
    left = izquierdaCentrada;
  } else if (espacioArriba >= alto) {
    posicion = 'arriba';
    top = rect.top - SEPARACION - alto;
    left = izquierdaCentrada;
  } else if (espacioDerecha >= ancho) {
    posicion = 'derecha';
    top = arribaCentrado;
    left = bordeDerecho + SEPARACION;
  } else if (espacioIzquierda >= ancho) {
    posicion = 'izquierda';
    top = arribaCentrado;
    left = rect.left - SEPARACION - ancho;
  } else {
    const colocarArriba = centroY > vh / 2;
    posicion = colocarArriba ? 'arriba' : 'abajo';
    top = colocarArriba ? rect.top - SEPARACION - alto : bordeInferior + SEPARACION;
    top = clamp(top, MARGEN, vh - alto - MARGEN);
    left = izquierdaCentrada;
  }

  return {
    posicion,
    style: {
      position: 'fixed',
      top,
      left,
      width: ancho,
      zIndex: 10002,
      transition: 'top .18s ease, left .18s ease',
    },
  };
}

export default function TutorialGuiado({
  abierto,
  alCerrar,
  usuario: usuarioProp,
  alAbrirMenuLateral,
  alCerrarMenuLateral,
}) {
  const { t } = useIdioma();
  const auth = useAuth();
  const usuario = usuarioProp ?? auth?.usuario;
  const navigate = useNavigate();
  const location = useLocation();
  const [indice, setIndice] = useState(0);
  const [rect, setRect] = useState(null);
  const [listo, setListo] = useState(false);
  const [altoTarjeta, setAltoTarjeta] = useState(ALTO_ESTIMADO_TARJETA);
  const cardRef = useRef(null);
  const altoTarjetaRef = useRef(ALTO_ESTIMADO_TARJETA);
  const rafMedicionRef = useRef(0);

  const pasos = useMemo(() => pasosPorRol(usuario?.rol, t), [usuario?.rol, t]);
  const total = pasos.length;
  const paso = pasos[Math.min(indice, total - 1)] || pasos[0];
  const progreso = Math.round(((Math.min(indice, total - 1) + 1) / Math.max(total, 1)) * 100);
  const enRuta = !paso?.ruta || normalizarRuta(location.pathname) === normalizarRuta(paso.ruta);

  useEffect(() => {
    altoTarjetaRef.current = altoTarjeta;
  }, [altoTarjeta]);

  // Guardar ruta de origen al abrir el tour (una sola vez por sesión)
  const rutaOrigenRef = useRef(null);
  useEffect(() => {
    if (abierto && rutaOrigenRef.current === null) {
      rutaOrigenRef.current = location.pathname + location.search;
    }
  }, [abierto, location]);

  const cerrar = useCallback((guardar = false) => {
    if (guardar) {
      try { localStorage.setItem(claveTutorial(usuario), '1'); } catch { /* sin localStorage */ }
    }
    // Volver a la ruta de origen si existe y es diferente a la actual
    const origen = rutaOrigenRef.current;
    if (origen && origen !== location.pathname + location.search) {
      navigate(origen, { replace: true });
    }
    rutaOrigenRef.current = null;
    alCerrar?.();
  }, [usuario, alCerrar, location.pathname, location.search, navigate]);

  const medir = useCallback(() => {
    if (!abierto || !paso?.selector) { setRect(null); setListo(true); return; }
    const el = document.querySelector(paso.selector);
    if (!el) { setRect(null); setListo(true); return; }
    const r = el.getBoundingClientRect();
    if (
      !r ||
      !Number.isFinite(r.top) ||
      !Number.isFinite(r.left) ||
      !Number.isFinite(r.width) ||
      !Number.isFinite(r.height) ||
      !r.width ||
      !r.height
    ) {
      setRect(null);
      setListo(true);
      return;
    }
    setRect({ top: r.top - 8, left: r.left - 8, width: r.width + 16, height: r.height + 16 });
    setListo(true);
  }, [abierto, paso]);

  const programarMedicion = useCallback(() => {
    if (rafMedicionRef.current) return;
    rafMedicionRef.current = requestAnimationFrame(() => {
      rafMedicionRef.current = 0;
      medir();
    });
  }, [medir]);

  useEffect(() => () => {
    if (rafMedicionRef.current) cancelAnimationFrame(rafMedicionRef.current);
  }, []);

  useEffect(() => { if (abierto) { setIndice(0); setListo(false); } }, [abierto]);

  useEffect(() => {
    if (!abierto || !paso) return undefined;
    setListo(false);
    if (paso.ruta && normalizarRuta(location.pathname) !== normalizarRuta(paso.ruta)) {
      navigate(paso.ruta);
      return undefined;
    }

    // Espera el render de la ruta. Antes de medir, solo desplaza si el objetivo
    // no está cómodamente visible o si no queda espacio para la tarjeta.
    let raf1 = 0;
    let raf2 = 0;
    let temporizador = 0;
    let temporizadorMenu = 0;
    let cancelado = false;

    const ubicar = () => {
      if (cancelado) return;
      const el = paso.selector ? document.querySelector(paso.selector) : null;
      if (el && typeof el.getBoundingClientRect === 'function') {
        const rectObjetivo = el.getBoundingClientRect();
        const enMenuLateral =
          typeof el.closest === 'function' && el.closest('#menu-lateral');
        const fueraDePantalla =
          rectObjetivo.right <= 0 || rectObjetivo.left >= window.innerWidth;
        if (window.innerWidth < 1024 && enMenuLateral && fueraDePantalla) {
          // En móvil el menú está plegado: ábrelo para que el objetivo exista
          // visualmente y vuelve a medir cuando termine la transición.
          setRect(null);
          alAbrirMenuLateral?.();
          temporizadorMenu = window.setTimeout(() => {
            if (!cancelado) medir();
          }, 360);
          return;
        }
        if (window.innerWidth < 1024 && !enMenuLateral) {
          alCerrarMenuLateral?.();
        }
        if (
          rectObjetivo.width > 0 &&
          rectObjetivo.height > 0 &&
          !zonaComoda(rectObjetivo, altoTarjetaRef.current, window.innerWidth, window.innerHeight)
        ) {
          // scrollIntoView respeta los contenedores con scroll intermedios y
          // deja el objetivo cerca del centro del área visible.
          try {
            el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
          } catch {
            el.scrollIntoView?.();
          }
        }
      }
      raf1 = requestAnimationFrame(() => { raf2 = requestAnimationFrame(medir); });
    };

    temporizador = window.setTimeout(ubicar, 120);
    return () => {
      cancelado = true;
      window.clearTimeout(temporizador);
      window.clearTimeout(temporizadorMenu);
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [abierto, indice, paso, location.pathname, navigate, medir, alAbrirMenuLateral, alCerrarMenuLateral]);

  useEffect(() => {
    if (!abierto || !enRuta) return undefined;
    const elemento = cardRef.current;
    if (!elemento) return undefined;
    if (typeof ResizeObserver === 'undefined') {
      setAltoTarjeta(elemento.offsetHeight || ALTO_ESTIMADO_TARJETA);
      return undefined;
    }
    const observador = new ResizeObserver((entradas) => {
      const alto = entradas[0]?.contentRect?.height ?? elemento.offsetHeight;
      if (alto > 0) {
        setAltoTarjeta((previo) => (Math.abs(previo - alto) < 1 ? previo : alto));
      }
    });
    observador.observe(elemento);
    return () => observador.disconnect();
  }, [abierto, enRuta]);

  useEffect(() => {
    if (!abierto || !enRuta) return undefined;
    window.addEventListener('resize', programarMedicion);
    window.addEventListener('scroll', programarMedicion, true);
    return () => {
      window.removeEventListener('resize', programarMedicion);
      window.removeEventListener('scroll', programarMedicion, true);
    };
  }, [abierto, enRuta, programarMedicion]);

  useEffect(() => {
    if (!abierto) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); cerrar(true); } };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [abierto, cerrar]);

  if (!abierto || !usuario || !enRuta) return null;

  const ir = (delta) => setIndice((i) => clamp(i + delta, 0, total - 1));
  const spotlight = rect && rect.width > 0 && rect.height > 0;
  const { posicion, style: cardStyle } = calcularPosicion(
    spotlight ? rect : null,
    altoTarjeta,
    typeof window !== 'undefined' ? window.innerWidth : 1024,
    typeof window !== 'undefined' ? window.innerHeight : 768,
  );

  return (
    <div role="dialog" aria-modal="true" aria-label={t('tutorial.titulo')} style={{ position: 'fixed', inset: 0, zIndex: 10000 }}>
      {spotlight ? (
        <div aria-hidden="true" style={{ position: 'fixed', top: rect.top, left: rect.left, width: rect.width, height: rect.height, borderRadius: 12, boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.66)', border: '2px solid #38BDF8', transition: 'all .2s ease', pointerEvents: 'none' }} />
      ) : (
        <div aria-hidden="true" style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)' }} />
      )}

      <div ref={cardRef} data-posicion={posicion} className="card border-0 shadow-lg" style={cardStyle}>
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
