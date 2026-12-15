import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useIdioma } from '../context/IdiomaContext.jsx';
import { api } from '../services/api.js';
import './GestionOfertas.css';

const MODALIDADES = ['Presencial', 'Híbrida', 'Remota'];
const CATEGORIAS = ['Profesional A', 'Profesional B/C', 'Técnico B/C', 'Operario Calificado'];
const FAMILIAS_CARGO = CATEGORIAS;
const MOTIVOS_CIERRE = ['cupos_cubiertos', 'decision_administrativa'];
const HOY = () => new Date().toISOString().slice(0, 10);

const FORM_INICIAL = {
  titulo: '',
  categoria: '',
  familiaCargo: '',
  ubicacion: '',
  modalidad: 'Presencial',
  fechaPublicacion: HOY(),
  cupos: 1,
  descripcion: '',
  funciones: '',
  requisitos: '',
  beneficios: '',
  sueldo: '',
};

const formatearFecha = (valor, idioma) => {
  if (!valor) return '';
  const fecha = new Date(`${valor}T00:00:00`);
  return Number.isNaN(fecha.getTime()) ? valor : fecha.toLocaleDateString(idioma === 'en' ? 'en-US' : 'es-CL');
};

const coincideFiltro = (oferta, filtro) => {
  if (filtro === 'publicadas') return oferta.estado === 'publicada';
  if (filtro === 'despublicadas') return oferta.estado === 'despublicada';
  return true;
};

export default function GestionOfertas({ mostrarToast }) {
  const { t, idioma } = useIdioma();
  const { usuario } = useAuth();
  const soloLectura = usuario?.rol === 'jefatura';
  const [ofertas, setOfertas] = useState([]);
  const [formulario, setFormulario] = useState(FORM_INICIAL);
  const [editando, setEditando] = useState(null);
  const [visible, setVisible] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState('todas');
  const [erroresForm, setErroresForm] = useState({});
  const [cierre, setCierre] = useState({ abierto: false, oferta: null, motivoCierre: '', fechaCierre: HOY(), error: '' });

  const cargar = useCallback(async () => {
    try {
      setOfertas((await api.get('/ofertas')).ofertas ?? []);
    } catch (error) {
      mostrarToast(error.message, 'error');
    }
  }, [mostrarToast]);
  useEffect(() => {
    cargar();
  }, [cargar]);

  const validarFormulario = () => {
    const e = {};
    if (!String(formulario.titulo).trim()) e.titulo = t('ofertas.errorCampo');
    if (!String(formulario.categoria).trim()) e.categoria = t('ofertas.errorCampo');
    else if (!CATEGORIAS.includes(formulario.categoria)) e.categoria = t('ofertas.errorCategoria');
    if (!String(formulario.familiaCargo).trim()) e.familiaCargo = t('ofertas.errorCampo');
    else if (!FAMILIAS_CARGO.includes(formulario.familiaCargo)) e.familiaCargo = t('ofertas.errorFamiliaCargo');
    if (!String(formulario.ubicacion).trim()) e.ubicacion = t('ofertas.errorCampo');
    if (!String(formulario.modalidad).trim()) e.modalidad = t('ofertas.errorCampo');
    else if (!MODALIDADES.includes(formulario.modalidad)) e.modalidad = t('ofertas.errorModalidad');
    if (!String(formulario.descripcion).trim()) e.descripcion = t('ofertas.errorCampo');
    if (!Number.isInteger(Number(formulario.cupos)) || Number(formulario.cupos) < 1) e.cupos = t('ofertas.errorCupos');
    return e;
  };

  const guardar = async (evento) => {
    evento.preventDefault();
    if (soloLectura) return;
    const e = validarFormulario();
    setErroresForm(e);
    if (Object.keys(e).length) return;
    try {
      const cuerpo = {
        ...formulario,
        cupos: Number(formulario.cupos),
        categoria: formulario.categoria,
        familiaCargo: formulario.familiaCargo || formulario.categoria,
        modalidad: formulario.modalidad,
      };
      if (editando) await api.actualizarOferta(editando, cuerpo);
      else await api.crearOferta(cuerpo);
      mostrarToast(editando ? t('ofertas.actualizada') : t('ofertas.creada'), 'exito');
      setFormulario(FORM_INICIAL);
      setErroresForm({});
      setEditando(null);
      setVisible(false);
      await cargar();
    } catch (error) {
      if (Array.isArray(error.detalle)) {
        const porCampo = {};
        for (const d of error.detalle) if (d?.campo) porCampo[d.campo] = d.mensaje || error.message;
        setErroresForm(porCampo);
      }
      mostrarToast(error.message, 'error');
    }
  };

  const editar = (oferta) => {
    if (soloLectura) return;
    setErroresForm({});
    setEditando(oferta.id);
    setFormulario({
      ...FORM_INICIAL,
      ...oferta,
      categoria: oferta.categoria ?? oferta.familiaCargo ?? '',
      familiaCargo: oferta.familiaCargo ?? oferta.categoria ?? '',
      cupos: oferta.cupos ?? 1,
    });
    setVisible(true);
  };

  const estado = async (oferta, nuevoEstado) => {
    if (soloLectura) return;
    if (nuevoEstado === 'cerrada') {
      setCierre({ abierto: true, oferta, motivoCierre: '', fechaCierre: HOY(), error: '' });
      return;
    }
    try {
      await api.cambiarEstadoOferta(oferta.id, { estado: nuevoEstado });
      await cargar();
    } catch (error) {
      mostrarToast(error.message, 'error');
    }
  };

  const confirmarCierre = async (evento) => {
    evento.preventDefault();
    if (!cierre.oferta) return;
    const motivo = String(cierre.motivoCierre || '').trim();
    const fecha = String(cierre.fechaCierre || '').trim();
    if (!MOTIVOS_CIERRE.includes(motivo)) {
      setCierre((c) => ({ ...c, error: t('ofertas.errorMotivoCierre') }));
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      setCierre((c) => ({ ...c, error: t('ofertas.errorFechaCierre') }));
      return;
    }
    try {
      await api.cambiarEstadoOferta(cierre.oferta.id, { estado: 'cerrada', motivoCierre: motivo, fechaCierre: fecha });
      mostrarToast(t('ofertas.cerradaOk'), 'exito');
      setCierre({ abierto: false, oferta: null, motivoCierre: '', fechaCierre: HOY(), error: '' });
      await cargar();
    } catch (error) {
      setCierre((c) => ({ ...c, error: error.message }));
      mostrarToast(error.message, 'error');
    }
  };

  const eliminar = async (id) => {
    if (soloLectura) return;
    try {
      await api.eliminarOferta(id);
      await cargar();
    } catch (error) {
      mostrarToast(error.message, 'error');
    }
  };

  const campos = [
    ['titulo', 'comun.cargo', 'text'],
    ['categoria', 'comun.categoria', 'select', CATEGORIAS],
    ['familiaCargo', 'ofertas.familiaCargo', 'select', FAMILIAS_CARGO],
    ['ubicacion', 'comun.ubicacion', 'text'],
    ['modalidad', 'comun.modalidad', 'select', MODALIDADES],
    ['fechaPublicacion', 'comun.fecha', 'date'],
    ['cupos', 'ofertas.cupos', 'number'],
    ['sueldo', 'comun.sueldo', 'text'],
    ['descripcion', 'comun.descripcion', 'textarea'],
    ['funciones', 'comun.funciones', 'textarea'],
    ['requisitos', 'comun.requisitos', 'textarea'],
    ['beneficios', 'comun.beneficios', 'textarea'],
  ];

  const ofertasVisibles = ofertas.filter((oferta) => coincideFiltro(oferta, filtroEstado));

  return (
    <section className="gestion-ofertas" id="ofertas-admin" aria-labelledby="gestion-ofertas-titulo">
      <header className="gestion-ofertas-cabecera">
        <div>
          <span className="seccion-eyebrow">{t('ofertas.seleccion')}</span>
          <h2 id="gestion-ofertas-titulo">{t('ofertas.gestion')}</h2>
        </div>
        {!soloLectura && (
          <button
            type="button"
            className="boton boton-primario"
            onClick={() => {
              setEditando(null);
              setErroresForm({});
              setFormulario(FORM_INICIAL);
              setVisible((v) => !v);
            }}
          >
            {visible ? t('ofertas.cerrarFormulario') : t('ofertas.nuevaOferta')}
          </button>
        )}
      </header>

      {!soloLectura && visible && (
        <form className="oferta-form-admin" onSubmit={guardar} noValidate>
          <div className="oferta-form-grid">
            {campos.map(([campo, clave, tipo, opciones]) => (
              <label key={campo}>
                {t(clave)}
                {tipo === 'textarea' ? (
                  <textarea
                    className="control-campo"
                    rows={2}
                    value={formulario[campo]}
                    onChange={(e) => setFormulario((f) => ({ ...f, [campo]: e.target.value }))}
                    aria-invalid={Boolean(erroresForm[campo])}
                  />
                ) : tipo === 'select' ? (
                  <select
                    className="control-campo"
                    value={formulario[campo] ?? ''}
                    onChange={(e) => {
                      const valor = e.target.value;
                      setFormulario((f) => ({
                        ...f,
                        [campo]: valor,
                        ...(campo === 'categoria' && !f.familiaCargo ? { familiaCargo: valor } : {}),
                      }));
                    }}
                    aria-invalid={Boolean(erroresForm[campo])}
                  >
                    <option value="">{t('comun.selecciona')}</option>
                    {opciones.map((op) => <option key={op} value={op}>{op}</option>)}
                  </select>
                ) : (
                  <input
                    min={campo === 'cupos' ? 1 : undefined}
                    type={tipo === 'date' ? 'date' : tipo === 'number' ? 'number' : 'text'}
                    className="control-campo"
                    value={formulario[campo] ?? ''}
                    onChange={(e) => setFormulario((f) => ({ ...f, [campo]: e.target.value }))}
                    aria-invalid={Boolean(erroresForm[campo])}
                  />
                )}
                {erroresForm[campo] && <small className="text-danger d-block mt-1">{erroresForm[campo]}</small>}
              </label>
            ))}
          </div>
          <div className="oferta-form-acciones">
            <button className="boton boton-primario" type="submit">
              {editando ? t('modales.guardarCambios') : t('ofertas.crearOferta')}
            </button>
            <button className="boton boton-secundario" type="button" onClick={() => setVisible(false)}>
              {t('comun.cancelar')}
            </button>
          </div>
        </form>
      )}

      <div className="ofertas-admin-filtros" role="group" aria-label={t('ofertas.filtrarEstado')}>
        {[
          { id: 'todas', clave: 'comun.todas' },
          { id: 'publicadas', clave: 'ofertas.filtroPublicadas' },
          { id: 'despublicadas', clave: 'ofertas.filtroDespublicadas' },
        ].map((filtro) => (
          <button
            key={filtro.id}
            type="button"
            className={`oferta-filtro${filtroEstado === filtro.id ? ' activo' : ''}`}
            aria-pressed={filtroEstado === filtro.id}
            onClick={() => setFiltroEstado(filtro.id)}
          >
            {t(filtro.clave)}
          </button>
        ))}
      </div>

      <div className="ofertas-admin-lista">
        {ofertasVisibles.map((oferta) => (
          <article className="oferta-admin-fila" key={oferta.id}>
            <div>
              <strong>{oferta.titulo}</strong>
              <small>
                {oferta.categoria} · {oferta.ubicacion} · {oferta.modalidad}
              </small>
              <small className="oferta-admin-meta">
                {oferta.cupos} {Number(oferta.cupos) === 1 ? t('comun.cupo') : t('comun.cupos')}
                {oferta.fechaPublicacion ? ` · ${formatearFecha(oferta.fechaPublicacion, idioma)}` : ''}
                {oferta.sueldo ? ` · ${oferta.sueldo}` : ''}
              </small>
              {oferta.estado === 'cerrada' && oferta.motivoCierre && (
                <small className="oferta-admin-meta">
                  {t('ofertas.motivoCierre')}: {t(`ofertas.motivo.${oferta.motivoCierre}`)}
                  {oferta.fechaCierre ? ` · ${formatearFecha(String(oferta.fechaCierre).slice(0, 10), idioma)}` : ''}
                </small>
              )}
            </div>
            <span className={`oferta-estado estado-${oferta.estado}`}>{oferta.estado}</span>
            {!soloLectura && (
              <div className="oferta-admin-acciones">
                <button type="button" className="boton boton-secundario boton-sm" onClick={() => editar(oferta)}>
                  {t('comun.editar')}
                </button>
                <button
                  type="button"
                  className="boton boton-secundario boton-sm"
                  onClick={() => estado(oferta, oferta.estado === 'publicada' ? 'despublicada' : 'publicada')}
                >
                  {oferta.estado === 'publicada' ? t('ofertas.despublicar') : t('ofertas.publicar')}
                </button>
                {oferta.estado !== 'cerrada' && (
                  <button type="button" className="boton boton-secundario boton-sm" onClick={() => estado(oferta, 'cerrada')}>
                    {t('ofertas.cerrarOferta')}
                  </button>
                )}
                <button type="button" className="boton boton-secundario boton-sm boton-eliminar" onClick={() => eliminar(oferta.id)}>
                  {t('comun.eliminar')}
                </button>
              </div>
            )}
          </article>
        ))}
        {ofertas.length === 0 && <p className="sin-adjuntos">{t('ofertas.sinRegistradas')}</p>}
        {ofertas.length > 0 && ofertasVisibles.length === 0 && (
          <p className="sin-adjuntos">{t('ofertas.sinFiltro')}</p>
        )}
      </div>

      {cierre.abierto && (
        <div className="modal fade show d-block" tabIndex="-1" role="dialog" aria-modal="true" aria-label={t('ofertas.cierreTitulo')}>
          <div className="modal-dialog">
            <div className="modal-content">
              <form onSubmit={confirmarCierre}>
                <div className="modal-header">
                  <h3 className="modal-title h5">{t('ofertas.cierreTitulo')}</h3>
                  <button type="button" className="btn-close" aria-label={t('comun.cancelar')} onClick={() => setCierre({ abierto: false, oferta: null, motivoCierre: '', fechaCierre: HOY(), error: '' })} />
                </div>
                <div className="modal-body">
                  <p className="text-muted small">{cierre.oferta?.titulo}</p>
                  <div className="mb-3">
                    <label className="form-label" htmlFor="motivo-cierre">{t('ofertas.motivoCierre')}</label>
                    <select id="motivo-cierre" className="form-select" value={cierre.motivoCierre} onChange={(e) => setCierre((c) => ({ ...c, motivoCierre: e.target.value, error: '' }))}>
                      <option value="">{t('comun.selecciona')}</option>
                      {MOTIVOS_CIERRE.map((m) => <option key={m} value={m}>{t(`ofertas.motivo.${m}`)}</option>)}
                    </select>
                  </div>
                  <div className="mb-2">
                    <label className="form-label" htmlFor="fecha-cierre">{t('ofertas.fechaCierre')}</label>
                    <input id="fecha-cierre" type="date" className="form-control" value={cierre.fechaCierre} onChange={(e) => setCierre((c) => ({ ...c, fechaCierre: e.target.value, error: '' }))} />
                  </div>
                  {cierre.error && <p className="text-danger small mb-0" role="alert">{cierre.error}</p>}
                </div>
                <div className="modal-footer">
                  <button type="button" className="boton boton-secundario" onClick={() => setCierre({ abierto: false, oferta: null, motivoCierre: '', fechaCierre: HOY(), error: '' })}>{t('comun.cancelar')}</button>
                  <button type="submit" className="boton boton-primario">{t('ofertas.confirmarCierre')}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
