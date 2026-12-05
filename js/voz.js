/**
 * Micrófono de KODAMA (Android y navegador): convierte la voz en texto, sin guardar datos.
 * Lo usa el laboratorio de voz (js/voz-lab.js). El intérprete viejo que vivía aquí se quitó
 * en la ronda 3 (diciembre 2026): ahora entiende el laboratorio (experiments/voz-conversacional/v2).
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
  let finalizarWeb = null;

  function dictarWeb(Constructor) {
    return new Promise(function (resolve, reject) {
      const reconocimiento = new Constructor();
      let terminado = false;
      const resultados = [];
      function terminar(error) {
        if (terminado) return;
        terminado = true;
        cancelarWeb = null;
        finalizarWeb = null;
        reconocimiento.onresult = reconocimiento.onerror = reconocimiento.onnomatch = reconocimiento.onend = null;
        const texto = resultados.filter(Boolean).join(' ').trim();
        if (error || !texto) {
          const fallo=new Error(error || 'sin_texto');
          if(texto)fallo.textoParcial=texto;
          reject(fallo);
        }
        else resolve(texto);
      }
      reconocimiento.lang = 'es-BO';
      reconocimiento.continuous = true;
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
      reconocimiento.onerror = function (evento) { terminar(evento.error === 'no-speech' && resultados.some(Boolean) ? null : evento.error || 'error_web'); };
      reconocimiento.onnomatch = function () { terminar(resultados.some(Boolean) ? null : 'sin_texto'); };
      reconocimiento.onend = function () { terminar(); };
      cancelarWeb = function () {
        terminar('aborted');
        try { reconocimiento.abort(); } catch (_) { /* ya terminó */ }
      };
      finalizarWeb = function () {
        if (terminado || typeof reconocimiento.stop !== 'function') return false;
        try { reconocimiento.stop(); return true; } catch (_) { return false; }
      };
      try { reconocimiento.start(); } catch (error) { terminar(error.name || 'error_web'); }
    });
  }

  async function dictarInterno() {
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

  async function dictar(contexto={}) {
    const H=global.KodamaVozHistorial;
    const token=H?.iniciar('dictado',{motor:contexto.motor||'actual',modo:contexto.modo||(plataformaNativa()?'android':'web'),origen:'voz',continuacion:contexto.continuacion===true});
    try{
      const texto=await dictarInterno();
      H?.terminar(token,{estado:'completo',reconocido:texto});
      return texto;
    }catch(error){
      const codigo=String(error?.message||'error');
      const detalle=/^(?:[a-zA-Z0-9_-]{1,80})$/.test(codigo)?codigo:'error_dictado';
      H?.terminar(token,{estado:detalle==='aborted'||detalle==='0'?'cancelado':'error',reconocido:error?.textoParcial,detalle});
      throw error;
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
    mensaje: mensaje,
    disponible: function () { return Boolean(obtenerPlugin() || constructorWeb()); },
    cancelar: function () { if (cancelarWeb) cancelarWeb(); },
    finalizar: function () { return finalizarWeb ? finalizarWeb() : false; }
  };

})(window);
