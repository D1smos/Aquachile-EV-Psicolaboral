import test from 'node:test';
import assert from 'node:assert/strict';

// Test the archivos module functions directly

import { EXTENSIONES_PERMITIDAS, EXTENSIONES_ANTECEDENTES, MIME_PERMITIDOS, MIME_ANTECEDENTES } from '../src/domain/constantes.js';

test('EXTENSIONES_PERMITIDAS contains correct values', () => {
  assert.ok(EXTENSIONES_PERMITIDAS.has('.pdf'), 'debe tener .pdf');
  assert.ok(EXTENSIONES_PERMITIDAS.has('.doc'), 'debe tener .doc');
  assert.ok(EXTENSIONES_PERMITIDAS.has('.docx'), 'debe tener .docx');
  assert.ok(!EXTENSIONES_PERMITIDAS.has('.exe'), 'no debe tener .exe');
});

test('MIME_PERMITIDOS contains correct values', () => {
  assert.ok(MIME_PERMITIDOS.has('application/pdf'), 'debe tener application/pdf');
  assert.ok(MIME_PERMITIDOS.has('application/msword'), 'debe tener application/msword');
  assert.ok(MIME_PERMITIDOS.has('application/vnd.openxmlformats-officedocument.wordprocessingml.document'), 'debe tener .docx MIME');
  assert.ok(!MIME_PERMITIDOS.has('application/x-executable'), 'no debe tener .exe MIME');
});

test('validates extension is permitted', () => {
  const extension = '.pdf';
  const isPermitido = EXTENSIONES_PERMITIDAS.has(extension);
  assert.ok(isPermitido, 'PDF debe estar permitido');
});

test('validates MIME is permitted', () => {
  const mime = 'application/pdf';
  const isPermitido = MIME_PERMITIDOS.has(mime);
  assert.ok(isPermitido, 'application/pdf debe estar permitido');
});