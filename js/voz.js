/**
 * Prueba de dictado nativo: no guarda, no interpreta comandos, no usa una API de pago.
 * El reconocimiento lo hace el servicio de Android, que puede necesitar internet.
 */
(function (global) {
  'use strict';

  function obtenerPlugin() {
    const cap = global.Capacitor;
    if (!cap || typeof cap.getPlatform !== 'function' || cap.getPlatform() !== 'android') return null;
    if (typeof cap.isPluginAvailable === 'function' && !cap.isPluginAvailable('SpeechRecognition')) return null;
    return (cap.Plugins && cap.Plugins.SpeechRecognition) || null;
  }

  let ocupado = false;
  async function dictar() {
    if (ocupado) throw new Error('ocupado');
    const plugin = obtenerPlugin();
    if (!plugin) throw new Error('sin_plugin');
    ocupado = true;
    try {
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
      case 'sin_permiso': return 'Permite el acceso al micrófono en los ajustes de Android y vuelve a intentar.';
      case 'sin_texto': return 'No se reconoció ninguna frase. Intenta otra vez.';
      case '0': return 'Dictado cancelado.';
      case 'ocupado': return 'Ya hay un dictado en curso.';
      default: return 'No se pudo reconocer la voz. Comprueba el servicio de dictado o la conexión e intenta otra vez.';
    }
  }

  global.KodamaVoz = { dictar: dictar, disponible: function () { return Boolean(obtenerPlugin()); } };

  const doc = global.document;
  if (!doc) return;
  const boton = doc.getElementById('voz-probar');
  const estado = doc.getElementById('voz-estado');
  const texto = doc.getElementById('voz-texto');
  if (!boton || !estado || !texto) return;
  if (!obtenerPlugin()) {
    boton.disabled = true;
    estado.textContent = mensaje(new Error('sin_plugin'));
    return;
  }
  boton.addEventListener('click', async function () {
    boton.disabled = true;
    texto.value = '';
    estado.textContent = 'Abriendo el reconocimiento de voz…';
    try {
      texto.value = await dictar();
      estado.textContent = 'Texto reconocido. No se guardó ningún dato.';
    } catch (error) {
      estado.textContent = mensaje(error);
    } finally {
      boton.disabled = false;
    }
  });
})(window);
