'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {crearVotantes, alumnoFuse, horasChrono, COMBINACIONES} = require('./votantes.cjs');
const {crearLenguaje, ZONA} = require('./lenguaje.cjs');

const ahora = new Date('2026-12-04T12:00:00.000Z');
const catalogo = [{id: 'a1', nombre: 'Ana Brezal'}, {id: 't1', nombre: 'Teo Albor'}, {id: 's1', nombre: 'Sara Retal'},
  {id: 'c1', nombre: 'Celia Galván'}, {id: 'c2', nombre: 'Celia Ruiz'}];

test('las tres combinaciones del laboratorio existen', () => {
  assert.deepEqual(COMBINACIONES, ['etiquetador', 'fuse', 'fuse-chrono']);
  assert.deepEqual(Object.keys(crearVotantes('fuse-chrono')), ['alumno', 'tiempo']);
  assert.deepEqual(crearVotantes('desconocida'), {});
});

test('Fuse.js elige solo con un parecido claro y con margen', () => {
  assert.equal(alumnoFuse('para Teo desde las 3', [{id: 't1', nombre: 'Teo Albor'}]), 't1');
  assert.equal(alumnoFuse('para Celia el martes', catalogo.filter(a => a.nombre.startsWith('Celia'))), null);
  assert.equal(alumnoFuse('para Bruno el martes', catalogo), null);
  assert.equal(alumnoFuse('Teo a liendre', [{id: 't1', nombre: 'Teo Albor'}]), null);
  assert.equal(alumnoFuse('Teo albr', [{id: 't1', nombre: 'Teo Albor'}]), 't1');
});

test('Chrono da las horas sin mañana/tarde', () => {
  const horas = horasChrono('el lunes a las 3 de la tarde', ahora);
  assert.ok(horas.includes('15:00') && horas.includes('03:00'), horas.join(','));
});

test('con cualquier combinación, un nombre con varios candidatos se sigue preguntando', async () => {
  for (const combinacion of COMBINACIONES) {
    const r = await crearLenguaje({catalogo, combinacion}).interpretar({
      texto: 'programa una clase para Celia el martes de 3 a 4 de la tarde', ahora, zonaHoraria: ZONA});
    assert.equal(r.listoParaValidar, false, combinacion);
    assert.ok(r.pendientes.some(p => p.campo === 'alumnoId'), combinacion);
  }
});
