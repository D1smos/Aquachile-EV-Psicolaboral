import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useIdioma } from '../context/IdiomaContext.jsx';

export const claveTutorial = (usuario) =>
  `aquachile_tutorial_visto_${String(usuario?.email || usuario?.rol || 'usuario')
    .toLowerCase()
    .replace(/[^a-z0-9@._-]+/g, '_')}`;

function pasosPorRol(rol, t) {
  if (rol === 'jefatura') {
    return [
      { titulo: t('tutorial.jefatura.1.titulo'), texto: t('tutorial.jefatura.1.texto') },
      { titulo: t('tutorial.jefatura.2.titulo'), texto: t('tutorial.jefatura.2.texto') },
      { titulo: t('tutorial.jefatura.3.titulo'), texto: t('tutorial.jefatura.3.texto') },
    ];
  }
  if (rol === 'analista') {
    return [
      { titulo: t('tutorial.analista.1.titulo'), texto: t('tutorial.analista.1.texto') },
      { titulo: t('tutorial.analista.2.titulo'), texto: t('tutorial.analista.2.texto') },
      { titulo: t('tutorial.analista.3.titulo'), texto: t('tutorial.analista.3.texto') },
      { titulo: t('tutorial.analista.4.titulo'), texto: t('tutorial.analista.4.texto') },
    ];
  }
  return [
    { titulo: t('tutorial.evaluador.1.titulo'), texto: t('tutorial.evaluador.1.texto') },
    { titulo: t('tutorial.evaluador.2.titulo'), texto: t('tutorial.evaluador.2.texto') },
    { titulo: t('tutorial.evaluador.3.titulo'), texto: t('tutorial.evaluador.3.texto') },
    { titulo: t('tutorial.evaluador.4.titulo'), texto: t('tutorial.evaluador.4.texto') },
  ];
}

export default function TutorialGuiado({ abierto, alCerrar, usuario: usuarioProp }) {
  const { t } = useIdioma();
  const auth = useAuth();
  const usuario = usuarioProp ?? auth?.usuario;
  const [indice, setIndice] = useState(0);

  const pasos = useMemo(() => pasosPorRol(usuario?.rol, t), [usuario?.rol, t]);
  const total = pasos.length;
  const paso = pasos[Math.min(indice, total - 1)] || pasos[0];
  const progreso = Math.round(((Math.min(indice, total - 1) + 1) / Math.max(total, 1)) * 100);

  useEffect(() => {
    if (abierto) setIndice(0);
  }, [abierto]);

  if (!abierto || !usuario) return null;

  const cerrar = (guardar = false) => {
    if (guardar) {
      try {
        localStorage.setItem(claveTutorial(usuario), '1');
      } catch {
        /* sin localStorage */
      }
    }
    alCerrar?.();
  };

  return (
    <div className="modal fade show d-block" tabIndex="-1" role="dialog" aria-modal="true" aria-label={t('tutorial.titulo')}>
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content border-0 shadow">
          <div className="modal-header" style={{ background: '#0B4F6C', color: '#fff' }}>
            <div>
              <p className="mb-1 small text-uppercase" style={{ opacity: 0.85 }}>{t('tutorial.eyebrow')}</p>
              <h2 className="modal-title h5 mb-0">{t('tutorial.titulo')}</h2>
            </div>
            <button type="button" className="btn-close btn-close-white" aria-label={t('tutorial.omitir')} onClick={() => cerrar(true)} />
          </div>
          <div className="modal-body">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="badge text-bg-light border">{t('tutorial.paso', { actual: indice + 1, total })}</span>
              <span className="small text-muted">{usuario?.nombre || usuario?.email}</span>
            </div>
            <div className="progress mb-3" role="progressbar" aria-label={t('tutorial.progreso')} aria-valuenow={progreso} aria-valuemin={0} aria-valuemax={100} style={{ height: 8 }}>
              <div className="progress-bar" style={{ width: `${progreso}%`, backgroundColor: '#2E8B57' }} />
            </div>
            <h3 className="h6" style={{ color: '#0B4F6C' }}>{paso?.titulo}</h3>
            <p className="mb-0 text-secondary">{paso?.texto}</p>
          </div>
          <div className="modal-footer d-flex justify-content-between gap-2">
            <button type="button" className="boton boton-secundario" onClick={() => cerrar(true)}>{t('tutorial.omitir')}</button>
            <div className="d-flex gap-2">
              <button type="button" className="boton boton-secundario" onClick={() => setIndice((i) => Math.max(0, i - 1))} disabled={indice === 0}>
                {t('tutorial.anterior')}
              </button>
              {indice < total - 1 ? (
                <button type="button" className="boton boton-primario" onClick={() => setIndice((i) => Math.min(total - 1, i + 1))}>
                  {t('tutorial.siguiente')}
                </button>
              ) : (
                <button type="button" className="boton boton-primario" onClick={() => cerrar(true)}>
                  {t('tutorial.finalizar')}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
