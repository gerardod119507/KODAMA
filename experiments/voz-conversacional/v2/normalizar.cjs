'use strict';

// Etapa 1 de la ronda 3: limpia el dictado antes de interpretarlo.
// Solo quita lo que el teclado o la forma de hablar agregan (repeticiones,
// muletillas, errores típicos, autocorrecciones) y nunca inventa datos:
// lo único que agrega es el mes de «este mes», que sale de la fecha de hoy.

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MES = '(?:' + MESES.join('|') + ')';
const PERIODO = '(?:de la (?:ma[nñ]ana|tarde|noche)|del mediod[ií]a)';
const NUM = '(?:\\d{1,2}(?::\\d{2})?|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)';
const ZONA = 'America/La_Paz';

// Muletillas que no cambian el sentido en ninguna posición.
const MULETILLAS = [
  /,?\s*\b(?:o sea|digamos|eh+|mm+)\b\s*,?/gi,
];
// Cierres que solo se descartan al final del dictado («… y nada más»).
const CIERRE = /(?:[\s,]+(?:y\s+)?(?:nada m[aá]s(?: por ahora)?|eso es todo|eso ser[ií]a todo|todos|otra vez|por favor|gracias))+[\s.,!]*$/i;

function mesActual(ahora) {
  if (!(ahora instanceof Date) || !Number.isFinite(ahora.getTime())) return null;
  const mes = new Intl.DateTimeFormat('en-GB', {timeZone: ZONA, month: 'numeric'}).format(ahora);
  return MESES[Number(mes) - 1];
}

// «el día el día», «de la tarde de la tarde»: la misma secuencia dicha dos
// veces seguidas cuenta una vez. Los números quedan fuera («las 3 3» no se toca).
function quitarRepeticionesSeguidas(texto) {
  let palabras = texto.split(/\s+/).filter(Boolean);
  const clave = p => p.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[.,;:!?¡¿]+$/u, '');
  for (let n = 3; n >= 1; n--) {
    const salida = [];
    for (let i = 0; i < palabras.length; i++) {
      const actual = palabras.slice(i, i + n).map(clave);
      const previo = salida.slice(-n).map(clave);
      const repite = actual.length === n && previo.length === n &&
        actual.every((p, j) => p === previo[j]) && !actual.some(p => /\d/.test(p));
      if (repite) { i += n - 1; continue; }
      salida.push(palabras[i]);
    }
    palabras = salida;
  }
  return palabras.join(' ');
}

// «en diciembre por diciembre», «para diciembre solo para el mes de diciembre»:
// el mismo mes dicho dos veces cuenta una vez. No se toca cuando una de las
// menciones es una fecha concreta («del 5 de diciembre al 28 de diciembre»).
function quitarMesRepetido(texto) {
  const mencion = new RegExp('((?:\\s*,?\\s*\\b(?:y|solo|solamente|en|por|para|durante|todo|el|del|mes|de)\\b)*)\\s*\\b(' + MES + ')\\b', 'gi');
  const fecha = new RegExp('\\b' + NUM + '\\s+(?:de|del)(?:\\s+mes\\s+de)?\\s*$', 'i');
  const quitar = [];
  let previo = null;
  for (const m of texto.matchAll(mencion)) {
    const mes = m[2].toLowerCase();
    const inicioMes = m.index + m[0].length - m[2].length;
    const esFecha = fecha.test(texto.slice(Math.max(0, inicioMes - 20), inicioMes));
    if (previo && previo.mes === mes && !previo.esFecha && !esFecha) {
      quitar.push([m.index, m.index + m[0].length]);
      continue;
    }
    previo = {mes, esFecha};
  }
  for (const [a, b] of quitar.reverse()) texto = texto.slice(0, a) + ' ' + texto.slice(b);
  return texto;
}

// «este mes», «durante todo este mes» → el mes en curso, con nombre.
function nombrarEsteMes(texto, ahora) {
  const mes = mesActual(ahora);
  if (!mes) return texto;
  return texto
    .replace(/\b((?:en|por|para|durante|hasta fin de|hasta el fin de)\s+(?:todo\s+)?)este mes\b/gi,
      (_, antes) => antes + 'el mes de ' + mes)
    .replace(/\b(?:todo\s+)?este mes\b/gi, 'durante todo el mes de ' + mes);
}

// «a las 8 de la tarde 8 de la noche», «de 5 a 7 de la tarde 7 de la noche»:
// al corregirse, gana el último valor.
function autocorregirHora(texto) {
  const doble = new RegExp('\\b(a\\s+las?|a|desde\\s+las?|hasta\\s+las?)\\s+' + NUM + '\\s+' + PERIODO +
    '\\s*,?\\s*(?:no\\s+|perd[oó]n\\s+|digo\\s+)?(' + NUM + ')\\s+(' + PERIODO + ')', 'gi');
  return texto.replace(doble, (_, prep, num, periodo) => prep + ' ' + num + ' ' + periodo);
}

function normalizarDictado(entrada, ahora) {
  let texto = String(entrada ?? '').replace(/\s+/g, ' ').trim();
  if (!texto) return texto;
  texto = texto.replace(/\bproclam(a|amos|emos|en|e)\b/gi, 'program$1');
  for (const m of MULETILLAS) texto = texto.replace(m, ' ');
  texto = texto.replace(/\b(\d{1,2}):00\b(?!\s*(?:h\b|horas?\b))/g, '$1');
  texto = quitarRepeticionesSeguidas(texto);
  texto = texto.replace(/\b(?:el|la)\s+mism[oa]\s+(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\b/gi,
    'el mismo $1');
  texto = nombrarEsteMes(texto, ahora);
  texto = texto.replace(/(^|[^\p{L}])(?<!(?:durante|en|por|para)\s)(todo el mes de)\b/giu, '$1durante $2');
  texto = quitarMesRepetido(texto);
  texto = autocorregirHora(texto);
  texto = texto.replace(CIERRE, '');
  return texto.replace(/\s+([,.])/g, '$1').replace(/\s+/g, ' ').trim();
}

module.exports = {normalizarDictado};
