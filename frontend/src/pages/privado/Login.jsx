import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useIdioma } from '../../context/IdiomaContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { validarCredenciales } from '../../utils/validaciones.js';

const CUENTAS_DEMO = [
  {
    rol: 'Evaluador',
    email: 'evaluador@aquachile.cl',
    password: 'AquaChile2026!',
  },
  {
    rol: 'Analista',
    email: 'analista@aquachile.cl',
    password: 'AquaChile2026!',
  },
];

const DOMINIO_CORPORATIVO = '@aquachile.cl';

export default function Login() {
  const { iniciarSesion, iniciarSesionEntraId, autenticado } = useAuth();
  const { t, traducirRol, traducirMensajeValidacion } = useIdioma();
  const { mostrarToast } = useToast();
  const navigate = useNavigate();
  const ubicacion = useLocation();

  const destino = ubicacion.state?.origen ?? '/dashboard';
  const [credenciales, setCredenciales] = useState({ email: '', password: '' });
  const [errores, setErrores] = useState({});
  const [errorServidor, setErrorServidor] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [verPassword, setVerPassword] = useState(false);
  const [correoEntraId, setCorreoEntraId] = useState('');
  const [errorEntraId, setErrorEntraId] = useState(null);
  const [enviandoEntraId, setEnviandoEntraId] = useState(false);

  const modificar = (evento) => {
    const { name, value } = evento.target;
    setCredenciales((previo) => ({ ...previo, [name]: value }));
    setErrores((previo) => ({ ...previo, [name]: undefined }));
  };

  const usarCuenta = (cuenta) => {
    setCredenciales({ email: cuenta.email, password: cuenta.password });
    setErrores({});
    setErrorServidor(null);
    mostrarToast(t('login.cuentaCargada', { rol: traducirRol(cuenta.rol).toLowerCase() }), 'info');
  };

  const destinoPorRol = (usuario) => (usuario?.rol === 'jefatura' ? '/jefatura' : destino);

  const enviar = async (evento) => {
    evento.preventDefault();
    const validacion = validarCredenciales(credenciales);
    setErrores(validacion.errores);
    setErrorServidor(null);

    if (!validacion.valido) {
      return;
    }

    setEnviando(true);
    try {
      const usuario = await iniciarSesion(credenciales);
      mostrarToast(t('login.bienvenido', { nombre: usuario.nombre }), 'exito');
      navigate(destinoPorRol(usuario), { replace: true });
    } catch (error) {
      setErrorServidor(error.message);
      mostrarToast(error.message, 'error');
    } finally {
      setEnviando(false);
    }
  };

  const enviarEntraId = async (evento) => {
    evento.preventDefault();
    const correo = correoEntraId.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(correo)) {
      setErrorEntraId(t('login.entraCorreoInvalido'));
      return;
    }
    if (!correo.endsWith(DOMINIO_CORPORATIVO)) {
      setErrorEntraId(t('login.entraDominioInvalido'));
      return;
    }

    setErrorEntraId(null);
    setEnviandoEntraId(true);
    try {
      const usuario = await iniciarSesionEntraId(correo);
      mostrarToast(t('login.bienvenido', { nombre: usuario.nombre }), 'exito');
      navigate(destinoPorRol(usuario), { replace: true });
    } catch (error) {
      const mensaje = error?.codigo === 400
        ? t('login.entraCorreoInvalido')
        : error?.codigo === 403
          ? t('login.entraNoAutorizado')
          : error.message;
      setErrorEntraId(mensaje);
      mostrarToast(mensaje, 'error');
    } finally {
      setEnviandoEntraId(false);
    }
  };

  if (autenticado) {
    return <Navigate to={destino} replace />;
  }

  return (
    <div className="pagina-login">
      <aside className="login-marca">
        <div className="login-marca-contenido">
          <span className="hero-etiqueta">{t('login.etiqueta')}</span>
          <h1>{t('login.titulo')}</h1>
          <p>{t('login.bajada')}</p>
          <ul className="login-beneficios">
            <li>
              <i className="bi bi-check2-circle" aria-hidden="true" /> {t('login.b1')}
            </li>
            <li>
              <i className="bi bi-check2-circle" aria-hidden="true" /> {t('login.b2')}
            </li>
            <li>
              <i className="bi bi-check2-circle" aria-hidden="true" /> {t('login.b3')}
            </li>
          </ul>
        </div>
      </aside>

      <section className="login-formulario">
        <form className="tarjeta-login" onSubmit={enviar} noValidate>
          <span className="login-eyebrow">{t('login.eyebrow')}</span>
          <h2>{t('login.titulo2')}</h2>
          <p className="login-ayuda">{t('login.ayuda')}</p>

          {errorServidor && (
            <div className="alerta alerta-error" role="alert">
              <i className="bi bi-exclamation-triangle" aria-hidden="true" /> {errorServidor}
            </div>
          )}

          <div className={`campo-formulario ${errores.email ? 'campo-con-error' : ''}`}>
            <label className="etiqueta-campo" htmlFor="email">
              {t('login.correo')}
            </label>
            <div className="campo-con-icono">
              <i className="bi bi-envelope" aria-hidden="true" />
              <input
                id="email"
                name="email"
                type="email"
                className="control-campo"
                autoComplete="username"
                maxLength={120}
                placeholder="nombre@aquachile.cl"
                value={credenciales.email}
                onChange={modificar}
                aria-invalid={Boolean(errores.email)}
              />
            </div>
            {errores.email && <small className="error-campo">{traducirMensajeValidacion(errores.email)}</small>}
          </div>

          <div className={`campo-formulario ${errores.password ? 'campo-con-error' : ''}`}>
            <label className="etiqueta-campo" htmlFor="password">
              {t('login.password')}
            </label>
            <div className="campo-con-icono">
              <i className="bi bi-lock" aria-hidden="true" />
              <input
                id="password"
                name="password"
                type={verPassword ? 'text' : 'password'}
                className="control-campo"
                autoComplete="current-password"
                maxLength={128}
                placeholder="••••••••"
                value={credenciales.password}
                onChange={modificar}
                aria-invalid={Boolean(errores.password)}
              />
              <button
                type="button"
                className="boton-ojo"
                aria-label={verPassword ? t('login.ocultar') : t('login.mostrar')}
                onClick={() => setVerPassword((visible) => !visible)}
              >
                <i className={`bi ${verPassword ? 'bi-eye-slash' : 'bi-eye'}`} aria-hidden="true" />
              </button>
            </div>
            {errores.password && <small className="error-campo">{traducirMensajeValidacion(errores.password)}</small>}
          </div>

          <button type="submit" className="boton boton-primario boton-lg w-100" disabled={enviando}>
            {enviando ? (
              <>
                <span className="spinner-border spinner-border-sm" aria-hidden="true" />{' '}
                {t('login.verificando')}
              </>
            ) : (
              t('login.entrar')
            )}
          </button>

          <Link className="enlace-volver" to="/postulacion">
            <i className="bi bi-arrow-left" aria-hidden="true" /> {t('login.volver')}
          </Link>

          <div className="login-demo login-entraid" role="group" aria-labelledby="login-entraid-titulo">
            <div className="login-demo-cabecera">
              <span className="login-demo-titulo" id="login-entraid-titulo">
                {t('login.entraTitulo')}
              </span>
              <span className="login-demo-nota">{t('login.entraNota')}</span>
            </div>

            {errorEntraId && (
              <div className="alerta alerta-error" role="alert">
                <i className="bi bi-exclamation-triangle" aria-hidden="true" /> {errorEntraId}
              </div>
            )}

            <div className="login-entraid-formulario">
              <div className={`campo-formulario ${errorEntraId ? 'campo-con-error' : ''}`}>
                <label className="etiqueta-campo" htmlFor="correoEntraId">
                  {t('login.entraCorreo')}
                </label>
                <div className="campo-con-icono">
                  <i className="bi bi-building" aria-hidden="true" />
                  <input
                    id="correoEntraId"
                    name="correoEntraId"
                    type="email"
                    className="control-campo"
                    autoComplete="username"
                    maxLength={120}
                    placeholder="nombre@aquachile.cl"
                    value={correoEntraId}
                    onChange={(evento) => {
                      setCorreoEntraId(evento.target.value);
                      setErrorEntraId(null);
                    }}
                    aria-invalid={Boolean(errorEntraId)}
                  />
                </div>
                {errorEntraId && <small className="error-campo">{errorEntraId}</small>}
              </div>

              <button type="button" className="boton boton-secundario w-100" disabled={enviandoEntraId} onClick={enviarEntraId}>
                {enviandoEntraId ? t('login.verificando') : t('login.entraBoton')}
              </button>
            </div>
          </div>

          <div className="login-demo" role="group" aria-labelledby="login-demo-titulo">
            <div className="login-demo-cabecera">
              <span className="login-demo-titulo" id="login-demo-titulo">
                {t('login.demo')}
              </span>
              <span className="login-demo-nota">{t('login.demoNota')}</span>
            </div>
            <ul className="login-demo-lista">
              {CUENTAS_DEMO.map((cuenta) => {
                const rol = traducirRol(cuenta.rol);
                return (
                  <li key={cuenta.email} className="login-demo-cuenta">
                    <div className="login-demo-datos">
                      <span className="login-demo-rol">{rol}</span>
                      <span className="login-demo-credenciales">{cuenta.email}</span>
                      <span className="login-demo-credenciales">
                        {t('login.demoPassword', { password: cuenta.password })}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="login-demo-usar"
                      onClick={() => usarCuenta(cuenta)}
                      aria-label={t('login.usarCuenta', { rol: rol.toLowerCase() })}
                    >
                      {t('login.usar')}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </form>
      </section>
    </div>
  );
}
