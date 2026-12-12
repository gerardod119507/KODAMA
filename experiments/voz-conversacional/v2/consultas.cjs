'use strict';

// Ronda 4, checkpoint 3 (diciembre 2026): preguntas sobre la agenda.
// interpretarConsulta convierte la pregunta en una consulta con fecha y tipo.
// responderConsulta arma la respuesta con los bloques que el motor leyó de la
// agenda (solo lectura). Nada aquí escribe ni usa la red.

const temporal = require('./temporal.cjs');

const JORNADA = {desde: '07:00', hasta: '22:00'};
const PERIODOS = {
  manana: {desde: '07:00', hasta: '12:00', nombre: 'por la mañana'},
  tarde: {desde: '12:00', hasta: '19:00', nombre: 'por la tarde'},
  noche: {desde: '19:00', hasta: '22:00', nombre: 'por la noche'},
};
const formatoDia = new Intl.DateTimeFormat('es-BO', {timeZone: 'UTC', weekday: 'long', day: 'numeric'});
const plano = texto => String(texto || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^a-z0-9: ]+/g, ' ').replace(/\s+/g, ' ').trim();

function etiquetaDia(fecha, hoy) {
  const nombre = formatoDia.format(new Date(fecha + 'T00:00:00Z'));
  if (fecha === hoy) return 'Hoy, ' + nombre + ',';
  if (fecha === temporal.sumar(hoy, 1)) return 'Mañana, ' + nombre + ',';
  return 'El ' + nombre;
}

// texto: la pregunta. contexto: {ahora, zona, catalogo, fechaContexto, consultaAnterior}.
function interpretarConsulta(texto, {ahora, zona = temporal.ZONA, catalogo = [], fechaContexto = null, consultaAnterior = null} = {}) {
  const frase = plano(texto);
  const ref = temporal.referencia(ahora);
  const tiempos = temporal.extraerTiempos(frase, {ahora, zona});
  const fechaDicha = tiempos.find(t => t.tipo === 'fecha' && (t.fecha || t.pendiente === 'hoy_o_proxima'));
  const fecha = fechaDicha?.fecha || fechaContexto || ref.hoy;
  // En una pregunta, una hora sin «de la mañana/tarde» se entiende dentro de la jornada
  // (de 7 a 22): «a las 11:30» es de la mañana y «a las 3» es de la tarde. Solo se lee.
  const tiempoHora = tiempos.find(t => t.tipo === 'hora');
  const reloj = tiempoHora?.relojInicio;
  const hora = tiempoHora?.inicio || (reloj ? temporal.hhmm(((reloj.hora % 12) + (reloj.hora >= 7 && reloj.hora <= 11 ? 0 : 12)) * 60 + (reloj.minuto || 0)) : null);
  const periodo = /\b(?:por|en|de) la manana\b/.test(frase) ? 'manana' : /\b(?:por|en|de) la tarde\b/.test(frase) ? 'tarde' :
    /\b(?:por|en|de) la noche\b/.test(frase) ? 'noche' : null;
  const palabras = frase.split(' ');
  const dicho = catalogo.find(a => plano(a.nombre).split(' ').some(p => p.length > 2 && palabras.includes(p)))?.nombre || null;
  const alumno = dicho || (/\ba que hora\b|\bcuando\b/.test(frase) ? consultaAnterior?.alumno || null : null);
  let tipo;
  if (/\b(?:libres?|disponibles?|huecos?|desocupad[oa]s?|espacio)\b/.test(frase)) tipo = hora ? 'libre_a' : 'libres';
  else if (alumno && /\ba que hora\b|\bcuando\b/.test(frase)) tipo = 'hora_de';
  else if (/\b(?:clases?|tengo|agenda|horario|ocupad[oa])\b/.test(frase)) tipo = 'clases';
  else if (consultaAnterior && (fechaDicha || hora || periodo)) {
    // «¿Y el lunes?», «¿y a las 13:00?»: la misma pregunta con otro dato.
    tipo = /^libre/.test(consultaAnterior.tipo) ? (hora ? 'libre_a' : 'libres') : consultaAnterior.tipo;
  } else return null;
  if (tipo === 'libre_a' && !hora) tipo = 'libres';
  const quien = alumno || (tipo === 'hora_de' ? consultaAnterior?.alumno || null : null);
  if (tipo === 'hora_de' && !quien) tipo = 'clases';
  return {tipo, fecha, hora, periodo, alumno: quien, termina: /\b(?:termina|acaba|sale)\b/.test(frase), fechaDicha: Boolean(fechaDicha)};
}

function nombreBloque(b) {
  if (b.alumnos?.length) return 'clase con ' + b.alumnos.join(' y ') + (b.titulo ? ' (' + b.titulo + ')' : '');
  return b.titulo || b.area || 'un bloque';
}

const min = h => temporal.min(h);
const hhmm = n => temporal.hhmm(n);

function huecos(bloques, desde, hasta) {
  const libres = [];
  let cursor = min(desde);
  for (const b of bloques.slice().sort((a, c) => min(a.inicio) - min(c.inicio))) {
    if (min(b.fin) <= cursor) continue;
    if (min(b.inicio) > cursor) libres.push([cursor, Math.min(min(b.inicio), min(hasta))]);
    cursor = Math.max(cursor, min(b.fin));
    if (cursor >= min(hasta)) break;
  }
  if (cursor < min(hasta)) libres.push([cursor, min(hasta)]);
  return libres.filter(([a, c]) => c - a >= 15);
}

// bloques: [{fecha, inicio, fin, titulo, area, alumnos:[nombres]}] ya filtrados (sin archivados ni cancelados).
function textoConsulta(consulta, bloques, {ahora} = {}) {
  const hoy = temporal.referencia(ahora).hoy;
  const delDia = bloques.filter(b => b.fecha === consulta.fecha).sort((a, b) => min(a.inicio) - min(b.inicio));
  const dia = etiquetaDia(consulta.fecha, hoy);
  if (consulta.tipo === 'clases') {
    if (!delDia.length) return dia + ' no tienes nada agendado.';
    const lista = delDia.map(b => nombreBloque(b) + ' de ' + b.inicio + ' a ' + b.fin);
    return dia + ' tienes ' + (delDia.length === 1 ? 'una cosa: ' : delDia.length + ' cosas: ') + lista.join('; ') + '.';
  }
  if (consulta.tipo === 'hora_de') {
    const suyos = bloques.filter(b => b.alumnos?.includes(consulta.alumno))
      .filter(b => !consulta.fechaDicha || b.fecha === consulta.fecha)
      .sort((a, b) => a.fecha.localeCompare(b.fecha) || min(a.inicio) - min(b.inicio));
    const elegido = suyos.find(b => b.fecha === consulta.fecha) || suyos[0];
    if (!elegido) return 'No encontré una clase con ' + consulta.alumno + (consulta.fechaDicha ? ' ese día.' : ' en los próximos días.');
    const cuando = etiquetaDia(elegido.fecha, hoy).replace(/,$/, '');
    return consulta.termina
      ? 'La clase con ' + consulta.alumno + ' termina a las ' + elegido.fin + ' (' + cuando.toLowerCase() + ', de ' + elegido.inicio + ' a ' + elegido.fin + ').'
      : cuando + ' la clase con ' + consulta.alumno + ' es de ' + elegido.inicio + ' a ' + elegido.fin + '.';
  }
  const rango = consulta.periodo ? PERIODOS[consulta.periodo] : JORNADA;
  const libres = huecos(delDia, rango.desde, rango.hasta);
  if (consulta.tipo === 'libre_a') {
    const m = min(consulta.hora);
    const hueco = libres.find(([a, c]) => a <= m && m < c);
    if (hueco) return 'Sí, ' + dia.toLowerCase().replace(/,$/, '') + ' a las ' + consulta.hora + ' estás libre hasta las ' + hhmm(hueco[1]) + '.';
    const ocupa = delDia.find(b => min(b.inicio) <= m && m < min(b.fin));
    return 'No, ' + dia.toLowerCase().replace(/,$/, '') + ' a las ' + consulta.hora + ' tienes ' + (ocupa ? nombreBloque(ocupa) + ' de ' + ocupa.inicio + ' a ' + ocupa.fin : 'algo agendado') + '.';
  }
  const tramo = consulta.periodo ? ' ' + rango.nombre : '';
  if (!libres.length) return dia + tramo + ' no tienes horas libres.';
  return dia + tramo + ' tienes libre: ' + libres.map(([a, c]) => 'de ' + hhmm(a) + ' a ' + hhmm(c)).join(', ') + '.';
}

// Devuelve el texto y la fecha de la que se habló (para «agenda ahí», «ese día»).
function responderConsulta(consulta, bloques, opciones = {}) {
  let fecha = consulta.fecha;
  if (consulta.tipo === 'hora_de') {
    const suyos = bloques.filter(b => b.alumnos?.includes(consulta.alumno) && (!consulta.fechaDicha || b.fecha === consulta.fecha))
      .sort((a, b) => a.fecha.localeCompare(b.fecha) || min(a.inicio) - min(b.inicio));
    fecha = (suyos.find(b => b.fecha === consulta.fecha) || suyos[0])?.fecha || fecha;
  }
  return {texto: textoConsulta(consulta, bloques, opciones), fecha};
}

module.exports = {interpretarConsulta, responderConsulta, huecos, JORNADA, PERIODOS};
