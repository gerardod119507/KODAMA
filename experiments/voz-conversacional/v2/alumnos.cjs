'use strict';

const palabras = /[\p{L}\p{M}]+/gu;
const normalizar = texto => texto.toLowerCase().normalize('NFD').replace(/n\u0303/g, 'ñ').replace(/\p{M}/gu, '');
const particulas = new Set('de del la las los el y da das do dos van von'.split(' '));
const colectivos = /\b(?:ambos|ambas|l[oa]s dos|todos|todas)\b/giu;
const faltaNombre = /^(?:[\s,:]+)(?:que\s+)?(?:aun\s+|todavia\s+)?no\s+(?:(?:(?:me|nos|le)\s+)?(?:dijo|dijeron|dio|dieron|paso|pasaron|mando|mandaron|indico|indicaron)|se|sabe|sabemos|conozco|conocemos)\s+(?:(?:aun|todavia)\s+)?(?:(?:el|su)\s+)?nombre(?:\s+completo)?\b/;
const limites = new Set((
  'agenda agendar agendame agendemos programa programar programame reserva reservar ayuda dame dar pon ' +
  'ponle ponme quiero quisieramos quisiera necesito prepara preparar anota anotar suma agrega agregale agenda ' +
  'alumnos alumno alumna estudiante estudiantes nombre apellido clase clases sesion sesiones tutor tutora para con ' +
  'tiene tienen tendra tendremos hay tenemos tengo tendria habra es seria sean sea que poder puedes por favor ' +
  'siguiente anterior proximo proxima proximas hoy mañana ayer anteayer pasado mañana temprano mediodia medianoche ' +
  'lunes martes miercoles jueves viernes sabado sabados domingo domingos semana semanas dia dias mes meses ' +
  'enero febrero marzo abril mayo junio julio agosto septiembre setiembre octubre noviembre diciembre ' +
  'hora horas minuto minutos duracion durara dura duran durante hasta desde entre empieza comienzo termina fin tarde noche ' +
  'madrugada am pm mañana misma mismas mismo mismos luego despues tambien igual ultimo ultima finalmente ademas ' +
  'una un uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis ' +
  'diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco treinta cuarenta ' +
  'cincuenta sesenta media cuarto cada ambos ambas todos todas otros otras otra otro respectivamente solo ' +
  'hola gracias confirma confirmar retira quita borra corregir corrige cambia primera segundo segundo tercera ' +
  'segunda tercero cuarta cuarto quinta quinto a al en o e u su y nuevas nueva nuevo nuevos ser sera son se ' +
  'nada mas nomas eso esto vez terminamos acaba acabara acabar termina terminara terminar finalizar ' +
  'durar va van nos toca toque pongamos quedamos queda ultimo final puede haber asi seguidas seguidos ' +
  'total cantidad suma suman deben deberian debe deberia puede pueden contamos corresponden ' +
  'no me mi nos dijo dijeron dio dieron paso pasaron mando mandaron indico indicaron conozco conocemos ' +
  'sabemos todavia aun año años navidad nochebuena festivo feriado ultimamente dicen'
).split(/\s+/));
const verboAgenda = /^(?:agend|program|prepar|reserv|anot|organiz|coordin|planific|apart)(?:a|an|amos|anme|e|en|emos|es|aria|ariamos|ar|are|aremos|ara|aran)$/;
const esLimite = palabra => limites.has(palabra) || verboAgenda.test(palabra);

function tokenizar(texto) {
  return [...texto.matchAll(palabras)].map(m => ({
    valor: normalizar(m[0]), inicio: m.index, fin: m.index + m[0].length,
  }));
}

function fonetica(valor) {
  return valor.replace(/qu(?=[ei])/g, 'k').replace(/gu(?=[ei])/g, 'g').replace(/c(?=[ei])/g, 's')
    .replace(/c/g, 'k').replace(/z/g, 's').replace(/v/g, 'b').replace(/ll/g, 'y')
    .replace(/g(?=[ei])/g, 'j').replace(/h/g, '').replace(/y$/g, 'i');
}

function distancia(a, b) {
  let anterior = Array.from({length:b.length + 1}, (_, i) => i);
  let penultima;
  for (let i = 1; i <= a.length; i++) {
    const fila = [i];
    for (let j = 1; j <= b.length; j++) {
      fila[j] = Math.min(fila[j - 1] + 1, anterior[j] + 1, anterior[j - 1] + Number(a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        fila[j] = Math.min(fila[j], penultima[j - 2] + 1);
      }
    }
    penultima = anterior;
    anterior = fila;
  }
  return anterior[b.length];
}

function afinidad(a, b) {
  if (a === b) return 1;
  if (Math.max(a.length, b.length) > 48) return 0;
  const x = fonetica(a), y = fonetica(b);
  if (x === y && x.length >= 2) return 0.94;
  const largo = Math.max(x.length, y.length);
  const diferencia = distancia(x, y);
  if (largo <= 2 || diferencia > (largo >= 7 ? 2 : 1)) return 0;
  return 0.9 - diferencia / largo;
}

function parecido(consulta, nombre) {
  const restantes = nombre.slice();
  let suma = 0;
  for (const palabra of consulta) {
    const opciones = restantes.map(candidata => afinidad(palabra, candidata));
    const mejor = Math.max(0, ...opciones);
    if (mejor) {
      suma += mejor;
      restantes.splice(opciones.indexOf(mejor), 1);
    }
  }
  return suma ? suma / Math.max(consulta.length, nombre.length, 1) : 0;
}

function preparar(catalogo) {
  return catalogo.filter(a => a && typeof a.id === 'string' && typeof a.nombre === 'string').map(a => {
    const nombre = tokenizar(a.nombre).map(p => p.valor);
    return {id: a.id, nombre: a.nombre, palabras: nombre, clave: nombre.join(' '), aporte: nombre.filter(p => !particulas.has(p))};
  }).filter(a => a.palabras.length && a.aporte.length);
}

function candidatosDe(tokens, catalogo) {
  const consulta = tokens.map(t => t.valor);
  const clave = consulta.join(' ');
  const exactos = catalogo.filter(a => a.clave === clave);
  if (exactos.length) {
    return {
      exacto: exactos.length === 1,
      candidatos: exactos.slice(0, 3).map(({id,nombre}) => ({id,nombre,puntaje: 1})),
    };
  }
  const claves = consulta.filter(p => !particulas.has(p));
  const ordenados = catalogo.map(a => {
    const fuerte = parecido(claves, a.aporte);
    const x = claves.join(' '), y = a.aporte.join(' ');
    const lejano = x.length <= 48 && y.length <= 48 ?
      0.2 * (1 - distancia(x, y) / Math.max(x.length, y.length)) : 0;
    return {id: a.id, nombre: a.nombre, puntaje: Number((fuerte || lejano).toFixed(4))};
  }).sort((a,b) => b.puntaje - a.puntaje || a.nombre.localeCompare(b.nombre,'es') || a.id.localeCompare(b.id));
  const fuertes = ordenados.filter(x => x.puntaje >= 0.3);
  return {exacto: false, candidatos: (fuertes.length ? fuertes : ordenados).slice(0, 3)};
}

function separa(texto, a, b) {
  return !/^\s*[-–']?\s*$/u.test(texto.slice(a.fin, b.inicio));
}

function contextoNombre(texto, desde, hasta) {
  const prefijo = normalizar(texto.slice(0, desde));
  const sufijo = normalizar(texto.slice(hasta));
  return /(?:\b(?:con|para|alumno|alumna|estudiante|ponle\s+a|para\s+el\s+alumno|para\s+la\s+alumna|otra\s+con)\s+)$/u.test(prefijo) ||
    /^\s+(?:tienen?\b|tendran?\b|van?\s+a\s+tener\b|clases?\b|el (?:dia )?(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b)/u.test(sufijo);
}

function coincidenciaEn(tokens, indice, texto, catalogo) {
  return catalogo.filter(a => {
    const fin = indice + a.palabras.length;
    return fin <= tokens.length && a.palabras.every((p, j) => p === tokens[indice + j].valor &&
      (j === 0 || !separa(texto, tokens[indice + j - 1], tokens[indice + j])));
  }).sort((a, b) => b.palabras.length - a.palabras.length)[0];
}

function buscarAlumnos(texto, catalogo, tiempos = []) {
  if (typeof texto !== 'string' || !Array.isArray(catalogo)) return [];
  const alumnos = preparar(catalogo), tokens = tokenizar(texto);
  const finalesHorarios = tiempos.filter(t => t.tipo === 'hora' || t.tipo === 'rango').map(t => t.posicion[1]);
  const primeros = new Map();
  for (const alumno of alumnos) {
    const clave = alumno.palabras[0];
    if (!primeros.has(clave)) primeros.set(clave, []);
    primeros.get(clave).push(alumno);
  }
  const exactoEn = i => coincidenciaEn(tokens, i, texto, primeros.get(tokens[i].valor) || []);
  const menciones = [];
  const nuevos = new Map();
  for (const m of texto.matchAll(/\b(alumn[oa]|estudiante)\s+(nuev[oa])\b|\b(nuev[oa])\s+(alumn[oa]|estudiante)\b/giu)) {
    nuevos.set(m.index,{texto:m[0], rol:normalizar(m[1] || m[4]), genero:normalizar(m[2] || m[3]).at(-1)});
  }
  const colectivosEnTexto = new Map();
  for (const c of texto.matchAll(colectivos)) {
    const antes = texto.slice(Math.max(0,c.index-8),c.index);
    const despues = normalizar(texto.slice(c.index+c[0].length));
    if (/^l[ao]s dos$/i.test(c[0]) && (/\b(?:a|hasta|desde|de)\s*$/i.test(antes) ||
        /^\s+(?:semanas?|horas?|dias?|meses?|clases?|sesiones?)\b/.test(despues))) continue;
    if (/^tod[ao]s$/i.test(c[0]) && /^\s+l[oa]s\s+/.test(despues)) continue;
    colectivosEnTexto.set(c.index,c[0]);
  }
  const agregar = (desde, hasta, exigirCandidato = false) => {
    const segmento = tokens.slice(desde, hasta);
    const inicio = segmento[0].inicio, fin = segmento.at(-1).fin;
    const datos = candidatosDe(segmento, alumnos);
    if (!exigirCandidato || datos.candidatos[0]?.puntaje >= 0.3) {
      menciones.push({texto: texto.slice(inicio, fin), posicion: [inicio,fin], ...datos});
    }
  };

  for (let i = 0; i < tokens.length;) {
    const t = tokens[i];
    const nuevo = nuevos.get(t.inicio);
    if (nuevo) {
      const fin = t.inicio + nuevo.texto.length;
      menciones.push({
        texto:nuevo.texto, posicion:[t.inicio,fin], exacto:false, candidatos:[],
        alumnoNuevo:nuevo.rol, genero:nuevo.genero,
      });
      const muletilla = faltaNombre.exec(normalizar(texto.slice(fin)));
      const finMencion = fin + (muletilla?.[0].length || 0);
      while (i < tokens.length && tokens[i].inicio < finMencion) i++;
      continue;
    }
    const colectivo = colectivosEnTexto.get(t.inicio);
    if (colectivo) {
      const fin = t.inicio + colectivo.length;
      menciones.push({texto: texto.slice(t.inicio, fin), posicion: [t.inicio, fin], colectivo: true, exacto: false, candidatos: []});
      i++;
      while (i < tokens.length && tokens[i].inicio < fin) i++;
      continue;
    }
    const exacto = exactoEn(i);
    if (!exacto && (esLimite(t.valor) || particulas.has(t.valor))) {
      i++;
      continue;
    }
    let fin = exacto ? i + exacto.palabras.length : i + 1;
    while (fin < tokens.length && fin < i + 8 && !separa(texto, tokens[fin - 1], tokens[fin])) {
      const siguiente = tokens[fin].valor;
      if (siguiente === 'y' || esLimite(siguiente) && !particulas.has(siguiente) ||
          exactoEn(fin)) break;
      if (particulas.has(siguiente) && (fin + 1 === tokens.length || esLimite(tokens[fin + 1].valor))) break;
      fin++;
    }
    const minimo = exacto ? i + exacto.palabras.length : i + 1;
    while (fin > minimo && particulas.has(tokens[fin - 1].valor)) fin--;
    const desde = t.inicio, hasta = tokens[fin - 1].fin;
    const anterior = menciones.at(-1);
    const continuidad = anterior && !anterior.colectivo &&
      /^(?:\s*,\s*|\s+y\s+|\s+e\s+)$/u.test(normalizar(texto.slice(anterior.posicion[1], desde)));
    const marcado = contextoNombre(texto, desde, hasta) || continuidad;
    const soloNombre = i === 0 && fin === tokens.length;
    if (exacto) {
      // Un posible apellido adicional dentro de una mención explícita exige aclaración.
      if (!marcado) fin = i + exacto.palabras.length;
      agregar(i, fin);
    } else if (marcado || soloNombre) {
      agregar(i, fin);
    } else if (finalesHorarios.some(f => f <= desde && /^[\s,]*$/.test(texto.slice(f,desde)))) {
      agregar(i, fin, true);
    }
    i = fin;
  }
  return menciones;
}

module.exports = {buscarAlumnos};
