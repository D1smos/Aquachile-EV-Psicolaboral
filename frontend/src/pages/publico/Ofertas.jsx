import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useIdioma } from '../../context/IdiomaContext.jsx';
import { api } from '../../services/api.js';
import './Ofertas.css';

const fecha = (valor, idioma) => {
  if (!valor) return null;
  const date = new Date(`${valor.slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.valueOf())
    ? valor
    : new Intl.DateTimeFormat(idioma === 'en' ? 'en-US' : 'es-CL', { dateStyle: 'long' }).format(date);
};

export default function Ofertas() {
  const { t, idioma } = useIdioma();
  const navegar = useNavigate();
  const [filtros, setFiltros] = useState({ q: '', categoria: '', modalidad: '' });
  const [ofertas, setOfertas] = useState([]);
  const [detalle, setDetalle] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const categorias = useMemo(() => [...new Set(ofertas.map((oferta) => oferta.categoria).filter(Boolean))].sort(), [ofertas]);
  const modalidades = useMemo(() => [...new Set(ofertas.map((oferta) => oferta.modalidad).filter(Boolean))].sort(), [ofertas]);

  useEffect(() => {
    let vigente = true;
    const temporizador = window.setTimeout(async () => {
      setCargando(true);
      setError('');
      try {
        const datos = await api.ofertasPublicas(filtros);
        if (vigente) setOfertas(datos.ofertas ?? []);
      } catch (capturado) {
        if (vigente) setError(capturado.message);
      } finally {
        if (vigente) setCargando(false);
      }
    }, 180);
    return () => { vigente = false; window.clearTimeout(temporizador); };
  }, [filtros]);

  const abrirDetalle = async (id) => {
    try {
      const datos = await api.ofertaPublica(id);
      setDetalle(datos.oferta);
    } catch (capturado) {
      setError(capturado.message);
    }
  };

  const postular = () => {
    const query = new URLSearchParams({ oferta_id: detalle.id, ofertaId: detalle.id, cargo: detalle.titulo, categoria: detalle.categoria, familiaCargo: detalle.familiaCargo ?? detalle.categoria });
    navegar(`/postulacion?${query}`);
    setDetalle(null);
  };

  const fechaPublicacion = (valor) => fecha(valor, idioma) ?? t('ofertas.aConvenir');

  return (
    <div className="portal-ofertas">
      <section className="hero-postulacion ofertas-hero">
        <div className="contenedor">
          <span className="hero-etiqueta">{t('ofertas.etiqueta')}</span>
          <h1>{t('ofertas.titulo')}</h1>
          <p>{t('ofertas.bajada')}</p>
        </div>
      </section>
      <section className="contenedor ofertas-contenido" aria-label={t('ofertas.aria')}>
        <div className="ofertas-filtros">
          <label>{t('ofertas.buscar')}
            <input className="control-campo" type="search" value={filtros.q} placeholder={t('ofertas.placeholderBuscar')} onChange={(e) => setFiltros((f) => ({ ...f, q: e.target.value }))} />
          </label>
          <label>{t('ofertas.categoria')}
            <select className="control-campo" value={filtros.categoria} onChange={(e) => setFiltros((f) => ({ ...f, categoria: e.target.value }))}>
              <option value="">{t('ofertas.todas')}</option>{categorias.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label>{t('ofertas.modalidad')}
            <select className="control-campo" value={filtros.modalidad} onChange={(e) => setFiltros((f) => ({ ...f, modalidad: e.target.value }))}>
              <option value="">{t('ofertas.todas')}</option>{modalidades.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
        </div>
        {error && <div className="alerta alerta-error" role="alert">{error}</div>}
        {cargando ? <p role="status">{t('ofertas.cargando')}</p> : ofertas.length === 0 ? (
          <div className="ofertas-vacio"><i className="bi bi-search" aria-hidden="true" /><h2>{t('ofertas.sinOfertas')}</h2><p>{t('ofertas.sinOfertasDetalle')}</p></div>
        ) : (
          <div className="ofertas-grid">
            {ofertas.map((oferta) => (
              <article className="oferta-card" key={oferta.id}>
                <div className="oferta-card-top"><span className="oferta-categoria">{oferta.categoria}</span><span>{oferta.modalidad}</span></div>
                <h2>{oferta.titulo}</h2><p>{oferta.ubicacion}</p>
                <p className="oferta-resumen">{oferta.descripcion}</p>
                <div className="oferta-card-pie"><small>{oferta.cupos} {oferta.cupos === 1 ? t('comun.cupo') : t('comun.cupos')}{oferta.fechaPublicacion ? ` · ${t('ofertas.publicada', { fecha: fechaPublicacion(oferta.fechaPublicacion) })}` : ''}{oferta.sueldo ? ` · ${oferta.sueldo}` : ''}</small><button type="button" className="boton boton-secundario boton-sm" onClick={() => abrirDetalle(oferta.id)}>{t('ofertas.verDetalles')}</button></div>
              </article>
            ))}
          </div>
        )}
      </section>
      {detalle && (
        <div className="modal-overlay oferta-overlay" role="presentation" onMouseDown={() => setDetalle(null)}>
          <section className="modal-panel oferta-detalle" role="dialog" aria-modal="true" aria-labelledby="oferta-detalle-titulo" onMouseDown={(evento) => evento.stopPropagation()}>
            <header className="modal-cabecera"><div><span className="modal-eyebrow">{detalle.categoria} · {detalle.modalidad}</span><h2 id="oferta-detalle-titulo" className="modal-titulo">{detalle.titulo}</h2><p>{t('ofertas.detalleMeta', { ubicacion: detalle.ubicacion, cupos: detalle.cupos, fecha: fechaPublicacion(detalle.fechaPublicacion) })}</p></div><button type="button" className="boton-icono" aria-label={t('ofertas.cerrarDetalle')} onClick={() => setDetalle(null)}><i className="bi bi-x-lg" /></button></header>
            <div className="modal-cuerpo oferta-detalle-cuerpo">
              <Bloque titulo={t('ofertas.descripcion')} valor={detalle.descripcion} vacio={t('ofertas.infoProceso')} /><Bloque titulo={t('ofertas.funciones')} valor={detalle.funciones} vacio={t('ofertas.infoProceso')} /><Bloque titulo={t('ofertas.requisitos')} valor={detalle.requisitos} vacio={t('ofertas.infoProceso')} /><Bloque titulo={t('ofertas.beneficios')} valor={detalle.beneficios} vacio={t('ofertas.infoProceso')} />
              <div className="oferta-sueldo"><strong>{t('ofertas.sueldo')}</strong><span>{detalle.sueldo || t('ofertas.aConvenir')}</span></div>
              <div className="oferta-detalle-acciones"><button type="button" className="boton boton-primario boton-lg" onClick={postular}>{t('ofertas.postular')} <i className="bi bi-arrow-right" aria-hidden="true" /></button><Link className="enlace-consulta-hero" to="/postulacion" onClick={() => setDetalle(null)}>{t('ofertas.sinAsociar')}</Link></div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function Bloque({ titulo, valor, vacio }) {
  return <section className="oferta-detalle-bloque"><h3>{titulo}</h3><p>{valor || vacio}</p></section>;
}
