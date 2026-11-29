import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET ||= 'secreto-sanitizar';
const { sanitizarTextoPII } = await import('../src/services/ia/sanitizarPII.js');
const { normalizarRespuestaAnalisis } = await import('../src/services/ia/esquema.js');

test('sanitizarTextoPII reemplaza RUT chileno', () => {
  const texto = 'RUT: 12.345.678-9 y 98765432-1';
  const resultado = sanitizarTextoPII(texto);
  assert.ok(!resultado.includes('12.345.678-9'));
  assert.ok(resultado.includes('[RUT_OCULTO]'));
});

test('sanitizarTextoPII reemplaza emails', () => {
  const texto = 'Correo: juan.perez@email.com';
  const resultado = sanitizarTextoPII(texto);
  assert.ok(!resultado.includes('juan.perez@email.com'));
  assert.ok(resultado.includes('[EMAIL_OCULTO]'));
});

test('sanitizarTextoPII reemplaza telefonos chilenos', () => {
  const texto = 'Telefono: +56 9 1234 5678';
  const resultado = sanitizarTextoPII(texto);
  assert.ok(!resultado.includes('1234 5678'));
  assert.ok(resultado.includes('[TELEFONO_OCULTO]'));
});

test('sanitizarTextoPII maneja null/undefined', () => {
  assert.equal(sanitizarTextoPII(null), '');
  assert.equal(sanitizarTextoPII(undefined), '');
});

test('normalizarRespuestaAnalisis normaliza version numerica', () => {
  const datos = { version: 1, resumen: 'a'.repeat(20), anosExperienciaEstimados: '5.7', palabrasClaveDetectadas: ['Python', 'python', 'SQL', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x'], afinidad: { score: 78.6, nivel: 'ALTO', justificacion: 'ok' }, fortalezas: [{ titulo: 't', evidencia: 'e' }], brechas: [{ titulo: 'b', evidencia: 'e' }], competencias: [{ id: 'c', nombre: 'C', nivel: 4.2, evidencia: 'ev', confianza: 80 }], preguntasEntrevista: [{ pregunta: 'p', objetivo: 'o', competenciaId: 'c' }], recomendacion: { codigo: 'APROBAR', texto: 't' }, confianza: 82, advertencias: null };
  const norm = normalizarRespuestaAnalisis(datos);
  assert.equal(norm.version, '1.0');
  assert.equal(norm.anosExperienciaEstimados, 6);
  assert.equal(norm.palabrasClaveDetectadas.length, 25);
  assert.equal(norm.afinidad.score, 79);
  assert.equal(norm.afinidad.nivel, 'alto');
  assert.equal(norm.fortalezas[0].documento, 'CV');
  assert.equal(norm.brechas[0].documento, 'CV');
  assert.equal(norm.competencias[0].nivel, 4);
  assert.equal(norm.competencias[0].evidencia.length, 1);
  assert.ok(norm.competencias[0].confianza <= 1);
  assert.equal(norm.recomendacion.codigo, 'avanzar');
  assert.ok(norm.confianza <= 1);
  assert.deepEqual(norm.advertencias, []);
});