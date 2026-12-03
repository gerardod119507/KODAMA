'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const codigo = fs.readFileSync(path.join(__dirname, '../js/voz.js'), 'utf8');

function entorno(plugin, plataforma = 'android') {
  const window = { Capacitor: { getPlatform: () => plataforma, isPluginAvailable: () => Boolean(plugin),
    Plugins: { SpeechRecognition: plugin } } };
  vm.runInNewContext(codigo, { window });
  return window.KodamaVoz;
}
function servicio(cambios = {}) {
  return { available: async () => ({ available: true }),
    checkPermissions: async () => ({ speechRecognition: 'granted' }),
    requestPermissions: async () => ({ speechRecognition: 'granted' }),
    start: async () => ({ matches: ['  Clase de prueba  '] }), ...cambios };
}

test('sin complemento nativo y en web no intenta grabar', async () => {
  for (const voz of [entorno(null), entorno(servicio(), 'web')]) {
    assert.equal(voz.disponible(), false);
    await assert.rejects(voz.dictar(), /sin_plugin/);
  }
});

test('devuelve el texto final en español, con ventana nativa', async () => {
  const voz = entorno(servicio({ start: async (op) => {
    assert.equal(op.language, 'es-BO');
    assert.equal(op.popup, true);
    assert.equal(op.partialResults, false);
    return { matches: [' Clase de prueba '] };
  } }));
  assert.equal(await voz.dictar(), 'Clase de prueba');
});

test('pide permiso y no abre el micrófono si se deniega', async () => {
  let solicitudes = 0;
  const voz = entorno(servicio({
    checkPermissions: async () => ({ speechRecognition: 'prompt' }),
    requestPermissions: async () => { solicitudes++; return { speechRecognition: 'denied' }; },
    start: async () => { assert.fail('no debe grabar'); }
  }));
  await assert.rejects(voz.dictar(), /sin_permiso/);
  assert.equal(solicitudes, 1);
});

test('maneja servicio ausente y resultado vacío', async () => {
  await assert.rejects(entorno(servicio({ available: async () => ({ available: false }) })).dictar(), /sin_servicio/);
  await assert.rejects(entorno(servicio({ start: async () => ({ matches: [] }) })).dictar(), /sin_texto/);
});

test('evita sesiones simultáneas y permite reintentar tras cancelar', async () => {
  let llamadas = 0, cancelar;
  const voz = entorno(servicio({ start: async () => {
    if (++llamadas === 1) return new Promise((_, reject) => { cancelar = reject; });
    return { matches: ['segunda prueba'] };
  } }));
  const primera = voz.dictar();
  await assert.rejects(voz.dictar(), /ocupado/);
  const fallo = assert.rejects(primera, /0/);
  while (!cancelar) await Promise.resolve();
  cancelar(new Error('0'));
  await fallo;
  assert.equal(await voz.dictar(), 'segunda prueba');
});
