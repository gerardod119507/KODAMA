'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {normalizarDictado} = require('./normalizar.cjs');
const {crearLenguaje, ZONA} = require('./lenguaje.cjs');

const ahora = new Date('2026-12-04T12:00:00.000Z');
const n = texto => normalizarDictado(texto, ahora);

test('las repeticiones seguidas cuentan una vez', () => {
  assert.equal(n('el día el día lunes'), 'el día lunes');
  assert.equal(n('de la tarde de la tarde'), 'de la tarde');
  assert.equal(n('las 3 3'), 'las 3 3', 'los números repetidos no se tocan');
});

test('el mismo mes dicho dos veces cuenta una vez', () => {
  assert.equal(n('en diciembre por diciembre los martes'), 'en diciembre los martes');
  assert.equal(n('para diciembre solo para el mes de diciembre'), 'para diciembre');
  assert.equal(n('del 5 de diciembre al 28 de diciembre'), 'del 5 de diciembre al 28 de diciembre',
    'dos fechas concretas del mismo mes se conservan');
  assert.equal(n('diciembre y enero'), 'diciembre y enero');
});

test('«este mes» toma el mes de hoy', () => {
  assert.equal(n('los jueves este mes'), 'los jueves durante todo el mes de diciembre');
  assert.equal(n('durante todo este mes los jueves'), 'durante todo el mes de diciembre los jueves');
  assert.equal(normalizarDictado('este mes', null), 'este mes', 'sin fecha de hoy no se inventa el mes');
});

test('muletillas, cierres y errores del dictado', () => {
  assert.equal(n('proclamemos una clase o sea para Ana digamos el martes y nada más'),
    'programemos una clase para Ana el martes');
  assert.equal(n('el martes a las 3 todos'), 'el martes a las 3');
  assert.equal(n('de 1:00 a 5:00'), 'de 1 a 5');
});

test('al corregirse la hora, gana el último valor', () => {
  assert.equal(n('a las 7 de la tarde 8 de la noche'), 'a las 8 de la noche');
});

const catalogo = [{id: 'f1', nombre: 'Ana Brezal'}, {id: 'f2', nombre: 'Teo Albor'}];
const lenguaje = crearLenguaje({catalogo});
const interpretar = texto => lenguaje.interpretar({texto, ahora, zonaHoraria: ZONA});
const filas = r => r.clases.map(c => [c.alumnoId, c.fecha, c.inicio, c.fin]);
const jueves = ['2026-12-10', '2026-12-17', '2026-12-24', '2026-12-31'];

test('dictado: mes repetido arma la repetición completa', async () => {
  const r = await interpretar('programa una clase para Ana Brezal en diciembre por diciembre los martes de 3 a 4 de la tarde');
  assert.equal(r.listoParaValidar, true);
  assert.deepEqual(filas(r), ['2026-12-08', '2026-12-15', '2026-12-22', '2026-12-29']
    .map(f => ['f1', f, '15:00', '16:00']));
});

test('dictado: «durante todo este mes» llega hasta fin de mes', async () => {
  const r = await interpretar('programa una clase para Ana Brezal durante todo este mes los jueves de 4 a 5 de la tarde');
  assert.equal(r.listoParaValidar, true);
  assert.deepEqual(filas(r), jueves.map(f => ['f1', f, '16:00', '17:00']));
});

test('dictado: «este mes» sin fin pregunta la hora de fin, no la inventa', async () => {
  const r = await interpretar('programa una clase para Ana Brezal este mes los jueves a las 4 de la tarde');
  assert.equal(r.listoParaValidar, false);
  assert.deepEqual(filas(r), jueves.map(f => ['f1', f, '16:00', null]));
  assert.ok(r.pendientes.every(p => p.campo === 'fin'));
});

test('dictado: el mismo lunes, dos alumnos, hereda la tarde', async () => {
  const r = await interpretar('programa una clase el lunes de 4 a 5 de la tarde para Ana Brezal y el mismo lunes de 5 a 6 para Teo Albor');
  assert.equal(r.listoParaValidar, true);
  assert.deepEqual(filas(r), [['f1', '2026-12-07', '16:00', '17:00'], ['f2', '2026-12-07', '17:00', '18:00']]);
});

test('dictado: autocorrección y cierre «y nada más»', async () => {
  const r = await interpretar('proclamemos una clase para Ana Brezal el día el día lunes a las 7 de la tarde 8 de la noche hasta las 9 y nada más');
  assert.equal(r.listoParaValidar, true);
  assert.deepEqual(filas(r), [['f1', '2026-12-07', '20:00', '21:00']]);
});
