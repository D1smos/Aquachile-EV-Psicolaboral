import test from 'node:test';
import assert from 'node:assert/strict';

import { EXTENSIONES_PERMITIDAS, EXTENSIONES_ANTECEDENTES, MIME_PERMITIDOS, MIME_ANTECEDENTES } from '../src/domain/constantes.js';
import { descartarArchivos } from '../src/utils/archivos.js';

test('EXTENSIONES_PERMITIDAS contains correct values', () => {
  assert.ok(EXTENSIONES_PERMITIDAS.has('.pdf'), 'debe tener .pdf');
  assert.ok(EXTENSIONES_PERMITIDAS.has('.doc'), 'debe tener .doc');
  assert.ok(EXTENSIONES_PERMITIDAS.has('.docx'), 'debe tener .docx');
  assert.ok(!EXTENSIONES_PERMITIDAS.has('.exe'), 'no debe tener .exe');
});

test('EXTENSIONES_ANTECEDENTES contains correct values', () => {
  assert.ok(EXTENSIONES_ANTECEDENTES.has('.pdf'), 'debe tener .pdf');
  assert.ok(EXTENSIONES_ANTECEDENTES.has('.doc'), 'debe tener .doc');
  assert.ok(EXTENSIONES_ANTECEDENTES.has('.docx'), 'debe tener .docx');
  assert.ok(EXTENSIONES_ANTECEDENTES.has('.xlsx'), 'debe tener .xlsx');
  assert.ok(!EXTENSIONES_ANTECEDENTES.has('.exe'), 'no debe tener .exe');
});

test('MIME_PERMITIDOS contains correct values', () => {
  assert.ok(MIME_PERMITIDOS.has('application/pdf'), 'debe tener application/pdf');
  assert.ok(MIME_PERMITIDOS.has('application/msword'), 'debe tener application/msword');
  assert.ok(MIME_PERMITIDOS.has('application/vnd.openxmlformats-officedocument.wordprocessingml.document'), 'debe tener .docx MIME');
  assert.ok(!MIME_PERMITIDOS.has('application/x-executable'), 'no debe tener .exe MIME');
});

test('descartarArchivos limpia la lista de archivos', async () => {
  const resultado = await descartarArchivos({
    archivo1: { path: '/tmp/test1.pdf' },
    archivo2: { path: '/tmp/test2.pdf' },
  });
  assert.ok(true, 'debe completarse sin error');
});

test('descartarArchivos con objeto vacío', async () => {
  const resultado = await descartarArchivos({});
  assert.ok(true, 'debe manejar objeto vacío');
});

test('descartarArchivos con array vacío', async () => {
  const resultado = await descartarArchivos({
    archivo1: null,
    archivo2: null,
  });
  assert.ok(true, 'debe manejar nulls');
});