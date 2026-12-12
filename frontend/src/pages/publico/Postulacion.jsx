import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useIdioma } from '../../context/IdiomaContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { api } from '../../services/api.js';
import {
  LIMITE_ARCHIVO_MB,
  archivoCvValido,
  formatearRut,
  formatearTelefono,
  validarPostulacion,
} from '../../utils/validaciones.js';

const FORM_INICIAL = {
  nombre: '',
  rut: '',
  correo: '',
  telefono: '',
  familiaCargo: '',
  cargo: '',
  ofertaId: '',
  formacion: '',
  disponibilidad: '',
  aniosExperiencia: '',
  motivacion: '',
  aceptaPrivacidad: false,
  consentimientoTranscripcion: false,
};

const ARCHIVOS_MAXIMOS = 4;

function Campo({ id, etiqueta, error, children, ayuda }) {
  const { traducirMensajeValidacion } = useIdioma();
  return (
    <div className={`campo-formulario ${error ? 'campo-con-error' : ''}`}>
      <label className="etiqueta-campo" htmlFor={id}>
        {etiqueta}
      </label>
      {children}
      {ayuda && !error && <small className="ayuda-campo">{ayuda}</small>}
      {error && (
        <small className="error-campo" id={`${id}-error`}>
          <i className="bi bi-exclamation-circle" aria-hidden="true" /> {traducirMensajeValidacion(error)}
        </small>
      )}
    </div>
  );
}

export default function Postulacion() {
  const [searchParams] = useSearchParams();
  const { t, traducirEstado, traducirMensajeValidacion } = useIdioma();
  const { mostrarToast } = useToast();
  const [formulario, setFormulario] = useState(FORM_INICIAL);
  const [cv, setCv] = useState(null);
  const [antecedentes, setAntecedentes] = useState([]);
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(null);
  const [catalogo, setCatalogo] = useState(null);
  const [errorCatalogo, setErrorCatalogo] = useState(null);
  const [ofertas, setOfertas] = useState([]);
  const [errorOfertas, setErrorOfertas] = useState(null);
  const [cargandoOfertas, setCargandoOfertas] = useState(true);

  const cargarCatalogo = async () => {
    setErrorCatalogo(null);
    try {
      setCatalogo(await api.get('/catalogos'));
    } catch (error) {
      setErrorCatalogo(error.message);
    }
  };

  const cargarOfertas = async () => {
    setErrorOfertas(null);
    setCargandoOfertas(true);
    try {
      const respuesta = await api.ofertasPublicas();
      setOfertas(Array.isArray(respuesta?.ofertas) ? respuesta.ofertas : []);
    } catch (error) {
      setErrorOfertas(error.message);
      setOfertas([]);
    } finally {
      setCargandoOfertas(false);
    }
  };

  useEffect(() => {
    cargarCatalogo();
    cargarOfertas();
  }, []);

  useEffect(() => {
    if (!catalogo) return;
    const ofertaId = searchParams.get('oferta_id') ?? searchParams.get('ofertaId');
    const cargo = searchParams.get('cargo');
    const familiaSolicitada =
      searchParams.get('familiaCargo') ?? searchParams.get('categoria') ?? '';
    if (!ofertaId && !cargo && !familiaSolicitada) return;

    const ofertaPublicada = ofertas.find((item) => item.id === ofertaId);
    const cargoReal = ofertaPublicada?.titulo ?? cargo ?? '';
    const familiaCargo =
      (ofertaPublicada?.familiaCargo && catalogo.familiasCargos[ofertaPublicada.familiaCargo] !== undefined
        ? ofertaPublicada.familiaCargo
        : catalogo.familiasCargos[familiaSolicitada] !== undefined
          ? familiaSolicitada
          : Object.keys(catalogo.familiasCargos).find((familia) =>
              catalogo.familiasCargos[familia].includes(cargoReal),
            ) ?? '');

    setFormulario((previo) => ({
      ...previo,
      ofertaId: ofertaId ?? previo.ofertaId,
      cargo: cargoReal || previo.cargo,
      familiaCargo: familiaCargo || previo.familiaCargo,
    }));
  }, [catalogo, ofertas, searchParams]);

  useEffect(() => {
    const ofertaId = searchParams.get('oferta_id') ?? searchParams.get('ofertaId');
    if (!ofertaId || searchParams.get('cargo') || typeof api.ofertaPublica !== 'function') {
      return undefined;
    }
    let vigente = true;
    const cargarOferta = async () => {
      try {
        const datos = await api.ofertaPublica(ofertaId);
        if (!vigente || !datos?.oferta) return;
        const oferta = datos.oferta;
        const familiaCargo = catalogo?.familiasCargos[oferta.familiaCargo]
          ? oferta.familiaCargo
          : Object.keys(catalogo?.familiasCargos ?? {}).find((familia) =>
              catalogo.familiasCargos[familia].includes(oferta.titulo),
            ) ?? oferta.familiaCargo;
        setFormulario((previo) => ({
          ...previo,
          ofertaId,
          cargo: oferta.titulo,
          familiaCargo: familiaCargo || previo.familiaCargo,
        }));
      } catch {
        // Si la oferta no está disponible, se mantiene el formulario editable.
      }
    };
    cargarOferta();
    return () => {
      vigente = false;
    };
  }, [catalogo, searchParams]);

  const modificar = (evento) => {
    const { name, value, type, checked } = evento.target;

    if (name === 'rut') {
      setFormulario((previo) => ({ ...previo, rut: formatearRut(value) }));
      return;
    }
    if (name === 'telefono') {
      setFormulario((previo) => ({ ...previo, telefono: formatearTelefono(value) }));
      return;
    }
    if (name === 'familiaCargo') {
      setFormulario((previo) => ({ ...previo, familiaCargo: value, cargo: '', ofertaId: '' }));
      return;
    }
    if (name === 'cargo') {
      const ofertaSeleccionada = ofertas.find(
        (item) => item.titulo === value && (!formulario.familiaCargo || item.familiaCargo === formulario.familiaCargo),
      );
      setFormulario((previo) => ({
        ...previo,
        cargo: value,
        ofertaId: ofertaSeleccionada?.id ?? '',
        familiaCargo: ofertaSeleccionada?.familiaCargo ?? previo.familiaCargo,
      }));
      return;
    }
    if (name === 'aceptaPrivacidad' || name === 'consentimientoTranscripcion') {
      setFormulario((previo) => ({ ...previo, [name]: type === 'checkbox' ? checked : value }));
      return;
    }
    setFormulario((previo) => ({ ...previo, [name]: value }));
  };

  const seleccionarCv = (evento) => {
    const archivo = evento.target.files?.[0] ?? null;
    if (archivo && !archivoCvValido(archivo)) {
      setCv(null);
      evento.target.value = '';
      setErrores((previo) => ({
        ...previo,
        cv: t('postulacion.errorCv', { n: LIMITE_ARCHIVO_MB }),
      }));
      mostrarToast(t('postulacion.toastCv'), 'error');
      return;
    }
    setErrores((previo) => ({ ...previo, cv: undefined }));
    setCv(archivo);
  };

  const seleccionarAntecedentes = (evento) => {
    const seleccionados = Array.from(evento.target.files ?? []);
    if (seleccionados.length > ARCHIVOS_MAXIMOS) {
      mostrarToast(t('postulacion.toastMaximo', { n: ARCHIVOS_MAXIMOS }), 'advertencia');
      setAntecedentes(seleccionados.slice(0, ARCHIVOS_MAXIMOS));
      return;
    }
    setAntecedentes(seleccionados);
  };

  const limpiar = () => {
    setFormulario(FORM_INICIAL);
    setCv(null);
    setAntecedentes([]);
    setErrores({});
    setEnviado(null);
  };

  const enviar = async (evento) => {
    evento.preventDefault();

    const validacion = validarPostulacion(formulario, { cv });
    setErrores(validacion.errores);
    if (!validacion.valido) {
      mostrarToast(t('postulacion.toastRevisa'), 'advertencia');
      return;
    }

    setEnviando(true);
    const datos = new FormData();
    Object.entries(formulario).forEach(([clave, valor]) => {
      if (clave === 'ofertaId') return;
      if (typeof valor === 'boolean') {
        datos.append(clave, String(valor));
      } else {
        datos.append(clave, valor);
      }
    });
    if (formulario.ofertaId) {
      datos.append('ofertaId', formulario.ofertaId);
    }
    datos.append('cv', cv);
    antecedentes.forEach((archivo) => datos.append('antecedentes', archivo));

    try {
      const respuesta = await api.post('/postulaciones', datos);
      try {
        localStorage.setItem(
          'aquachile_ultima_postulacion',
          JSON.stringify({ ...respuesta.candidato, rut: formulario.rut }),
        );
      } catch {
        // Ignorar si el navegador bloquea localStorage
      }
      setEnviado(respuesta.candidato);
      mostrarToast(t('postulacion.toastEnviada'), 'exito');
    } catch (error) {
      if (Array.isArray(error.detalle)) {
        const porCampo = Object.fromEntries(error.detalle.map((item) => [item.campo, item.mensaje]));
        setErrores((previo) => ({ ...previo, ...porCampo }));
      }
      mostrarToast(error.message, 'error');
    } finally {
      setEnviando(false);
    }
  };

  if (enviado) {
    return (
      <section className="seccion-confirmacion">
        <div className="tarjeta-confirmacion">
          <span className="confirmacion-icono" aria-hidden="true">
            <i className="bi bi-check-lg" />
          </span>
          <h1>{t('postulacion.registrada')}</h1>
          <p className="confirmacion-folio">
            {t('postulacion.folioSeguimiento')} <strong>{enviado.folio}</strong>
          </p>
          <p>
            {t('postulacion.graciasPre')} <strong>{enviado.nombre}</strong>
            {t('postulacion.graciasMedio')} <strong>{enviado.cargo}</strong>{' '}
            {t('postulacion.graciasEstado')} <em>{traducirEstado(enviado.estado)}</em>
            {t('postulacion.graciasFin')}
          </p>
          <div className="confirmacion-acciones">
            <Link to="/consulta" className="boton boton-primario">
              {t('postulacion.consultarEstado')}
            </Link>
            <button type="button" className="boton boton-secundario" onClick={limpiar}>
              {t('postulacion.otra')}
            </button>
          </div>
        </div>
      </section>
    );
  }

  const familias = catalogo ? Object.keys(catalogo.familiasCargos) : [];
  const ofertasVisibles = ofertas.filter(
    (oferta) => !formulario.familiaCargo || oferta.familiaCargo === formulario.familiaCargo,
  );
  const cargos = ofertasVisibles.length
    ? [...new Map(ofertasVisibles.map((oferta) => [oferta.titulo, oferta])).values()]
    : (catalogo?.familiasCargos[formulario.familiaCargo] ?? []).map((cargo) => ({
        id: '',
        titulo: cargo,
        familiaCargo: formulario.familiaCargo,
        ubicacion: '',
        modalidad: '',
      }));
  const ofertaBloqueada = Boolean(formulario.ofertaId && (searchParams.get('oferta_id') || searchParams.get('ofertaId')));

  return (
    <div className="pagina-postulacion">
      <section className="hero-postulacion hero-postulacion-foto">
        <div className="contenedor">
          <span className="hero-etiqueta">{t('postulacion.etiqueta')}</span>
          <h1>{t('postulacion.titulo')}</h1>
          <p>{t('postulacion.bajada')}</p>
        </div>
      </section>

      <section className="contenedor contenido-formulario">
        <form className="formulario-postulacion" onSubmit={enviar} noValidate>
          <fieldset className="bloque-formulario">
            <legend>
              <span className="bloque-numero">1</span> {t('postulacion.datosPersonales')}
            </legend>
            <div className="rejilla-campos">
              <Campo id="nombre" etiqueta={t('postulacion.nombre')} error={errores.nombre}>
                <input
                  id="nombre"
                  name="nombre"
                  type="text"
                  className="control-campo"
                  autoComplete="name"
                  maxLength={80}
                  placeholder="Ej: María José González"
                  value={formulario.nombre}
                  onChange={modificar}
                  aria-invalid={Boolean(errores.nombre)}
                />
              </Campo>

              <Campo id="rut" etiqueta={t('postulacion.rut')} error={errores.rut}>
                <input
                  id="rut"
                  name="rut"
                  type="text"
                  className="control-campo"
                  inputMode="text"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={12}
                  placeholder="12.345.678-5"
                  value={formulario.rut}
                  onChange={modificar}
                  aria-invalid={Boolean(errores.rut)}
                />
              </Campo>

              <Campo id="correo" etiqueta={t('postulacion.correo')} error={errores.correo}>
                <input
                  id="correo"
                  name="correo"
                  type="email"
                  className="control-campo"
                  autoComplete="email"
                  maxLength={120}
                  placeholder="nombre@correo.cl"
                  value={formulario.correo}
                  onChange={modificar}
                  aria-invalid={Boolean(errores.correo)}
                />
              </Campo>

              <Campo
                id="telefono"
                etiqueta={t('postulacion.telefono')}
                error={errores.telefono}
                ayuda={t('postulacion.telefonoAyuda')}
              >
                <input
                  id="telefono"
                  name="telefono"
                  type="tel"
                  className="control-campo"
                  autoComplete="tel"
                  inputMode="numeric"
                  maxLength={12}
                  placeholder="9 1234 5678"
                  value={formulario.telefono}
                  onChange={modificar}
                  aria-invalid={Boolean(errores.telefono)}
                />
              </Campo>
            </div>
          </fieldset>

          <fieldset className="bloque-formulario">
            <legend>
              <span className="bloque-numero">2</span> {t('postulacion.cargoPostulado')}
            </legend>

            {formulario.ofertaId && formulario.cargo && (
              <div className="aviso-oferta-postulacion" role="status">
                <i className="bi bi-briefcase-fill" aria-hidden="true" />
                <span>
                  {t('postulacion.postulandoOferta')} <strong>{formulario.cargo}</strong>
                  {formulario.familiaCargo ? ` · ${formulario.familiaCargo}` : ''}
                </span>
              </div>
            )}

            {!catalogo && !errorCatalogo && (
              <p className="estado-carga">
                <span className="spinner-border spinner-border-sm" aria-hidden="true" />{' '}
                {t('postulacion.cargandoCatalogo')}
              </p>
            )}

            {errorCatalogo && (
              <div className="alerta alerta-error" role="alert">
                <p>{errorCatalogo}</p>
                <button type="button" className="boton boton-secundario boton-sm" onClick={cargarCatalogo}>
                  {t('comun.reintentar')}
                </button>
              </div>
            )}

            {catalogo && (
              <div className="rejilla-campos">
                <Campo
                  id="familiaCargo"
                  etiqueta={t('postulacion.familiaCargo')}
                  error={errores.familiaCargo}
                >
                  <select
                    id="familiaCargo"
                    name="familiaCargo"
                    className="control-campo"
                    value={formulario.familiaCargo}
                    onChange={modificar}
                    disabled={ofertaBloqueada}
                    aria-invalid={Boolean(errores.familiaCargo)}
                  >
                    <option value="">{t('postulacion.seleccionaFamilia')}</option>
                    {familias.map((familia) => (
                      <option key={familia} value={familia}>
                        {familia}
                      </option>
                    ))}
                  </select>
                </Campo>

                <Campo id="cargo" etiqueta={t('postulacion.cargo')} error={errores.cargo}>
                  <select
                    id="cargo"
                    name="cargo"
                    className="control-campo"
                    value={formulario.cargo}
                    onChange={modificar}
                    disabled={ofertaBloqueada || (ofertas.length === 0 && !formulario.familiaCargo)}
                    aria-invalid={Boolean(errores.cargo)}
                    aria-describedby={errores.cargo ? 'cargo-error' : undefined}
                  >
                    <option value="">
                      {cargandoOfertas
                        ? t('postulacion.cargandoOfertas')
                        : ofertas.length > 0
                          ? t('postulacion.seleccionaCargo')
                          : formulario.familiaCargo
                            ? t('postulacion.seleccionaCargo')
                            : t('postulacion.eligeFamilia')}
                    </option>
                    {cargos.map((cargo) => {
                      const detalle = [cargo.ubicacion, cargo.modalidad].filter(Boolean).join(' · ');
                      const valor = cargo.titulo;
                      return (
                        <option key={cargo.id || `${valor}-${detalle}`} value={valor}>
                          {detalle ? `${valor} — ${detalle}` : valor}
                        </option>
                      );
                    })}
                  </select>
                  {!cargandoOfertas && errorOfertas && (
                    <small className="ayuda-campo" role="status">
                      {t('postulacion.errorOfertas')}
                    </small>
                  )}
                  {!cargandoOfertas && !errorOfertas && ofertas.length === 0 && (
                    <small className="ayuda-campo" role="status">
                      {t('postulacion.sinOfertas')}
                    </small>
                  )}
                </Campo>

                <Campo
                  id="formacion"
                  etiqueta={`${t('postulacion.formacion')} *`}
                  error={errores.formacion}
                >
                  <select
                    id="formacion"
                    name="formacion"
                    className="control-campo"
                    required
                    value={formulario.formacion}
                    onChange={modificar}
                    aria-invalid={Boolean(errores.formacion)}
                    aria-describedby={errores.formacion ? 'formacion-error' : undefined}
                  >
                    <option value="">{t('postulacion.selecciona')}</option>
                    {catalogo.formaciones.map((formacion) => (
                      <option key={formacion} value={formacion}>
                        {formacion}
                      </option>
                    ))}
                  </select>
                </Campo>

                <Campo
                  id="disponibilidad"
                  etiqueta={t('postulacion.disponibilidad')}
                  error={errores.disponibilidad}
                >
                  <select
                    id="disponibilidad"
                    name="disponibilidad"
                    className="control-campo"
                    value={formulario.disponibilidad}
                    onChange={modificar}
                    aria-invalid={Boolean(errores.disponibilidad)}
                  >
                    <option value="">{t('postulacion.selecciona')}</option>
                    {catalogo.disponibilidades.map((disponibilidad) => (
                      <option key={disponibilidad} value={disponibilidad}>
                        {disponibilidad}
                      </option>
                    ))}
                  </select>
                </Campo>
              </div>
            )}
          </fieldset>

          <fieldset className="bloque-formulario">
            <legend>
              <span className="bloque-numero">3</span> {t('postulacion.experiencia')}
            </legend>
            <div className="rejilla-campos">
              <Campo
                id="aniosExperiencia"
                etiqueta={t('postulacion.aniosExperiencia')}
                error={errores.aniosExperiencia}
              >
                <input
                  id="aniosExperiencia"
                  name="aniosExperiencia"
                  type="number"
                  min={0}
                  max={45}
                  className="control-campo"
                  placeholder="Ej: 4"
                  value={formulario.aniosExperiencia}
                  onChange={modificar}
                  aria-invalid={Boolean(errores.aniosExperiencia)}
                />
              </Campo>

              <Campo
                id="motivacion"
                etiqueta={t('postulacion.motivacion')}
                error={errores.motivacion}
                ayuda={t('postulacion.caracteres', { n: formulario.motivacion.length })}
              >
                <textarea
                  id="motivacion"
                  name="motivacion"
                  className="control-campo"
                  rows={3}
                  maxLength={500}
                  placeholder={t('postulacion.motivacionPlaceholder')}
                  value={formulario.motivacion}
                  onChange={modificar}
                />
              </Campo>
            </div>
          </fieldset>

          <fieldset className="bloque-formulario">
            <legend>
              <span className="bloque-numero">4</span> {t('postulacion.documentos')}
            </legend>
            <div className="rejilla-campos">
              <Campo
                id="cv"
                etiqueta={t('postulacion.cv')}
                error={errores.cv}
                ayuda={t('postulacion.cvAyuda', { n: LIMITE_ARCHIVO_MB })}
              >
                <div className="zona-archivo">
                  <i className="bi bi-upload" aria-hidden="true" />
                  <input
                    id="cv"
                    name="cv"
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={seleccionarCv}
                  />
                  <span>{cv ? cv.name : t('postulacion.arrastraCv')}</span>
                </div>
              </Campo>

              <Campo
                id="antecedentes"
                etiqueta={t('postulacion.antecedentes')}
                ayuda={t('postulacion.antecedentesAyuda', { n: ARCHIVOS_MAXIMOS })}
              >
                <div className="zona-archivo">
                  <i className="bi bi-paperclip" aria-hidden="true" />
                  <input
                    id="antecedentes"
                    name="antecedentes"
                    type="file"
                    multiple
                    accept=".pdf,.doc,.docx"
                    onChange={seleccionarAntecedentes}
                  />
                  <span>
                    {antecedentes.length > 0
                      ? t(
                          antecedentes.length === 1
                            ? 'postulacion.archivoSeleccionado'
                            : 'postulacion.archivosSeleccionados',
                          { n: antecedentes.length },
                        )
                      : t('postulacion.certificados')}
                  </span>
                </div>
              </Campo>
            </div>
          </fieldset>

          <div className="campo-consentimiento">
            <input
              id="consentimientoTranscripcion"
              name="consentimientoTranscripcion"
              type="checkbox"
              checked={formulario.consentimientoTranscripcion}
              onChange={modificar}
            />
            <label htmlFor="consentimientoTranscripcion">
              {t('postulacion.consentimientoTranscripcion')}
            </label>
          </div>

          <div className={`campo-consentimiento ${errores.aceptaPrivacidad ? 'campo-con-error' : ''}`}>
            <input
              id="aceptaPrivacidad"
              name="aceptaPrivacidad"
              type="checkbox"
              checked={formulario.aceptaPrivacidad}
              onChange={modificar}
              aria-invalid={Boolean(errores.aceptaPrivacidad)}
              aria-describedby={errores.aceptaPrivacidad ? 'aceptaPrivacidad-error' : undefined}
            />
            <label htmlFor="aceptaPrivacidad">
              {t('postulacion.consentimientoPre')}{' '}
              <Link to="/privacidad" target="_blank" rel="noreferrer">
                {t('postulacion.politica')}
              </Link>{' '}
              {t('postulacion.consentimientoPost')}
            </label>
            {errores.aceptaPrivacidad && (
              <small className="error-campo" id="aceptaPrivacidad-error">
                <i className="bi bi-exclamation-circle" aria-hidden="true" />{' '}
                {traducirMensajeValidacion(errores.aceptaPrivacidad)}
              </small>
            )}
          </div>

          <div className="pie-formulario">
            <p className="nota-privacidad">
              <i className="bi bi-shield-check" aria-hidden="true" /> {t('postulacion.nota')}
            </p>
            <button type="submit" className="boton boton-primario boton-lg" disabled={enviando}>
              {enviando ? (
                <>
                  <span className="spinner-border spinner-border-sm" aria-hidden="true" />{' '}
                  {t('postulacion.enviando')}
                </>
              ) : (
                <>
                  {t('postulacion.enviar')}{' '}
                  <i className="bi bi-arrow-right" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
