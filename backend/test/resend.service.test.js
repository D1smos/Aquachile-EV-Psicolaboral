import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET ||= 'secreto-de-prueba';
process.env.RESEND_API_KEY = 're_test_key';

const { entorno } = await import('../src/config/entorno.js');
const { enviarCorreoResend, notificarNuevaPostulacion } = await import('../src/services/resend.service.js');

test('envío exitoso retorna enviado:true con id', async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ id: 'email_123' }),
  });
  try {
    const resultado = await enviarCorreoResend({ to: 'a@b.cl', subject: 'Hola', html: '<p>x</p>' });
    assert.equal(resultado.enviado, true);
    assert.equal(resultado.id, 'email_123');
  } finally {
    global.fetch = originalFetch;
  }
});

test('error HTTP retorna enviado:false con motivo', async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({
    ok: false,
    status: 422,
    json: async () => ({ message: 'invalid to' }),
  });
  try {
    const resultado = await enviarCorreoResend({ to: 'a@b.cl', subject: 'Hola', html: '<p>x</p>' });
    assert.equal(resultado.enviado, false);
    assert.match(resultado.motivo, /invalid to/);
  } finally {
    global.fetch = originalFetch;
  }
});

test('error de red retorna enviado:false con motivo', async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => {
    throw new Error('network down');
  };
  try {
    const resultado = await enviarCorreoResend({ to: 'a@b.cl', subject: 'Hola', html: '<p>x</p>' });
    assert.equal(resultado.enviado, false);
    assert.match(resultado.motivo, /network down/);
  } finally {
    global.fetch = originalFetch;
  }
});

test('sin RESEND_API_KEY retorna no configurado', async () => {
  const valorOriginal = entorno.resend.apiKey;
  entorno.resend.apiKey = '';
  try {
    const resultado = await enviarCorreoResend({ to: 'a@b.cl', subject: 'Hola', html: '<p>x</p>' });
    assert.equal(resultado.enviado, false);
    assert.match(resultado.motivo, /RESEND_API_KEY/);
  } finally {
    entorno.resend.apiKey = valorOriginal;
  }
});

test('sin destinatario retorna no configurado', async () => {
  const resultado = await enviarCorreoResend({ to: '', subject: 'Hola', html: '<p>x</p>' });
  assert.equal(resultado.enviado, false);
  assert.match(resultado.motivo, /destinatario/);
});

test('notificarNuevaPostulacion envía a postulante y encargado', async () => {
  const originalFetch = global.fetch;
  let llamadas = 0;
  global.fetch = async () => {
    llamadas += 1;
    return { ok: true, status: 200, json: async () => ({ id: `id_${llamadas}` }) };
  };
  try {
    const resultado = await notificarNuevaPostulacion({
      nombre: 'Ana',
      email: 'ana@b.cl',
      cargo: 'Monitor',
      folio: 'AQ-1',
    });
    assert.equal(resultado.postulante.enviado, true);
    assert.equal(resultado.encargado.enviado, true);
    assert.equal(llamadas, 2);
  } finally {
    global.fetch = originalFetch;
  }
});