import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { useIdioma } from '../context/IdiomaContext.jsx';
import {
  LIMITE_ARCHIVO_MB,
  archivoCvValido,
  esCorreoValido,
  esRutValido,
  esTelefonoValido,
  formatearRut,
  formatearTelefono,
} from '../utils/validaciones.js';

const EXTENSIONES_ANTECEDENTE = ['pdf', 'doc', 'docx', 'xlsx'];

const FORM_INICIAL = {
  nombre: '',
  rut: '',
  correo: '',
  telefono: '',
  familiaCargo: '',
  cargo: '',
  aniosExperiencia: '',
  formacion: '',
  disponibilidad: '',
  motivacion: '',
};

const extensionDe = (nombre) => String(nombre ?? '').split('.').pop()?.toLowerCase() ?? '';

const antecedenteValido = (archivo) =>
  Boolean(archivo) &&
  EXTENSIONES_ANTECEDENTE.includes(extensionDe(archivo.name)) &&
  archivo.size <= LIMITE_ARCHIVO_MB * 1024 * 1024;

export default function ModalNuevoCandidato({ catalogo, candidatoExistente = null, onCerrar, onGuardado }) {
  const { mostrarToast } = useToast();
  const { t, traducirMensajeValidacion } = useIdioma();
  const esEdicion = Boolean(candidatoExistente);
  const [formulario, setFormulario] = useState(() =>
    esEdicion
      ? {
          nombre: candidatoExistente.nombre ?? '',
          rut: candidatoExistente.rut ?? '',
          correo: candidatoExistente.correo ?? '',
          telefono: candidatoExistente.telefono ?? '',
          familiaCargo: candidatoExistente.familiaCargo ?? '',
          cargo: candidatoExistente.cargo ?? '',
          aniosExperiencia: String(candidatoExistente.aniosExperiencia ?? ''),
          formacion: candidatoExistente.formacion ?? '',
          disponibilidad: candidatoExistente.disponibilidad ?? '',
          motivacion: candidatoExistente.motivacion ?? '',
        }
      : FORM_INICIAL,
  );
  const [cv, setCv] = useState(null);
  const [antecedentes, setAntecedentes] = useState([]);
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);

  const familias = Object.keys(catalogo?.familiasCargos ?? {});
  const cargos = catalogo?.familiasCargos?.[formulario.familiaCargo] ?? [];

  useEffect(() => {
    const alPulsarTecla = (evento) => {
      if (evento.key === 'Escape') {
        onCerrar();
      }
    };
    document.addEventListener('keydown', alPulsarTecla);
    return () => document.removeEventListener('keydown', alPulsarTecla);
  }, [onCerrar]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  const modificar = (evento) => {
    const { name, value } = evento.target;
    setFormulario((previo) => ({
      ...previo,
      [name]:
        name === 'rut'
          ? formatearRut(value)
          : name === 'telefono'
            ? formatearTelefono(value)
            : value,
      ...(name === 'familiaCargo' ? { cargo: '' } : {}),
    }));
  };

  const validar = () => {
    const fallos = {};
    if (String(formulario.nombre).trim().length < 4) {
      fallos.nombre = t('modales.errorNombre');
    }
    if (!esRutValido(formulario.rut)) {
      fallos.rut = t('modales.errorRut');
    }
    if (!esCorreoValido(formulario.correo)) {
      fallos.correo = t('modales.errorCorreo');
    }
    if (!esTelefonoValido(formulario.telefono)) {
      fallos.telefono = t('modales.errorTelefono');
    }
    if (!formulario.familiaCargo) {
      fallos.familiaCargo = t('modales.errorFamilia');
    }
    if (!formulario.cargo) {
      fallos.cargo = t('modales.errorCargo');
    }
    const anios = Number(formulario.aniosExperiencia);
    if (!Number.isInteger(anios) || anios < 0 || anios > 45) {
      fallos.aniosExperiencia = t('modales.errorAnios');
    }
    if (!formulario.formacion) {
      fallos.formacion = t('modales.errorFormacion');
    }
    if (!formulario.disponibilidad) {
      fallos.disponibilidad = t('modales.errorDisponibilidad');
    }
    if (String(formulario.motivacion ?? '').length > 500) {
      fallos.motivacion = t('modales.errorMotivacion');
    }
    if (cv && !archivoCvValido(cv)) {
      fallos.cv = t('modales.errorCv');
    }
    const malos = antecedentes.filter((archivo) => !antecedenteValido(archivo));
    if (malos.length > 0) {
      fallos.antecedentes = t('modales.errorAntecedentes');
    }
    setErrores(fallos);
    return Object.keys(fallos).length === 0;
  };

  const enviar = async (evento) => {
    evento.preventDefault();
    if (!validar() || enviando) {
      return;
    }
    setEnviando(true);
    try {
      if (esEdicion) {
        const respuesta = await api.put(`/candidatos/${candidatoExistente.id}`, formulario);
        mostrarToast(respuesta.mensaje, 'exito');
        onGuardado(respuesta.candidato, true);
        return;
      }
      const datos = new FormData();
      for (const [clave, valor] of Object.entries(formulario)) {
        datos.append(clave, valor);
      }
      if (cv) {
        datos.append('cv', cv);
      }
      for (const archivo of antecedentes) {
        datos.append('antecedentes', archivo);
      }
      const respuesta = await api.post('/candidatos', datos);
      mostrarToast(respuesta.mensaje, 'exito');
      onGuardado(respuesta.candidato, false);
    } catch (error) {
      mostrarToast(error.message, 'error');
    } finally {
      setEnviando(false);
    }
  };

  const campo = (nombre, etiqueta, tipo = 'text', props = {}) => (
    <div>
      <label className="etiqueta-campo" htmlFor={`nuevo-${nombre}`}>
        {etiqueta}
      </label>
      <input
        id={`nuevo-${nombre}`}
        name={nombre}
        type={tipo}
        className="control-campo"
        value={formulario[nombre]}
        onChange={modificar}
        disabled={enviando}
        {...props}
      />
      {errores[nombre] && <p className="error-campo">{traducirMensajeValidacion(errores[nombre])}</p>}
    </div>
  );

  return (
    <div className="modal-overlay" role="presentation" onMouseDown={onCerrar}>
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-label={t('modales.ariaRegistrar')}
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <header className="modal-cabecera">
          <div>
            <span className="modal-eyebrow">{t('modales.registroInterno')}</span>
            <h3 className="modal-titulo">{esEdicion ? t('modales.editarCandidato') : t('modales.nuevoCandidato')}</h3>
            <p className="modal-subtitulo">
              {esEdicion
                ? t('modales.folio', { folio: candidatoExistente.folio })
                : t('modales.cvOpcional')}
            </p>
          </div>
          <button type="button" className="boton-icono" aria-label={t('modales.cerrarRegistro')} onClick={onCerrar}>
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </header>

        <form className="modal-cuerpo" onSubmit={enviar} noValidate>
          <div className="rejilla-campos">
            {campo('nombre', t('modales.nombre'), 'text', { maxLength: 80 })}
            {campo('rut', t('postulacion.rut'), 'text', {
              placeholder: '12.345.678-5',
              inputMode: 'text',
              autoCapitalize: 'characters',
              spellCheck: false,
              maxLength: 12,
            })}
            {campo('correo', t('modales.correo'), 'email', { maxLength: 120 })}
            {campo('telefono', t('modales.telefono'), 'tel', {
              placeholder: '9 1234 5678',
              maxLength: 12,
            })}
            <div>
              <label className="etiqueta-campo" htmlFor="nuevo-familiaCargo">
                {t('modales.familiaCargo')}
              </label>
              <select
                id="nuevo-familiaCargo"
                name="familiaCargo"
                className="control-campo"
                value={formulario.familiaCargo}
                onChange={modificar}
                disabled={enviando}
              >
                <option value="">{t('comun.selecciona')}</option>
                {familias.map((familia) => (
                  <option key={familia} value={familia}>
                    {familia}
                  </option>
                ))}
              </select>
              {errores.familiaCargo && <p className="error-campo">{traducirMensajeValidacion(errores.familiaCargo)}</p>}
            </div>
            <div>
              <label className="etiqueta-campo" htmlFor="nuevo-cargo">
                {t('modales.cargo')}
              </label>
              <select
                id="nuevo-cargo"
                name="cargo"
                className="control-campo"
                value={formulario.cargo}
                onChange={modificar}
                disabled={enviando || cargos.length === 0}
              >
                <option value="">{t('comun.selecciona')}</option>
                {cargos.map((cargo) => (
                  <option key={cargo} value={cargo}>
                    {cargo}
                  </option>
                ))}
              </select>
              {errores.cargo && <p className="error-campo">{traducirMensajeValidacion(errores.cargo)}</p>}
            </div>
            {campo('aniosExperiencia', t('modales.aniosExperiencia'), 'number', { min: 0, max: 45 })}
            <div>
              <label className="etiqueta-campo" htmlFor="nuevo-formacion">
                {t('modales.formacion')}
              </label>
              <select
                id="nuevo-formacion"
                name="formacion"
                className="control-campo"
                value={formulario.formacion}
                onChange={modificar}
                disabled={enviando}
              >
                <option value="">{t('comun.selecciona')}</option>
                {(catalogo?.formaciones ?? []).map((formacion) => (
                  <option key={formacion} value={formacion}>
                    {formacion}
                  </option>
                ))}
              </select>
              {errores.formacion && <p className="error-campo">{traducirMensajeValidacion(errores.formacion)}</p>}
            </div>
            <div>
              <label className="etiqueta-campo" htmlFor="nuevo-disponibilidad">
                {t('modales.disponibilidad')}
              </label>
              <select
                id="nuevo-disponibilidad"
                name="disponibilidad"
                className="control-campo"
                value={formulario.disponibilidad}
                onChange={modificar}
                disabled={enviando}
              >
                <option value="">{t('comun.selecciona')}</option>
                {(catalogo?.disponibilidades ?? []).map((disponibilidad) => (
                  <option key={disponibilidad} value={disponibilidad}>
                    {disponibilidad}
                  </option>
                ))}
              </select>
              {errores.disponibilidad && <p className="error-campo">{traducirMensajeValidacion(errores.disponibilidad)}</p>}
            </div>
            <div>
              <label className="etiqueta-campo" htmlFor="nuevo-motivacion">
                {t('modales.motivacion')}
              </label>
              <textarea
                id="nuevo-motivacion"
                name="motivacion"
                className="control-campo"
                rows={2}
                maxLength={500}
                value={formulario.motivacion}
                onChange={modificar}
                disabled={enviando}
              />
              {errores.motivacion && <p className="error-campo">{traducirMensajeValidacion(errores.motivacion)}</p>}
            </div>
            {!esEdicion && (
              <>
                <div>
                  <label className="etiqueta-campo" htmlFor="nuevo-cv">
                    {t('modales.cv')}
                  </label>
              <input
                id="nuevo-cv"
                type="file"
                className="control-campo"
                accept=".pdf,.doc,.docx"
                onChange={(evento) => setCv(evento.target.files?.[0] ?? null)}
                disabled={enviando}
              />
              {errores.cv && <p className="error-campo">{traducirMensajeValidacion(errores.cv)}</p>}
            </div>
            <div>
              <label className="etiqueta-campo" htmlFor="nuevo-antecedentes">
                {t('modales.antecedentes')}
              </label>
              <input
                id="nuevo-antecedentes"
                type="file"
                multiple
                className="control-campo"
                accept=".pdf,.doc,.docx,.xlsx"
                onChange={(evento) => setAntecedentes([...(evento.target.files ?? [])])}
                disabled={enviando}
              />
              {errores.antecedentes && <p className="error-campo">{traducirMensajeValidacion(errores.antecedentes)}</p>}
            </div>
              </>
            )}
          </div>

          <footer className="modal-pie">
            <button type="button" className="boton boton-secundario" onClick={onCerrar} disabled={enviando}>
              {t('comun.cancelar')}
            </button>
            <button type="submit" className="boton boton-primario" disabled={enviando}>
              {enviando ? t('comun.guardando') : esEdicion ? t('modales.guardarCambios') : t('modales.registrar')}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
