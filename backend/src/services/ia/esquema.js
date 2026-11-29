import { ErrorHttp } from '../../utils/ErrorHttp.js';

const errorEsquema = (detalle) => {
  const error = new ErrorHttp(`La IA devolvió un JSON inválido: ${detalle}`, 502, [
    { codigo: 'BAD_GATEWAY_IA', mensaje: detalle },
  ]);
  error.codigoIA = 'BAD_GATEWAY_IA';
  return error;
};

export const limpiarJson = (texto) => {
  let limpio = String(texto ?? '');
  // Eliminar bloques de razonamiento <think>...</think>
  limpio = limpio.replace(/<think>[\s\S]*?<\/think>/gi, '');
  // Eliminar fences markdown
  limpio = limpio.replace(/```(?:json)?/gi, '').replace(/```/g, '');
  limpio = limpio.trim();
  const inicio = limpio.indexOf('{');
  const fin = limpio.lastIndexOf('}');
  if (inicio === -1 || fin < inicio) {
    throw errorEsquema('no se encontró un objeto JSON');
  }
  return limpio.slice(inicio, fin + 1);
};

export const parsearRespuestaJson = (texto) => {
  try {
    return JSON.parse(limpiarJson(texto));
  } catch (error) {
    if (error.codigoIA === 'BAD_GATEWAY_IA') {
      throw error;
    }
    throw errorEsquema('el contenido no es JSON parseable');
  }
};

const esObjeto = (valor) => valor !== null && typeof valor === 'object' && !Array.isArray(valor);
const esTexto = (valor) => typeof valor === 'string';
const esNumero = (valor) => typeof valor === 'number' && Number.isFinite(valor);
const esEntero = (valor) => Number.isInteger(valor);
const esArreglo = (valor) => Array.isArray(valor);
const entre = (valor, minimo, maximo) => esNumero(valor) && valor >= minimo && valor <= maximo;

const exigir = (condicion, mensaje) => {
  if (!condicion) {
    throw errorEsquema(mensaje);
  }
};

const validarListaObjetos = (valor, nombre, campos) => {
  exigir(esArreglo(valor), `${nombre} debe ser un arreglo`);
  valor.forEach((item, indice) => {
    exigir(esObjeto(item), `${nombre}[${indice}] debe ser un objeto`);
    for (const campo of campos) {
      exigir(esTexto(item[campo]), `${nombre}[${indice}].${campo} debe ser texto`);
    }
  });
};

const normalizarVersion = (valor) => {
  if (valor === undefined || valor === null) return '1.0';
  if (typeof valor === 'number') return valor === 1 ? '1.0' : String(valor);
  const texto = String(valor).trim();
  return texto === '1' ? '1.0' : texto;
};

const normalizarResumen = (valor) => {
  if (typeof valor !== 'string') return valor;
  const recortado = valor.trim();
  return recortado.length > 900 ? recortado.slice(0, 900) : recortado;
};

const normalizarEntero = (valor, minimo = 0) => {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return null;
  return Math.max(minimo, Math.round(numero));
};

const normalizarPalabrasClave = (valor) => {
  if (!Array.isArray(valor)) return valor;
  const normalizadas = [...new Set(valor.map((p) => String(p).trim().toLowerCase()).filter(Boolean))];
  return normalizadas.slice(0, 25);
};

const normalizarAfinidadScore = (valor) => {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return null;
  const redondeado = Math.round(numero);
  return Math.max(0, Math.min(100, redondeado));
};

const normalizarAfinidadNivel = (nivel, score) => {
  const normalizado = String(nivel ?? '').toLowerCase().trim();
  if (['bajo', 'medio', 'alto'].includes(normalizado)) return normalizado;
  if (score < 40) return 'bajo';
  if (score < 70) return 'medio';
  return 'alto';
};

const normalizarListaObjetos = (valor) => {
  if (!Array.isArray(valor)) return valor;
  return valor.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
    return {
      ...item,
      documento: item.documento ? String(item.documento) : 'CV',
    };
  });
};

const normalizarCompetencias = (valor) => {
  if (!Array.isArray(valor)) return valor;
  return valor.map((competencia) => {
    if (!competencia || typeof competencia !== 'object' || Array.isArray(competencia)) return competencia;
    let nivel = Number(competencia.nivel);
    if (Number.isFinite(nivel)) {
      nivel = Math.max(1, Math.min(5, Math.round(nivel)));
    }
    let confianza = Number(competencia.confianza);
    if (Number.isFinite(confianza) && confianza > 1 && confianza <= 100) {
      confianza = confianza / 100;
    }
    let evidencia = competencia.evidencia;
    if (typeof evidencia === 'string') {
      evidencia = [evidencia];
    }
    return {
      ...competencia,
      nivel: Number.isFinite(nivel) ? nivel : competencia.nivel,
      confianza: Number.isFinite(confianza) ? confianza : competencia.confianza,
      evidencia,
    };
  });
};

const normalizarRecomendacionCodigo = (codigo) => {
  const texto = String(codigo ?? '').toLowerCase().trim();
  const mapa = { aprobar: 'avanzar', evaluar: 'revisar', rechazar: 'descartar' };
  return mapa[texto] ?? texto;
};

const normalizarConfianza = (valor, competencias) => {
  let numero = Number(valor);
  if (Number.isFinite(numero) && numero > 1 && numero <= 100) {
    numero = numero / 100;
  }
  if (Number.isFinite(numero)) return Math.max(0, Math.min(1, numero));
  if (Array.isArray(competencias) && competencias.length > 0) {
    const promedio = competencias.reduce((acc, c) => acc + (Number(c?.confianza) || 0), 0) / competencias.length;
    return Math.max(0, Math.min(1, promedio || 0.5));
  }
  return 0.5;
};

export const normalizarRespuestaAnalisis = (entrada) => {
  const datos = esTexto(entrada) ? parsearRespuestaJson(entrada) : entrada;
  if (!esObjeto(datos)) return datos;

  const normalizado = { ...datos };
  normalizado.version = normalizarVersion(normalizado.version);
  normalizado.resumen = normalizarResumen(normalizado.resumen);
  if (normalizado.anosExperienciaEstimados !== undefined) {
    const entero = normalizarEntero(normalizado.anosExperienciaEstimados, 0);
    if (entero !== null) normalizado.anosExperienciaEstimados = entero;
  }
  if (normalizado.palabrasClaveDetectadas !== undefined) {
    const pc = normalizarPalabrasClave(normalizado.palabrasClaveDetectadas);
    if (Array.isArray(pc)) normalizado.palabrasClaveDetectadas = pc;
  }
  if (esObjeto(normalizado.afinidad)) {
    const score = normalizarAfinidadScore(normalizado.afinidad.score);
    if (score !== null) {
      normalizado.afinidad = {
        ...normalizado.afinidad,
        score,
        nivel: normalizarAfinidadNivel(normalizado.afinidad.nivel, score),
      };
    }
  }
  normalizado.fortalezas = normalizarListaObjetos(normalizado.fortalezas);
  normalizado.brechas = normalizarListaObjetos(normalizado.brechas);
  normalizado.competencias = normalizarCompetencias(normalizado.competencias);
  if (esObjeto(normalizado.recomendacion)) {
    normalizado.recomendacion = {
      ...normalizado.recomendacion,
      codigo: normalizarRecomendacionCodigo(normalizado.recomendacion.codigo),
    };
  }
  normalizado.confianza = normalizarConfianza(normalizado.confianza, normalizado.competencias);
  if (normalizado.advertencias === undefined || normalizado.advertencias === null) {
    normalizado.advertencias = [];
  }
  return normalizado;
};

export const validarEsquemaAnalisis = (entrada) => {
  const datos = normalizarRespuestaAnalisis(entrada);
  exigir(esObjeto(datos), 'la respuesta debe ser un objeto');
  exigir(datos.version === '1.0', 'version debe ser "1.0"');
  exigir(esTexto(datos.resumen) && datos.resumen.length >= 10 && datos.resumen.length <= 900, 'resumen debe tener entre 10 y 900 caracteres');
  exigir(esEntero(datos.anosExperienciaEstimados) && datos.anosExperienciaEstimados >= 0, 'anosExperienciaEstimados debe ser un entero mayor o igual a 0');
  exigir(esArreglo(datos.palabrasClaveDetectadas), 'palabrasClaveDetectadas debe ser un arreglo');
  exigir(datos.palabrasClaveDetectadas.every(esTexto), 'palabrasClaveDetectadas solo admite textos');
  const palabrasClave = [...new Set(datos.palabrasClaveDetectadas.map((palabra) => palabra.trim().toLowerCase()).filter(Boolean))];
  exigir(palabrasClave.length <= 25, 'palabrasClaveDetectadas admite como máximo 25 elementos');

  exigir(esObjeto(datos.afinidad), 'afinidad debe ser un objeto');
  exigir(esNumero(datos.afinidad.score) && entre(datos.afinidad.score, 0, 100), 'afinidad.score debe ser un número entre 0 y 100');
  exigir(['bajo', 'medio', 'alto'].includes(datos.afinidad.nivel), 'afinidad.nivel no es válido');
  exigir(esTexto(datos.afinidad.justificacion), 'afinidad.justificacion debe ser texto');

  validarListaObjetos(datos.fortalezas, 'fortalezas', ['titulo', 'evidencia', 'documento']);
  validarListaObjetos(datos.brechas, 'brechas', ['titulo', 'evidencia', 'documento']);

  exigir(esArreglo(datos.competencias), 'competencias debe ser un arreglo');
  datos.competencias.forEach((competencia, indice) => {
    exigir(esObjeto(competencia), `competencias[${indice}] debe ser un objeto`);
    exigir(esTexto(competencia.id), `competencias[${indice}].id debe ser texto`);
    exigir(esTexto(competencia.nombre), `competencias[${indice}].nombre debe ser texto`);
    exigir(esEntero(competencia.nivel) && entre(competencia.nivel, 1, 5), `competencias[${indice}].nivel debe estar entre 1 y 5`);
    exigir(esArreglo(competencia.evidencia) && competencia.evidencia.every(esTexto), `competencias[${indice}].evidencia debe ser un arreglo de textos`);
    exigir(entre(competencia.confianza, 0, 1), `competencias[${indice}].confianza debe estar entre 0 y 1`);
  });

  validarListaObjetos(datos.preguntasEntrevista, 'preguntasEntrevista', ['pregunta', 'objetivo', 'competenciaId']);
  exigir(esObjeto(datos.recomendacion), 'recomendacion debe ser un objeto');
  exigir(['avanzar', 'revisar', 'descartar'].includes(datos.recomendacion.codigo), 'recomendacion.codigo no es válido');
  exigir(esTexto(datos.recomendacion.texto), 'recomendacion.texto debe ser texto');
  exigir(entre(datos.confianza, 0, 1), 'confianza debe estar entre 0 y 1');
  exigir(esArreglo(datos.advertencias) && datos.advertencias.every(esTexto), 'advertencias debe ser un arreglo de textos');

  return { ...datos, palabrasClaveDetectadas: palabrasClave };
};