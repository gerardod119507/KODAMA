'use strict';
// Ronda 4, checkpoint 3: preguntas sobre la agenda (solo lectura). Datos inventados.
const test = require('node:test');
const assert = require('node:assert/strict');
const {interpretarConsulta, responderConsulta, huecos} = require('./consultas.cjs');

const ahora = new Date('2026-12-10T14:00:00Z'); // jueves 10, 10:00 en La Paz
const catalogo = [{id: 'q1', nombre: 'Pablo Quiroga'}, {id: 'q2', nombre: 'Sonia Arce'}];
const agenda = [
  {fecha: '2026-12-11', inicio: '08:00', fin: '09:30', titulo: 'Física I', area: 'Universidad', alumnos: []},
  {fecha: '2026-12-11', inicio: '14:00', fin: '15:00', titulo: '', area: 'Academia Fractal', alumnos: ['Sonia Arce']},
  {fecha: '2026-12-14', inicio: '16:00', fin: '17:30', titulo: '', area: 'Academia Fractal', alumnos: ['Pablo Quiroga']},
];
const preguntar = (texto, extra = {}) => interpretarConsulta(texto, {ahora, catalogo, ...extra});
const responder = (texto, extra) => responderConsulta(preguntar(texto, extra), agenda, {ahora}).texto;

test('qué clases tengo: lista el día con nombres y horas', () => {
  assert.equal(responder('¿Qué clases tengo mañana?'),
    'Mañana, viernes 11, tienes 2 cosas: Física I de 08:00 a 09:30; clase con Sonia Arce de 14:00 a 15:00.');
  assert.match(responder('¿Qué tengo el sábado?'), /no tienes nada agendado/);
});

test('horas libres por la tarde o en todo el día', () => {
  assert.equal(responder('¿Qué horas tengo libres mañana por la tarde?'),
    'Mañana, viernes 11, por la tarde tienes libre: de 12:00 a 14:00, de 15:00 a 19:00.');
  assert.deepEqual(huecos([{inicio: '10:00', fin: '11:00'}], '07:00', '22:00'), [[420, 600], [660, 1320]]);
});

test('¿estoy libre a tal hora? sin inventar: la hora se toma dentro de la jornada', () => {
  assert.match(responder('¿Estoy libre mañana a las 14:30?'), /^No, .*Sonia Arce/);
  assert.match(responder('¿Tengo libre mañana a las 4?'), /^Sí, .* a las 16:00 estás libre hasta las 19:00|^Sí, .* a las 16:00 estás libre hasta las 22:00/);
});

test('a qué hora es la clase de un alumno, y la fecha de la que se habló', () => {
  const c = preguntar('¿Cuándo es la clase de Pablo?');
  assert.equal(c.tipo, 'hora_de');
  const r = responderConsulta(c, agenda, {ahora});
  assert.match(r.texto, /lunes 14 la clase con Pablo Quiroga es de 16:00 a 17:30/);
  assert.equal(r.fecha, '2026-12-14');
  const termina = preguntar('¿A qué hora termina?', {consultaAnterior: {tipo: 'hora_de', alumno: 'Pablo Quiroga'}});
  assert.match(responderConsulta(termina, agenda, {ahora}).texto, /termina a las 17:30/);
});

test('preguntas de seguimiento: «¿y el lunes?», «¿y a las 13:00?»', () => {
  assert.equal(preguntar('¿Y el lunes?', {consultaAnterior: {tipo: 'clases'}}).tipo, 'clases');
  const c = preguntar('¿Y a las 13:00?', {consultaAnterior: {tipo: 'libre_a'}, fechaContexto: '2026-12-11'});
  assert.deepEqual([c.tipo, c.fecha, c.hora], ['libre_a', '2026-12-11', '13:00']);
  assert.equal(preguntar('¿Cuántos alumnos hay?'), null);
  const sigue = preguntar('¿Y el lunes?', {consultaAnterior: {tipo: 'hora_de', alumno: 'Pablo Quiroga'}});
  assert.deepEqual([sigue.tipo, sigue.alumno, sigue.fecha], ['hora_de', 'Pablo Quiroga', '2026-12-14']);
});
