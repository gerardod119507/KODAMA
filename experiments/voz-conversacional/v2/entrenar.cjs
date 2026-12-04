'use strict';

// Entrena el etiquetador (solo en Node, nunca en el celular) y guarda los
// pesos en etiquetador-pesos.json. Imprime solo resúmenes en números.
//   node entrenar.cjs            entrena, mide y guarda
//   node entrenar.cjs --muestra  además muestra 15 frases de los corpus etiquetadas con reglas

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const {entrenar, compactar, crearEtiquetador, ETIQUETAS, sinTildes} = require('./etiquetador.cjs');
const {generar, NOMBRES, APELLIDOS} = require('./generador.cjs');
const {etiquetarConReglas} = require('./reglas-etiquetas.cjs');
const {normalizarDictado} = require('./normalizar.cjs');

const SALIDA = path.join(__dirname, 'etiquetador-pesos.json');
const UMBRAL = Number(process.env.UMBRAL || 2);
const CORPUS = ['evaluacion.json', 'desarrollo-v2.json', 'desarrollo-ronda2.json'];

// Nombres distintos para entrenar y para probar: la prueba mide si generaliza.
const corte = n => Math.floor(n.length * 0.7);
const nombresEntreno = {nombres: NOMBRES.slice(0, corte(NOMBRES)), apellidos: APELLIDOS.slice(0, corte(APELLIDOS))};
const nombresPrueba = {nombres: NOMBRES.slice(corte(NOMBRES)), apellidos: APELLIDOS.slice(corte(APELLIDOS))};

function frasesDeCorpus() {
  const vistas = new Set();
  const salida = [];
  for (const archivo of CORPUS) {
    const corpus = require('./corpus/' + archivo);
    const ahora = new Date(corpus.ahora);
    for (const caso of corpus.casos) {
      for (const turno of caso.turnos || []) {
        const texto = normalizarDictado(typeof turno === 'string' ? turno : turno.texto || '', ahora);
        if (!texto || vistas.has(texto) || texto.split(' ').length < 4) continue;
        vistas.add(texto);
        salida.push({...etiquetarConReglas(texto, corpus.catalogo), catalogo: corpus.catalogo, origen: archivo});
      }
    }
  }
  return salida;
}

// Una frase va a prueba según un resumen de su texto (estable entre corridas).
const aPrueba = texto => [...texto].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 5 === 0;

function medir(etiquetadorDe, frases) {
  let bien = 0, total = 0, frasesBien = 0;
  const porEtiqueta = Object.fromEntries(ETIQUETAS.map(e => [e, {tp: 0, fp: 0, fn: 0}]));
  const spans = etiquetas => {
    const s = new Set();
    let actual = null;
    etiquetas.forEach((e, i) => {
      if (e.startsWith('B-') || e === 'O' || (actual && e.slice(2) !== actual.tipo)) {
        if (actual) s.add(actual.tipo + ':' + actual.desde + '-' + (i - 1));
        actual = e === 'O' ? null : {tipo: e.slice(2), desde: i};
      }
    });
    if (actual) s.add(actual.tipo + ':' + actual.desde + '-' + (etiquetas.length - 1));
    return s;
  };
  for (const f of frases) {
    const predichas = etiquetadorDe(f).map(t => t.etiqueta);
    let todas = true;
    f.etiquetas.forEach((e, i) => { total++; if (predichas[i] === e) bien++; else todas = false; });
    if (todas) frasesBien++;
    const real = spans(f.etiquetas), pred = spans(predichas);
    for (const s of pred) porEtiqueta[s.split(':')[0]][real.has(s) ? 'tp' : 'fp']++;
    for (const s of real) if (!pred.has(s)) porEtiqueta[s.split(':')[0]].fn++;
  }
  const f1 = ({tp, fp, fn}) => (tp ? Math.round(2000 * tp / (2 * tp + fp + fn)) / 10 : (fp + fn ? 0 : null));
  return {
    frases: frases.length,
    palabras: Math.round(1000 * bien / total) / 10,
    frasesExactas: Math.round(1000 * frasesBien / frases.length) / 10,
    f1PorEtiqueta: Object.fromEntries(Object.entries(porEtiqueta).map(([e, c]) => [e, f1(c)])),
  };
}

function main() {
  const t0 = Date.now();
  const genEntreno = generar(4000, 11, nombresEntreno);
  const genPrueba = generar(1000, 29, nombresPrueba);
  const corpus = frasesDeCorpus();
  const corpusEntreno = corpus.filter(f => !aPrueba(f.texto));
  const corpusPrueba = corpus.filter(f => aPrueba(f.texto));

  if (process.argv.includes('--muestra')) {
    const paso = Math.max(1, Math.floor(corpus.length / 15));
    for (let i = 0; i < corpus.length; i += paso) {
      const f = corpus[i];
      console.log(f.tokens.map((t, j) => sinTildes(t.texto) + (f.etiquetas[j] === 'O' ? '' : '/' +
        (f.etiquetas[j].startsWith('B-') ? f.etiquetas[j].slice(2) : '+'))).join(' '));
    }
  }

  const pesos = compactar(entrenar([...genEntreno, ...corpusEntreno], {epocas: 8}), UMBRAL);
  const json = JSON.stringify(pesos);
  fs.writeFileSync(SALIDA, json + '\n');
  const usar = f => crearEtiquetador(pesos, f.catalogo).etiquetar(f.texto);
  const reglas = f => {
    const r = etiquetarConReglas(f.texto, f.catalogo);
    return r.tokens.map((t, i) => ({...t, etiqueta: r.etiquetas[i]}));
  };
  const resumen = {
    datos: {generadorEntreno: genEntreno.length, generadorPrueba: genPrueba.length,
      corpusEntreno: corpusEntreno.length, corpusPrueba: corpusPrueba.length},
    pesos: {rasgos: Object.keys(pesos).length, bytes: Buffer.byteLength(json),
      gzip: zlib.gzipSync(json, {level: 9}).length},
    pruebaGenerador: medir(usar, genPrueba),
    pruebaCorpus: medir(usar, corpusPrueba),
    acuerdoReglasConGenerador: medir(reglas, genPrueba).palabras,
    segundos: Math.round((Date.now() - t0) / 100) / 10,
  };
  console.log(JSON.stringify(resumen, null, 1));
  return resumen;
}

if (require.main === module) main();

module.exports = {medir, frasesDeCorpus, nombresPrueba, nombresEntreno};
