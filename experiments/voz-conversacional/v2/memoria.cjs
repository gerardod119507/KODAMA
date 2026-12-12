'use strict';

// Ronda 4 (diciembre 2026): memoria de la conversación.
// Piezas puras que usa lenguaje.cjs para entender frases que dependen de lo que
// ya se habló: «la del martes», «la segunda», «deshaz», «¿qué tengo preparado?».
// No escribe nada ni usa la red.

const temporal = require('./temporal.cjs');

const MAX_HISTORIAL = 20;
const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const ORDINALES = {
  primera: 0, primer: 0, primero: 0, segunda: 1, segundo: 1, tercera: 2, tercer: 2, tercero: 2,
  cuarta: 3, cuarto: 3, quinta: 4, quinto: 4,
};
const formatoDia = new Intl.DateTimeFormat('es-BO', {timeZone: 'UTC', weekday: 'long', day: 'numeric'});

// Texto sin tildes, minúsculas, sin signos (la ñ queda como n).
const plano = texto => String(texto || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^a-z0-9: ]+/g, ' ').replace(/\s+/g, ' ').trim();

const VERBOS_ORDEN = /\b(?:agend\w*|program\w*|pon(?:la|lo|le|me)?|reserv\w*|crea|anota|mueve\w*|cambi\w*|pasa(?:la|lo)?|quit\w*|sac\w*|borr\w*|elimin\w*|retir\w*|agreg\w*|anad\w*|confirm\w*)\b/;

function esDeshacer(frase) {
  return /^(?:no\s+)?(?:deshaz(?:lo)?|deshacer|deshace|revierte(?:lo)?|anula(?:lo)?|vuelve atras|vuelve a como estaba|dejalo como estaba)(?:\s+(?:eso|esto|el ultimo cambio|lo ultimo|otra vez|de nuevo|por favor|como estaba))*$/.test(frase);
}

function esCancelar(frase) {
  return /^(?:no\s+)?(?:olvidalo|olvida(?:lo)? todo|descarta todo|borra todo|empieza de nuevo|empecemos otra vez|mejor no|ya no quiero nada)$/.test(frase);
}

// Una pregunta no cambia el borrador. Si además pide una acción («¿puedes agendar…?»),
// no es una consulta.
function esPregunta(texto, frase) {
  const interroga = /[¿?]/.test(texto) ||
    (/^(?:y\s+)?(?:que|cual|cuales|cuant[oa]s?|a que hora|tengo|hay|cuando|con quien)\b/.test(frase) &&
      !/^(?:y\s+)?que\s+(?:dure|duren|sea|sean|empiece|empiecen|termine|terminen|quede|queden)\b/.test(frase));
  return interroga && !VERBOS_ORDEN.test(frase.replace(/^(?:y\s+)?(?:que|cual)\s+(?:clases?\s+)?/, ''));
}

function preguntaPorBorrador(frase) {
  return /\b(?:preparad[oa]s?|prepare|preparamos|borrador|llevo|propuestas?|tengo listo|apuntad[oa]s?)\b/.test(frase);
}

function dia(fecha) {
  return temporal.validDate(fecha) ? formatoDia.format(new Date(fecha + 'T00:00:00Z')) : 'fecha por definir';
}

function describirFila(c) {
  const horario = c.inicio && c.fin ? 'de ' + c.inicio + ' a ' + c.fin : c.inicio ? 'a las ' + c.inicio + ' (falta el fin)' : 'hora por definir';
  return (c.alumno && c.alumnoId ? c.alumno : 'alumno por definir') + ', ' + dia(c.fecha) + ', ' + horario;
}

function resumenBorrador(filas) {
  if (!filas.length) return 'Todavía no hay clases preparadas.';
  const encabezado = filas.length === 1 ? 'Tienes 1 clase preparada: ' : 'Tienes ' + filas.length + ' clases preparadas: ';
  return encabezado + filas.map(describirFila).join('; ') + '.';
}

const PATRON_DIA = '(lunes|martes|miercoles|jueves|viernes|sabado|domingo|pasado manana|manana|hoy)';
const PATRON_ORD = '(primera|primer|primero|segunda|segundo|tercera|tercer|tercero|cuarta|cuarto|quinta|quinto|ultima|ultimo|nueva|nuevo)';

// Busca a qué clases del borrador se refiere la frase. Devuelve los índices, el
// resto de la frase sin las referencias y si la referencia fue explícita.
function referencias(frase, filas, {hoy, nuevas = [], alumnosFila = []} = {}) {
  const indices = new Set();
  let resto = ' ' + frase + ' ';
  const quitar = m => { resto = resto.replace(m, ' '); };
  const fechaDe = palabra => {
    if (palabra === 'hoy') return [hoy];
    if (palabra === 'manana') return [temporal.sumar(hoy, 1)];
    if (palabra === 'pasado manana') return [temporal.sumar(hoy, 2)];
    return null;
  };
  // «la del martes», «la de mañana», «la del lunes y la del miércoles»
  for (const m of frase.matchAll(new RegExp('\\b(?:la|el|las|los|esa|solo la)\\s+(?:clase\\s+)?(?:del?|de el)\\s+' + PATRON_DIA + '\\b', 'g'))) {
    const fechas = fechaDe(m[1]);
    filas.forEach((c, i) => {
      if (!c.fecha) return;
      if (fechas ? fechas.includes(c.fecha) : DIAS[new Date(c.fecha + 'T00:00:00Z').getUTCDay()] === m[1]) indices.add(i);
    });
    quitar(m[0]);
  }
  // «la del 22»
  for (const m of frase.matchAll(/\b(?:la|el|esa)\s+(?:clase\s+)?del?\s+(\d{1,2})\b(?!\s*(?::|horas?|minutos?|de la))/g)) {
    filas.forEach((c, i) => { if (c.fecha && Number(c.fecha.slice(8)) === Number(m[1])) indices.add(i); });
    quitar(m[0]);
  }
  // «la segunda», «la última», «la nueva»
  for (const m of frase.matchAll(new RegExp('\\b(?:la|el|solo la)\\s+' + PATRON_ORD + '(?:\\s+clase)?\\b', 'g'))) {
    const p = m[1];
    if (/^ultim/.test(p)) indices.add(filas.length - 1);
    else if (/^nuev/.test(p)) nuevas.forEach(id => { const i = filas.findIndex(c => c.idLocal === id); if (i >= 0) indices.add(i); });
    else if (ORDINALES[p] < filas.length) indices.add(ORDINALES[p]);
    quitar(m[0]);
  }
  // «la de Lucía», «la de Rodrigo»
  for (const m of frase.matchAll(/\b(?:la|el|esa|solo la)\s+(?:clase\s+)?(?:de|con)\s+([a-z]+)\b/g)) {
    const palabra = m[1];
    if (DIAS.includes(palabra) || ['manana', 'hoy', 'la', 'las'].includes(palabra)) continue;
    const coinciden = filas.map((c, i) => [c, i]).filter(([c]) => alumnosFila(c).includes(palabra));
    if (!coinciden.length) continue;
    coinciden.forEach(([, i]) => indices.add(i));
    quitar(m[0]);
  }
  return {indices: [...indices].sort((a, b) => a - b), resto: resto.replace(/\s+/g, ' ').trim(), explicita: indices.size > 0};
}

// «una hora más tarde», «media hora más temprano», «30 minutos después»
function desplazamiento(frase) {
  const m = /\b(una|un|media|dos|tres|\d+)\s+(horas?|minutos?)\s+(?:mas\s+)?(tarde|temprano|antes|despues)\b/.exec(frase);
  if (!m || (!/\bmas\b/.test(m[0]) && !/^(?:antes|despues)$/.test(m[3]))) return null;
  const n = m[1] === 'media' ? 0.5 : ({una: 1, un: 1, dos: 2, tres: 3})[m[1]] ?? Number(m[1]);
  const minutos = /^hora/.test(m[2]) ? n * 60 : n;
  return /^(?:temprano|antes)$/.test(m[3]) ? -minutos : minutos;
}

// Duraciones que el extractor general no toma solas: «hora y media», «hora y cuarto».
function duracionSuelta(frase) {
  if (/\b(?:una\s+)?hora y media\b/.test(frase)) return 90;
  if (/\b(?:una\s+)?hora y cuarto\b/.test(frase)) return 75;
  if (/\bmedia hora\b/.test(frase)) return 30;
  return null;
}

function agregarHistorial(historial, borrador) {
  return [...(historial || []), borrador].slice(-MAX_HISTORIAL);
}

module.exports = {
  plano, esDeshacer, esCancelar, esPregunta, preguntaPorBorrador, resumenBorrador, describirFila,
  referencias, desplazamiento, duracionSuelta, agregarHistorial, MAX_HISTORIAL,
};
