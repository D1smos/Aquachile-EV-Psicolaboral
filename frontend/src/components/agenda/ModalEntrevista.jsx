import { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext.jsx';
import { useIdioma } from '../../context/IdiomaContext.jsx';

const aInputLocal = (fecha) => {
  const datos = new Date(fecha);
  if (Number.isNaN(datos.getTime())) {
    return '';
  }
  const pad = (valor) => String(valor).padStart(2, '0');
  return `${datos.getFullYear()}-${pad(datos.getMonth() + 1)}-${pad(datos.getDate())}T${pad(datos.getHours())}:${pad(datos.getMinutes())}`;
};

const enUnaHora = () => {
  const fecha = new Date();
  fecha.setMinutes(0, 0, 0);
  fecha.setHours(fecha.getHours() + 1);
  return aInputLocal(fecha);
};

const enDosHoras = (inicio) => {
  const fecha = new Date(inicio);
  if (Number.isNaN(fecha.getTime())) {
    return '';
  }
  fecha.setHours(fecha.getHours() + 1);
  return aInputLocal(fecha);
};

const inicial = (entrevista, candidatoIdInicial) => {
  const inicio = entrevista?.fechaInicio ? aInputLocal(entrevista.fechaInicio) : enUnaHora();
  return {
    candidatoId: entrevista?.candidatoId ?? candidatoIdInicial ?? '',
    titulo: entrevista?.titulo ?? '',
    fechaInicio: inicio,
    fechaFin: entrevista?.fechaFin ? aInputLocal(entrevista.fechaFin) : enDosHoras(inicio),
    lugar: entrevista?.lugar ?? '',
    notas: entrevista?.notas ?? '',
  };
};

export default function ModalEntrevista({
  candidatos = [],
  entrevista = null,
  candidatoIdInicial = '',
  onCerrar,
  onGuardar,
}) {
  const { mostrarToast } = useToast();
  const { t } = useIdioma();
  const esEdicion = Boolean(entrevista);
  const [formulario, setFormulario] = useState(() => inicial(entrevista, candidatoIdInicial));
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    const alPulsarTecla = (evento) => {
      if (evento.key === 'Escape') {
        onCerrar();
      }
    };
    document.addEventListener('keydown', alPulsarTecla);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', alPulsarTecla);
      document.body.style.overflow = '';
    };
  }, [onCerrar]);

  const modificar = (evento) => {
    const { name, value } = evento.target;
    setFormulario((previo) => {
      if (name === 'fechaInicio') {
        const anterior = enDosHoras(previo.fechaInicio);
        return {
          ...previo,
          fechaInicio: value,
          fechaFin: previo.fechaFin === anterior || !previo.fechaFin ? enDosHoras(value) : previo.fechaFin,
        };
      }
      return { ...previo, [name]: value };
    });
  };

  const validar = () => {
    const fallos = {};
    if (!formulario.candidatoId) {
      fallos.candidatoId = t('agenda.errorCandidato');
    }
    const inicio = new Date(formulario.fechaInicio);
    const fin = new Date(formulario.fechaFin);
    if (!formulario.fechaInicio || Number.isNaN(inicio.getTime())) {
      fallos.fechaInicio = t('agenda.errorInicio');
    }
    if (!formulario.fechaFin || Number.isNaN(fin.getTime())) {
      fallos.fechaFin = t('agenda.errorFin');
    } else if (!Number.isNaN(inicio.getTime()) && fin <= inicio) {
      fallos.fechaFin = t('agenda.errorOrden');
    }
    if (String(formulario.notas).length > 2000) {
      fallos.notas = t('agenda.errorNotas');
    }
    setErrores(fallos);
    return Object.keys(fallos).length === 0;
  };

  const enviar = async (evento) => {
    evento.preventDefault();
    if (!validar() || guardando) {
      return;
    }
    setGuardando(true);
    try {
      const datos = await onGuardar({
        candidatoId: formulario.candidatoId,
        titulo: formulario.titulo,
        fechaInicio: new Date(formulario.fechaInicio).toISOString(),
        fechaFin: new Date(formulario.fechaFin).toISOString(),
        lugar: formulario.lugar,
        notas: formulario.notas,
      });
      mostrarToast(datos?.mensaje ?? t('agenda.toastGuardada'), 'exito');
      onCerrar();
    } catch (capturado) {
      const detalle = capturado?.detalle?.map?.((item) => item.mensaje).join(' ');
      mostrarToast(detalle || capturado.message, 'error');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="modal-overlay" role="presentation" onMouseDown={onCerrar}>
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal-entrevista"
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <header className="modal-cabecera">
          <div>
            <span className="modal-eyebrow">{t('agenda.modalEyebrow')}</span>
            <h3 className="modal-titulo" id="titulo-modal-entrevista">
              {esEdicion ? t('agenda.modalEditar') : t('agenda.modalNueva')}
            </h3>
            <p className="modal-subtitulo">
              {t('agenda.modalDetalle')}
            </p>
          </div>
          <button type="button" className="boton-icono" onClick={onCerrar} aria-label={t('agenda.cerrar')}>
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </header>

        <form className="modal-cuerpo" onSubmit={enviar} noValidate>
          <div className="rejilla-campos">
            <div>
              <label className="etiqueta-campo" htmlFor="entrevista-candidato">
                {t('agenda.candidato')}
              </label>
              <select
                id="entrevista-candidato"
                name="candidatoId"
                className="control-campo"
                value={formulario.candidatoId}
                onChange={modificar}
                disabled={guardando || esEdicion}
              >
                <option value="">{t('agenda.selecciona')}</option>
                {candidatos.map((candidato) => (
                  <option key={candidato.id} value={candidato.id}>
                    {candidato.nombre} · {candidato.folio}
                  </option>
                ))}
              </select>
              {errores.candidatoId && <p className="error-campo">{errores.candidatoId}</p>}
            </div>
            <div>
              <label className="etiqueta-campo" htmlFor="entrevista-titulo">
                {t('agenda.tituloCampo')}
              </label>
              <input
                id="entrevista-titulo"
                name="titulo"
                type="text"
                className="control-campo"
                maxLength={140}
                value={formulario.titulo}
                onChange={modificar}
                disabled={guardando}
              />
            </div>
            <div>
              <label className="etiqueta-campo" htmlFor="entrevista-inicio">
                {t('agenda.inicio')}
              </label>
              <input
                id="entrevista-inicio"
                name="fechaInicio"
                type="datetime-local"
                className="control-campo"
                value={formulario.fechaInicio}
                onChange={modificar}
                disabled={guardando}
              />
              {errores.fechaInicio && <p className="error-campo">{errores.fechaInicio}</p>}
            </div>
            <div>
              <label className="etiqueta-campo" htmlFor="entrevista-fin">
                {t('agenda.termino')}
              </label>
              <input
                id="entrevista-fin"
                name="fechaFin"
                type="datetime-local"
                className="control-campo"
                value={formulario.fechaFin}
                onChange={modificar}
                disabled={guardando}
              />
              {errores.fechaFin && <p className="error-campo">{errores.fechaFin}</p>}
            </div>
            <div>
              <label className="etiqueta-campo" htmlFor="entrevista-lugar">
                {t('agenda.lugar')}
              </label>
              <input
                id="entrevista-lugar"
                name="lugar"
                type="text"
                className="control-campo"
                maxLength={180}
                value={formulario.lugar}
                onChange={modificar}
                disabled={guardando}
              />
            </div>
            <div>
              <label className="etiqueta-campo" htmlFor="entrevista-notas">
                {t('agenda.notas')}
              </label>
              <textarea
                id="entrevista-notas"
                name="notas"
                className="control-campo"
                rows={3}
                maxLength={2000}
                value={formulario.notas}
                onChange={modificar}
                disabled={guardando}
              />
              {errores.notas && <p className="error-campo">{errores.notas}</p>}
            </div>
          </div>

          <footer className="modal-pie">
            <button type="button" className="boton boton-secundario" onClick={onCerrar} disabled={guardando}>
              {t('comun.cancelar')}
            </button>
            <button type="submit" className="boton boton-primario" disabled={guardando}>
              {guardando ? t('agenda.guardando') : esEdicion ? t('agenda.guardarCambios') : t('agenda.agendar')}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
