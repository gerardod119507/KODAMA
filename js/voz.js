/**
 * Prueba de dictado para Android y navegador; intérprete de clases solo web, sin guardar datos.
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

  function crearInterprete() {
  const horas = {una:1,uno:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10,once:11,doce:12,trece:13,catorce:14,quince:15,dieciseis:16,diecisiete:17,dieciocho:18,diecinueve:19,veinte:20,veintiuno:21,veintiuna:21,veintidos:22,veintitres:23};
  const normal = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\b([ap])\s*\.\s*m\.?/g,'$1m').replace(/[¿?¡!,;]+/g,' ').replace(/\s+/g,' ').trim();
  const numero = s => /^\d+$/.test(s) ? Number(s) : horas[s];
  const dos = n => String(n).padStart(2,'0');
  function fecha(t, hoy) {
    const texto = t.replace(/\b(?:de|por|en) la manana\b/g,'');
    const relativa = /\b(pasado manana|manana|hoy)\b/.exec(texto);
    const exacta = /\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?\b/.exec(texto);
    const dias = ['domingo','lunes','martes','miercoles','jueves','viernes','sabado'];
    const semana = new RegExp('\\b('+dias.join('|')+')\\b').exec(texto);
    if (Number(Boolean(relativa))+Number(Boolean(exacta))+Number(Boolean(semana)) > 1) return {valor:null,problema:'Indica una sola fecha.'};
    if (/\b(?:ayer|anteayer)\b/.test(texto)) return {valor:null,problema:'Indica una fecha de hoy en adelante.'};
    const base = new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate());
    let d = new Date(base);
    if (relativa) d.setDate(d.getDate()+({hoy:0,manana:1,'pasado manana':2}[relativa[1]]));
    else if (exacta) {
      const y = exacta[3] ? Number(exacta[3]) : base.getFullYear(), m=Number(exacta[2]), a=Number(exacta[1]);
      d = new Date(y,m-1,a);
      if (d.getFullYear()!==y||d.getMonth()!==m-1||d.getDate()!==a) return {valor:null,problema:'Esa fecha no es válida.'};
    } else if (semana) {
      let delta=(dias.indexOf(semana[1])-base.getDay()+7)%7;
      if (/\bproximo\b/.test(texto)&&delta===0) delta=7;
      d.setDate(d.getDate()+delta);
    } else return {valor:null};
    if (d<base) return {valor:null,problema:'La fecha ya pasó; indica otra.'};
    return {valor:d.getFullYear()+'-'+dos(d.getMonth()+1)+'-'+dos(d.getDate())};
  }
  function hora(t, suelta, anterior) {
    const patron='(?:\\d{1,2}|'+Object.keys(horas).join('|')+')';
    const periodo='(?:am|pm|de la manana|de la tarde|de la noche|por la manana|por la tarde|por la noche)';
    const sufijo='(?:\\s*(?::\\s*(\\d{2})|y\\s+(media|cuarto|treinta|quince)))?\\s*('+periodo+')?';
    let m=new RegExp('\\ba la(?:s)?\\s+('+patron+')'+sufijo+'\\b').exec(t);
    if (!m) m=new RegExp('\\b(\\d{1,2}):(\\d{2})\\s*('+periodo+')?\\b').exec(t);
    let h,min=0,p;
    if (m && m.length===4) {h=numero(m[1]);min=Number(m[2]);p=m[3];}
    else if (m) {h=numero(m[1]);min=m[2]!==undefined?Number(m[2]):({media:30,cuarto:15,treinta:30,quince:15}[m[3]]||0);p=m[4];}
    else if (suelta) {
      m=new RegExp('^('+patron+')'+sufijo+'(?:\\s+horas?)?\\.?
    dictar: dictar,
    interpretar: interprete.turno,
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
  const interpretarPrueba = !plataformaNativa() ? instalarPrueba(global, doc, texto, boton, interprete) : null;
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
      if (interpretarPrueba) interpretarPrueba();
    } catch (error) {
      estado.textContent = mensaje(error);
    } finally {
      boton.disabled = false;
      if (cancelar) cancelar.hidden = true;
    }
  });
})(window);
).exec(t);
      if(m){h=numero(m[1]);min=m[2]!==undefined?Number(m[2]):({media:30,cuarto:15,treinta:30,quince:15}[m[3]]||0);p=m[4];}
      else if(anterior && new RegExp('^(?:'+periodo+'|manana|tarde|noche)\\.?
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
).test(t)) {h=anterior.h;min=anterior.min;p=t.replace(/\.$/,'');}
    }
    if (h===undefined) return {valor:null};
    if (h>23||h<0||min>59) return {valor:null,problema:'Esa hora no es válida.'};
    if (p) {
      if (h<1||h>12) return {valor:null,problema:'Usa una hora de 1 a 12 con AM/PM, o formato de 24 horas sin AM/PM.'};
      const pm=/(?:pm|tarde|noche)/.test(p);
      h=(h%12)+(pm?12:0);
    } else if (h>=1&&h<=12) return {valor:null,pendiente:{h,min},problema:'¿A las '+h+':'+dos(min)+' de la mañana o de la tarde/noche?'};
    return {valor:dos(h)+':'+dos(min)};
  }
  function alumno(t, suelto) {
    const m=/(?:\b(?:con|para)\s+(?:(?:el|la)\s+)?(?:alumn[oa]\s+)?|\balumn[oa]\s+)(.+?)(?=\s+(?:a la[s]?|hoy|manana|pasado manana|el (?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)|el \d|el dia|de la (?:manana|tarde|noche)|a \d)|$)/.exec(t);
    let s=m?m[1]:suelto?t:'';
    s=s.replace(/[.!?]+$/,'').trim();
    if (!s||s.length>100||/\d|\b(?:hoy|manana|tarde|noche|lunes|martes|miercoles|jueves|viernes|sabado|domingo|agenda|clase|pago|am|pm|no|cancelar)\b/.test(s)||/^(?:un|una|el|la|si|ok|listo)$/.test(s)) return null;
    return /^[a-zñ]+(?:[ '-][a-zñ]+)*$/.test(s)?s:null;
  }
  function turno(entrada, previo, hoy=new Date()) {
    const t=normal(entrada);
    const nuevo=/\b(?:agenda|agendar|programa|programar|crea|crear|anota|anotar|registra|registrar|quiero|necesito|pon|reserva)\b.*\bclase\b/.test(t);
    if (/^(?:cancelar|cancela|olvida|reinicia|empezar de nuevo)\b/.test(t)||/\bno\s+(?:agendes|agendar|programes|crear|crees|registres|anotes)\b/.test(t)) return {borrador:null,respuesta:'Prueba cancelada. No se guardó nada.'};
    if (/\b(?:pago|pagos|cobro|cobra|elimina|borra|modifica|cambia|reprograma|reagenda|confirma)\b/.test(t)) return {borrador:previo||null,respuesta:'En esta prueba solo entiendo solicitudes de agendar una clase. No ejecuto acciones.'};
    if (!nuevo&&!previo) return {borrador:null,respuesta:'Prueba: «Agenda una clase mañana a las diez de la mañana».'};
    if (/\b(?:dos|tres|varias|muchas)\s+clases\b|\bclases\b/.test(t)) return {borrador:previo||null,respuesta:'Indica una sola clase por vez.'};
    const b=nuevo?{alumno:null,fecha:null,hora:null,pendiente:null}:{...previo};
    const campo=b.alumno===null?'alumno':b.fecha===null?'fecha':b.hora===null?'hora':null;
    const f=fecha(t,hoy), h=hora(t,!nuevo&&campo==='hora',b.pendiente);
    const a=alumno(t,!nuevo&&campo==='alumno');
    if (a) b.alumno=a;
    if(f.valor)b.fecha=f.valor;
    if(f.problema)b.fecha=null;
    if(h.valor){b.hora=h.valor;b.pendiente=null;}
    if(h.problema){b.hora=null;b.pendiente=h.pendiente||null;}
    const falta=[];
    if(!b.alumno) falta.push('¿Con qué alumno?');
    if(!b.fecha) falta.push(f.problema||'¿Qué día será la clase?');
    if(!b.hora) falta.push(h.problema||(b.pendiente?'¿De la mañana o de la tarde/noche?':'¿A qué hora?'));
    const resumen='Clase | Alumno: '+(b.alumno||'pendiente')+' | Fecha: '+(b.fecha||'pendiente')+' | Hora: '+(b.hora||'pendiente');
    return {borrador:b,respuesta:resumen+'\n'+(falta.length?'Falta: '+falta.join(' '):'Vista previa completa. No se guardó ninguna clase.'),completo:falta.length===0};
  }
  return {turno};
}

  function instalarPrueba(global, doc, texto, boton, interpretar) {
  let borrador=null;
  const panel=doc.createElement('div');
  const aviso=doc.createElement('p'); aviso.className='nota'; aviso.textContent='Intérprete de instrucciones (solo prueba web). Usa nombres ficticios. No guarda datos. Puedes hablar o escribir una frase.';
  const probar=doc.createElement('button'); probar.type='button'; probar.textContent='Interpretar texto';
  const reiniciar=doc.createElement('button'); reiniciar.type='button'; reiniciar.className='secundario'; reiniciar.textContent='Nueva prueba';
  const resultado=doc.createElement('p'); resultado.setAttribute('role','status'); resultado.style.whiteSpace='pre-line';
  panel.append(aviso,probar,reiniciar,resultado); texto.insertAdjacentElement('afterend',panel);
  texto.readOnly=false;
  texto.placeholder='Agenda una clase mañana a las diez de la mañana';
  function procesar() {
    if(!texto.value.trim())return;
    const r=interpretar.turno(texto.value,borrador);
    borrador=r.borrador;
    resultado.textContent=r.respuesta;
  }
  probar.addEventListener('click',procesar);
  reiniciar.addEventListener('click',()=>{borrador=null;texto.value='';resultado.textContent='';});
  return procesar;
}

  const interprete = crearInterprete();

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
