'use strict';
// Comprueba que el examen de conversaciones (ronda 4) está bien armado y que es
// independiente del entrenamiento. No exige un puntaje: el puntaje se mide con
// `node examen-conversaciones/examinar.cjs` y se anota en docs/historial-voz.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const examen = require('./examen-conversaciones/conversaciones.json');
const {correrConversacion} = require('./examen-conversaciones/examinar.cjs');

const normal = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9ñ: ]+/g, ' ').replace(/\s+/g, ' ').trim();
const CLAVES = new Set(['clases', 'pregunta', 'confirmado', 'incluye', 'noIncluye']);

test('el examen tiene conversaciones de 3, 5 y 10 turnos con expectativas válidas', () => {
  const largos = new Set(examen.conversaciones.map(c => c.turnos.length));
  assert.deepEqual([...largos].sort((a, b) => a - b), [3, 5, 10]);
  const ids = new Set();
  for (const c of examen.conversaciones) {
    assert.ok(!ids.has(c.id), 'id repetido ' + c.id); ids.add(c.id);
    for (const t of c.turnos) {
      assert.equal(typeof t.dice, 'string');
      assert.ok(t.dice.trim());
      assert.ok(Object.keys(t.espera).length, c.id + ': turno sin expectativa');
      for (const k of Object.keys(t.espera)) assert.ok(CLAVES.has(k), c.id + ': clave desconocida ' + k);
      for (const fila of t.espera.clases || []) assert.equal(fila.length, 4);
    }
  }
});

test('ninguna frase del examen está en los corpus de entrenamiento o evaluación', () => {
  const v2 = path.join(__dirname, 'v2');
  const textos = new Set();
  const juntar = x => {
    if (typeof x === 'string') textos.add(normal(x));
    else if (Array.isArray(x)) x.forEach(juntar);
    else if (x && typeof x === 'object') Object.values(x).forEach(juntar);
  };
  juntar(require(path.join(v2, 'corpus.json')));
  for (const f of fs.readdirSync(path.join(v2, 'corpus'))) juntar(require(path.join(v2, 'corpus', f)).casos);
  const repetidas = examen.conversaciones.flatMap(c => c.turnos.map(t => t.dice))
    .filter(d => normal(d).split(' ').length >= 3 && textos.has(normal(d)));
  assert.deepEqual(repetidas, []);
});

test('los alumnos del examen no aparecen en el entrenamiento', () => {
  const v2 = path.join(__dirname, 'v2');
  const {NOMBRES, APELLIDOS} = require(path.join(v2, 'generador.cjs'));
  const usados = new Set([...NOMBRES, ...APELLIDOS].map(normal));
  for (const f of fs.readdirSync(path.join(v2, 'corpus'))) {
    for (const a of require(path.join(v2, 'corpus', f)).catalogo) usados.add(normal(a.nombre));
  }
  for (const a of examen.alumnos) {
    assert.ok(!usados.has(normal(a.apellido)), 'apellido usado en entrenamiento: ' + a.apellido);
    assert.ok(!usados.has(normal(a.nombre + ' ' + a.apellido)), 'alumno usado en entrenamiento: ' + a.nombre);
  }
  // El entrenamiento no lee la carpeta del examen.
  assert.doesNotMatch(fs.readFileSync(path.join(v2, 'entrenar.cjs'), 'utf8'), /examen/);
});

test('el examinador recorre una conversación por el motor del laboratorio', async () => {
  const r = await correrConversacion(examen.conversaciones.find(c => c.id === 'C16'));
  assert.equal(r.turnos.length, 5);
  assert.equal(typeof r.ok, 'boolean');
});
