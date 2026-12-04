'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const fs = require('node:fs');
const path = require('node:path');
const {tokenizar, crearEtiquetador, tramos, permitida, CLASES} = require('./etiquetador.cjs');
const {generar, NOMBRES, APELLIDOS} = require('./generador.cjs');
const {nombresPrueba, medir} = require('./entrenar.cjs');

const archivoPesos = path.join(__dirname, 'etiquetador-pesos.json');
const pesos = JSON.parse(fs.readFileSync(archivoPesos, 'utf8'));

test('tokenizar conserva las posiciones del texto original', () => {
  const texto = 'Dame una clase a las 4:30, el sábado';
  const t = tokenizar(texto);
  assert.deepEqual(t.map(x => x.texto), ['Dame', 'una', 'clase', 'a', 'las', '4:30', 'el', 'sábado']);
  for (const x of t) assert.equal(texto.slice(x.inicio, x.fin), x.texto);
});

test('el generador es reproducible, da más de 3000 frases y etiquetas BIO válidas', () => {
  const a = generar(3200, 5), b = generar(3200, 5);
  assert.equal(a.length, 3200);
  assert.deepEqual(a.slice(0, 20).map(f => f.texto), b.slice(0, 20).map(f => f.texto));
  for (const f of a) {
    assert.equal(f.tokens.length, f.etiquetas.length);
    f.etiquetas.forEach((e, i) => {
      assert.ok(CLASES.includes(e), e);
      assert.ok(permitida(e, i ? f.etiquetas[i - 1] : undefined), f.texto);
    });
  }
  const patrones = new Set(a.map(f => f.patron));
  assert.ok(patrones.size >= 7, [...patrones].join(','));
});

test('el generador solo usa los nombres ficticios de su lista', () => {
  const nombres = new Set([...NOMBRES, ...APELLIDOS]);
  for (const f of generar(300, 9)) {
    for (const a of f.catalogo) for (const p of a.nombre.split(' ')) assert.ok(nombres.has(p), p);
  }
});

test('los pesos guardados caben en el presupuesto (≤ 60 KB gzip)', () => {
  const gzip = zlib.gzipSync(fs.readFileSync(archivoPesos), {level: 9}).length;
  assert.ok(gzip <= 60 * 1024, gzip + ' bytes');
});

test('exactitud en frases de prueba con nombres que no vio al entrenar (≥ 90 %)', () => {
  const frases = generar(400, 29, nombresPrueba);
  const r = medir(f => crearEtiquetador(pesos, f.catalogo).etiquetar(f.texto), frases);
  assert.ok(r.frasesExactas >= 90, JSON.stringify(r));
  assert.ok(r.palabras >= 98, JSON.stringify(r));
});

test('etiqueta un dictado con alumno, día, rango, período y cierre', () => {
  const e = crearEtiquetador(pesos, [{id: 'x1', nombre: 'Celia Galván'}]);
  const texto = 'programa una clase para Celia Galván el martes de 3 a 4 de la tarde y nada más';
  const t = tramos(e.etiquetar(texto), texto).map(s => s.tipo + ':' + s.texto);
  assert.deepEqual(t, ['VERBO:programa', 'ALUMNO:Celia Galván', 'DIA:martes', 'RANGO:de', 'HORA:3', 'RANGO:a',
    'HORA:4', 'PERIODO:de la tarde', 'RELLENO:y nada más']);
});

test('un apellido mal oído sigue siendo ALUMNO por parecido con el catálogo', () => {
  const e = crearEtiquetador(pesos, [{id: 'x1', nombre: 'Celia Galván'}]);
  const texto = 'dame una clase para Celia galvania el lunes a las 8 de la mañana';
  const t = tramos(e.etiquetar(texto), texto);
  assert.equal(t.find(s => s.tipo === 'ALUMNO')?.texto, 'Celia galvania');
});

test('etiquetar es rápido (p95 < 20 ms por frase)', () => {
  const frases = generar(200, 31, nombresPrueba);
  const tiempos = frases.map(f => {
    const e = crearEtiquetador(pesos, f.catalogo);
    const t0 = process.hrtime.bigint();
    e.etiquetar(f.texto);
    return Number(process.hrtime.bigint() - t0) / 1e6;
  }).sort((a, b) => a - b);
  assert.ok(tiempos[Math.floor(tiempos.length * 0.95)] < 20, String(tiempos.at(-1)));
});
