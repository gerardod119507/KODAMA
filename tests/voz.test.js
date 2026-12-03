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

test('sin complemento nativo o sin API web no intenta grabar', async () => {
  const nativo = entorno(null);
  const web = entorno(servicio(), 'web');
  assert.equal(nativo.disponible(), false);
  assert.equal(web.disponible(), false);
  await assert.rejects(nativo.dictar(), /sin_plugin/);
  await assert.rejects(web.dictar(), /sin_web/);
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

function entornoWeb(opciones = {}) {
  let instancia;
  class Reconocimiento {
    constructor() { instancia = this; }
    start() { if (opciones.fallaInicio) throw new Error('inicio'); }
    abort() { this.abortado = true; if (this.onend) this.onend(); }
    stop() { this.finalizado = true; if (this.onend) this.onend(); }
  }
  const window = {
    isSecureContext: opciones.seguro !== false,
    [opciones.prefijo ? 'webkitSpeechRecognition' : 'SpeechRecognition']: Reconocimiento
  };
  if (opciones.android) window.Capacitor = {
    getPlatform: () => 'android', isPluginAvailable: () => false, Plugins: {}
  };
  vm.runInNewContext(codigo, { window });
  return { voz: window.KodamaVoz, instancia: () => instancia };
}

test('navegador webkit: reconoce un turno en español y espera el fin de la escucha', async () => {
  const e = entornoWeb({ prefijo: true });
  assert.equal(e.voz.disponible(), true);
  const promesa = e.voz.dictar();
  const r = e.instancia();
  assert.equal(r.lang, 'es-BO');
  assert.equal(r.continuous, true);
  assert.equal(r.interimResults, false);
  r.onresult({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: ' Hola prueba ' } }] });
  r.onend();
  assert.equal(await promesa, 'Hola prueba');
});

test('web maneja permisos, silencio y vuelve a aceptar otro turno', async () => {
  const e = entornoWeb();
  const p1 = e.voz.dictar();
  e.instancia().onerror({ error: 'not-allowed' });
  await assert.rejects(p1, /not-allowed/);
  const p2 = e.voz.dictar();
  e.instancia().onend();
  await assert.rejects(p2, /sin_texto/);
  const p3 = e.voz.dictar();
  e.instancia().onnomatch();
  await assert.rejects(p3, /sin_texto/);
});

test('web permite cancelar, bloquea turnos simultáneos y libera el reconocedor', async () => {
  const e = entornoWeb();
  const p = e.voz.dictar();
  const r = e.instancia();
  await assert.rejects(e.voz.dictar(), /ocupado/);
  e.voz.cancelar();
  assert.equal(r.abortado, true);
  assert.equal(r.onresult, null);
  await assert.rejects(p, /aborted/);
  const p2 = e.voz.dictar();
  e.instancia().onresult({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: 'Otra prueba' } }] });
  e.instancia().onend();
  assert.equal(await p2, 'Otra prueba');
});

test('no intenta usar el micrófono en un contexto web inseguro ni en APK antigua', async () => {
  const inseguro = entornoWeb({ seguro: false });
  const apk = entornoWeb({ android: true });
  assert.equal(inseguro.voz.disponible(), false);
  assert.equal(apk.voz.disponible(), false);
  await assert.rejects(inseguro.voz.dictar(), /sin_web/);
  await assert.rejects(apk.voz.dictar(), /sin_plugin/);
});

test('un error síncrono de inicio no bloquea el siguiente intento', async () => {
  const e = entornoWeb({ fallaInicio: true });
  await assert.rejects(e.voz.dictar(), /Error/);
  await assert.rejects(e.voz.dictar(), /Error/);
});

test('dictado continuo concatena varios resultados y finaliza por botón', async () => {
  const e=entornoWeb();const p=e.voz.dictar(),r=e.instancia();
  r.onresult({resultIndex:0,results:[{isFinal:true,0:{transcript:'Programa una clase'}}]});
  r.onresult({resultIndex:1,results:[{isFinal:true,0:{transcript:'Programa una clase'}},{isFinal:true,0:{transcript:'mañana a las tres'}}]});
  assert.equal(e.voz.finalizar(),true);assert.equal(r.finalizado,true);
  assert.equal(await p,'Programa una clase mañana a las tres');assert.equal(e.voz.finalizar(),false);
});
test('conserva segmentos finales si el servicio termina por silencio',async()=>{
 const e=entornoWeb(),p=e.voz.dictar(),r=e.instancia();r.onresult({resultIndex:0,results:[{isFinal:true,0:{transcript:'Texto anterior'}}]});r.onerror({error:'no-speech'});assert.equal(await p,'Texto anterior');
});
