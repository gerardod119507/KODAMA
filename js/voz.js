/**
 * Prueba de dictado para Android y navegador, sin guardar ni interpretar comandos.
 * Los servicios de reconocimiento del sistema o navegador pueden requerir internet.
 */
(function (global) {
  'use strict';

  function obtenerPlugin() {
    const cap = global.Capacitor;
    if (!cap || typeof cap.getPlatform !== 'function' || cap.getPlatform() !== 'android') return null;
    if (typeof cap.isPluginAvailable === 'function' && !cap.isPluginAvailable('SpeechRecognition')) return null;
    return (cap.Plugins && cap.Plugins.SpeechRecognition) || null;
  }

  function plataformaNativa() {
    const cap = global.Capacitor;
    return Boolean(cap && typeof cap.getPlatform === 'function' && cap.getPlatform() !== 'web');
  }

  function constructorWeb() {
    // No usar el reconocimiento web dentro de una APK antigua o sin permisos nativos.
    if (plataformaNativa() || global.isSecureContext === false) return null;
    const Constructor = global.SpeechRecognition || global.webkitSpeechRecognition;
    return typeof Constructor === 'function' ? Constructor : null;
  }

  let ocupado = false;
  let cancelarWeb = null;

  function dictarWeb(Constructor) {
    return new Promise(function (resolve, reject) {
      const reconocimiento = new Constructor();
      let terminado = false;
      const resultados = [];
      function terminar(error) {
        if (terminado) return;
        terminado = true;
        cancelarWeb = null;
        reconocimiento.onresult = reconocimiento.onerror = reconocimiento.onnomatch = reconocimiento.onend = null;
        const texto = resultados.filter(Boolean).join(' ').trim();
        if (error || !texto) reject(new Error(error || 'sin_texto'));
        else resolve(texto);
      }
      reconocimiento.lang = 'es-BO';
      reconocimiento.continuous = false;
      reconocimiento.interimResults = false;
      reconocimiento.maxAlternatives = 1;
      reconocimiento.onresult = function (evento) {
        for (let i = evento.resultIndex; i < evento.results.length; i++) {
          const r = evento.results[i];
          if (r.isFinal && r[0] && typeof r[0].transcript === 'string') {
            resultados[i] = r[0].transcript.trim();
          }
        }
      };
      reconocimiento.onerror = function (evento) { terminar(evento.error || 'error_web'); };
      reconocimiento.onnomatch = function () { terminar('sin_texto'); };
      reconocimiento.onend = function () { terminar(); };
      cancelarWeb = function () {
        terminar('aborted');
        try { reconocimiento.abort(); } catch (_) { /* ya terminó */ }
      };
      try { reconocimiento.start(); } catch (error) { terminar(error.name || 'error_web'); }
    });
  }

  async function dictar() {
    if (ocupado) throw new Error('ocupado');
    const plugin = obtenerPlugin();
    const Constructor = constructorWeb();
    if (!plugin && !Constructor) throw new Error(plataformaNativa() ? 'sin_plugin' : 'sin_web');
    ocupado = true;
    try {
      if (!plugin) return await dictarWeb(Constructor);
      const disponible = await plugin.available();
      if (!disponible || disponible.available !== true) throw new Error('sin_servicio');
      let permiso = await plugin.checkPermissions();
      if (!permiso || permiso.speechRecognition !== 'granted') {
        permiso = await plugin.requestPermissions();
      }
      if (!permiso || permiso.speechRecognition !== 'granted') throw new Error('sin_permiso');
      // La ventana nativa devuelve el resultado final y permite cancelar.
      // Evita la escucha continua y no usa resultados parciales.
      const resultado = await plugin.start({
        language: 'es-BO',
        maxResults: 1,
        prompt: 'Di una frase de prueba',
        partialResults: false,
        popup: true
      });
      const texto = resultado && Array.isArray(resultado.matches)
        ? resultado.matches.find(function (t) { return typeof t === 'string' && t.trim(); }) : '';
      if (!texto) throw new Error('sin_texto');
      return texto.trim();
    } finally {
      ocupado = false;
    }
  }

  function mensaje(error) {
    switch (error && error.message) {
      case 'sin_plugin': return 'Necesitas una APK de Android con reconocimiento de voz.';
      case 'sin_servicio': return 'El servicio de reconocimiento de voz no está disponible en este teléfono.';
      case 'sin_web': return 'El dictado no está disponible aquí. Abre KODAMA por HTTPS en Chrome u otro navegador compatible.';
      case 'not-allowed':
      case 'NotAllowedError':
      case 'service-not-allowed': return 'Permite el acceso al micrófono desde el navegador y vuelve a intentar.';
      case 'audio-capture': return 'No se pudo acceder al micrófono. Comprueba que esté conectado y disponible.';
      case 'network': return 'El servicio de dictado no tiene conexión. Intenta otra vez.';
      case 'language-not-supported': return 'El servicio no admite el español de Bolivia en este dispositivo.';
      case 'no-speech':
      case 'no-match':
      case 'language-unavailable': return 'No se pudo reconocer la frase en español. Intenta otra vez.';
      case 'sin_permiso': return 'Permite el acceso al micrófono en los ajustes de Android y vuelve a intentar.';
      case 'sin_texto': return 'No se reconoció ninguna frase. Intenta otra vez.';
      case 'aborted':
      case '0': return 'Dictado cancelado.';
      case 'ocupado': return 'Ya hay un dictado en curso.';
      default: return 'No se pudo reconocer la voz. Comprueba el servicio de dictado o la conexión e intenta otra vez.';
    }
  }

  global.KodamaVoz = {
    dictar: dictar,
    disponible: function () { return Boolean(obtenerPlugin() || constructorWeb()); },
    cancelar: function () { if (cancelarWeb) cancelarWeb(); }
  };

  const doc = global.document;
  if (!doc) return;
  const boton = doc.getElementById('voz-probar');
  const estado = doc.getElementById('voz-estado');
  const texto = doc.getElementById('voz-texto');
  if (!boton || !estado || !texto) return;
  const cancelar = doc.getElementById('voz-cancelar');
  if (!global.KodamaVoz.disponible()) {
    boton.disabled = true;
    estado.textContent = mensaje(new Error(plataformaNativa() ? 'sin_plugin' : 'sin_web'));
    return;
  }
  if (cancelar) cancelar.addEventListener('click', global.KodamaVoz.cancelar);
  if (typeof global.addEventListener === 'function') {
    global.addEventListener('pagehide', global.KodamaVoz.cancelar);
  }
  boton.addEventListener('click', async function () {
    boton.disabled = true;
    texto.value = '';
    estado.textContent = 'Escuchando… Di una frase de prueba.';
    if (cancelar && constructorWeb()) cancelar.hidden = false;
    try {
      texto.value = await dictar();
      estado.textContent = 'Texto reconocido. No se guardó ningún dato.';
    } catch (error) {
      estado.textContent = mensaje(error);
    } finally {
      boton.disabled = false;
      if (cancelar) cancelar.hidden = true;
    }
  });
})(window);
