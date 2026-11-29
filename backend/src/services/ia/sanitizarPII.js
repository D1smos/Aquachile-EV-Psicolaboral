// Sanitización de PII antes de enviar texto a OpenRouter
// Función pura: no muta el input original.

const PATRON_RUT = /\b\d{1,2}\.?\d{3}\.?\d{3}-?[\dkK]\b/g;
const PATRON_EMAIL = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
// Teléfonos chilenos: +56 9 XXXX XXXX, 9 XXXX XXXX, (+56)...
const PATRON_TELEFONO = /(?:\+?56\s?9\s?\d{4}\s?\d{4})|(?:\b9\s?\d{4}\s?\d{4}\b)|(?:\b\d{2}\s?\d{4}\s?\d{4}\b)/g;

export const sanitizarTextoPII = (texto) => {
  if (texto === null || texto === undefined) return '';
  let resultado = String(texto);
  resultado = resultado.replace(PATRON_RUT, '[RUT_OCULTO]');
  resultado = resultado.replace(PATRON_EMAIL, '[EMAIL_OCULTO]');
  resultado = resultado.replace(PATRON_TELEFONO, '[TELEFONO_OCULTO]');
  return resultado;
};
