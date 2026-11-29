import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cifrarToken, descifrarToken } from '../../src/services/google/cifrado.js';

test('cifrarToken y descifrarToken: texto plano', () => {
  const original = 'mi-token-secreto-123';
  const cifrado = cifrarToken(original);
  assert.notEqual(cifrado, original, 'el texto cifrado no debe ser igual al original');
  assert.equal(typeof cifrado, 'string', 'debe devolver una cadena');
  const descifrado = descifrarToken(cifrado);
  assert.equal(descifrado, original, 'debe descifrar al valor original');
});

test('cifrarToken: lanza error si no hay texto', () => {
  assert.throws(() => cifrarToken(''));
  assert.throws(() => cifrarToken(null));
  assert.throws(() => cifrarToken(undefined));
});

test('descifrarToken: lanza error si el texto no tiene el formato esperado', () => {
  assert.throws(() => descifrarToken(''));
  assert.throws(() => descifrarToken('solo-un-segmento'));
  assert.throws(() => descifrarToken('a.b'));
  assert.throws(() => descifrarToken(null));
});

test('cifrarToken y descifrarToken: varios valores', () => {
  const valores = ['token-1', 'token-2', 'token-con-espacios y signos !@#$'];
  for (const original of valores) {
    const cifrado = cifrarToken(original);
    const descifrado = descifrarToken(cifrado);
    assert.equal(descifrado, original);
  }
});

test('cifrarToken produce salida diferente cada vez (aleatoriedad IV)', () => {
  const texto = 'mismo-texto';
  const c1 = cifrarToken(texto);
  const c2 = cifrarToken(texto);
  assert.notEqual(c1, c2, 'dos cifrados del mismo texto deben ser diferentes debido al IV aleatorio');
  // Pero ambos deben descifrar al mismo valor
  assert.equal(descifrarToken(c1), texto);
  assert.equal(descifrarToken(c2), texto);
});
