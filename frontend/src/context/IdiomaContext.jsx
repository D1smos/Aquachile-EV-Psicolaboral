import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { traducciones } from '../i18n/traducciones.js';

export const CLAVE_IDIOMA = 'aquachile_idioma';

const normalizarIdioma = (valor) => (valor === 'en' ? 'en' : 'es');

const leerIdiomaGuardado = () => {
  try {
    return normalizarIdioma(localStorage.getItem(CLAVE_IDIOMA));
  } catch {
    return 'es';
  }
};

const buscarTexto = (idioma, clave) => {
  const partes = String(clave).split('.');
  let nodo = traducciones[idioma];
  for (const parte of partes) {
    if (nodo == null) {
      return undefined;
    }
    nodo = nodo[parte];
  }
  return typeof nodo === 'string' ? nodo : undefined;
};

export const interpolar = (texto, parametros) => {
  if (!parametros) {
    return texto;
  }
  return String(texto).replace(/\{(\w+)\}/g, (coincidencia, nombre) =>
    Object.prototype.hasOwnProperty.call(parametros, nombre)
      ? String(parametros[nombre])
      : coincidencia,
  );
};

export const crearTraductor = (idioma) => (clave, parametros) => {
  const texto = buscarTexto(idioma, clave) ?? buscarTexto('es', clave) ?? clave;
  return interpolar(texto, parametros);
};

const traducirDesde = (idioma, modulo, valor) => {
  if (valor == null || valor === '') {
    return valor;
  }
  return buscarTexto(idioma, `${modulo}.${valor}`) ?? valor;
};

const MENSAJES_VALIDACION = {
  'Ingresa tu nombre y apellido': 'nombre',
  'Ingresa el nombre y apellido': 'nombre',
  'El nombre no puede superar 80 caracteres': 'nombreLargo',
  'Ingresa un RUT válido, por ejemplo 12.345.678-5': 'rut',
  'Ingresa un RUT válido': 'rut',
  'Ingresa un correo electrónico válido': 'correo',
  'Ingresa un teléfono móvil de 9 dígitos que comience por 9': 'telefono',
  'Ingresa un móvil de 9 dígitos que comience por 9': 'telefonoManual',
  'Selecciona la familia del cargo': 'familia',
  'Selecciona el cargo al que postulas': 'cargo',
  'Selecciona el cargo': 'cargo',
  'Indica entre 0 y 45 años de experiencia': 'experiencia',
  'Indica entre 0 y 45 años': 'anosManual',
  'Selecciona tu formación académica': 'formacion',
  'Selecciona la formación': 'formacion',
  'Selecciona tu disponibilidad': 'disponibilidad',
  'Selecciona la disponibilidad': 'disponibilidad',
  'La motivación no puede superar los 500 caracteres': 'motivacion',
  'Máximo 500 caracteres': 'motivacionManual',
  'Debes aceptar la política de privacidad para postular': 'privacidad',
  'Adjunta tu CV en formato PDF, DOC o DOCX': 'cv',
  'Formato no permitido o supera los 5 MB. Usa PDF, DOC o DOCX.': 'cvFormato',
  'El CV debe ser PDF, DOC o DOCX de hasta 5 MB': 'errorCv',
  'Solo PDF, DOC, DOCX o XLSX de hasta 5 MB': 'antecedentes',
  'La contraseña debe tener al menos 6 caracteres': 'password',
};

const traducirMensajeValidacion = (idioma, mensaje) => {
  const clave = MENSAJES_VALIDACION[mensaje];
  return clave ? buscarTexto(idioma, `validaciones.${clave}`) ?? mensaje : mensaje;
};

/*
 * Respaldo seguro: cualquier componente que use useIdioma() sin estar dentro
 * de <IdiomaProvider> sigue mostrando español y no rompe los tests existentes.
 */
const valorRespaldo = {
  idioma: 'es',
  setIdioma: () => {},
  alternarIdioma: () => {},
  t: crearTraductor('es'),
  traducirEstado: (valor) => traducirDesde('es', 'estados', valor),
  traducirIdoneidad: (valor) => traducirDesde('es', 'idoneidad', valor),
  traducirRol: (valor) => traducirDesde('es', 'roles', valor),
  traducirMensajeValidacion: (mensaje) => mensaje,
};

const IdiomaContext = createContext(null);

export function IdiomaProvider({ children, idiomaInicial }) {
  const [idioma, setEstadoIdioma] = useState(() =>
    normalizarIdioma(idiomaInicial ?? leerIdiomaGuardado()),
  );

  const setIdioma = useCallback((nuevo) => {
    setEstadoIdioma(normalizarIdioma(nuevo));
  }, []);

  const alternarIdioma = useCallback(() => {
    setEstadoIdioma((previo) => (previo === 'es' ? 'en' : 'es'));
  }, []);

  useEffect(() => {
    document.documentElement.lang = idioma;
    try {
      localStorage.setItem(CLAVE_IDIOMA, idioma);
    } catch {
      // El navegador puede bloquear localStorage: el idioma sigue en memoria.
    }
  }, [idioma]);

  const valor = useMemo(
    () => ({
      idioma,
      setIdioma,
      alternarIdioma,
      t: crearTraductor(idioma),
      traducirEstado: (valorEstado) => traducirDesde(idioma, 'estados', valorEstado),
      traducirIdoneidad: (valorIdoneidad) => traducirDesde(idioma, 'idoneidad', valorIdoneidad),
      traducirRol: (valorRol) => traducirDesde(idioma, 'roles', valorRol),
      traducirMensajeValidacion: (mensaje) => traducirMensajeValidacion(idioma, mensaje),
    }),
    [idioma, setIdioma, alternarIdioma],
  );

  return <IdiomaContext.Provider value={valor}>{children}</IdiomaContext.Provider>;
}

export function useIdioma() {
  return useContext(IdiomaContext) ?? valorRespaldo;
}

export default IdiomaContext;
