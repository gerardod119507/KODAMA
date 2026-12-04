'use strict';

// Etapa 2 de la ronda 3: etiquetador de secuencias entrenable.
// Perceptrón promediado escrito a mano (sin librerías): mira cada palabra,
// sus vecinas y las etiquetas que ya puso, y elige una etiqueta BIO.
// Entrenar es `entrenar.cjs` (Node); en el celular solo se usa `etiquetar`.

const ETIQUETAS = ['VERBO', 'ALUMNO', 'ALUMNO_NUEVO', 'CANTIDAD', 'DIA', 'FECHA', 'MES', 'ANIO',
  'RELATIVO', 'FESTIVO', 'HORA', 'PERIODO', 'RANGO', 'DURACION', 'REPETICION', 'MISMO',
  'CONECTOR', 'RELLENO'];
const CLASES = ['O', ...ETIQUETAS.flatMap(e => ['B-' + e, 'I-' + e])];

const DIAS = new Set(['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'sabados',
  'domingo', 'domingos']);
const MESES = new Set(['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'setiembre', 'octubre', 'noviembre', 'diciembre']);
const NUMEROS = new Set(['un', 'una', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho',
  'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'veinte', 'treinta', 'primero', 'media']);

const sinTildes = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Palabras con su posición en el texto original (para volver a él después).
function tokenizar(texto) {
  return [...String(texto).matchAll(/\d{1,2}:\d{2}|\d+|[\p{L}\p{M}]+/gu)]
    .map(m => ({texto: m[0], inicio: m.index, fin: m.index + m[0].length}));
}

function distancia(a, b) {
  if (Math.abs(a.length - b.length) > 3) return 9;
  let previa = Array.from({length: b.length + 1}, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const fila = [i];
    for (let j = 1; j <= b.length; j++) {
      fila[j] = Math.min(previa[j] + 1, fila[j - 1] + 1, previa[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previa = fila;
  }
  return previa[b.length];
}

// Palabras de los nombres del catálogo, para el rasgo «se parece a un alumno».
function prepararCatalogo(catalogo = []) {
  const palabras = new Set();
  for (const a of catalogo) {
    for (const p of sinTildes(a.nombre || '').split(/[^a-zñ]+/)) if (p.length >= 3) palabras.add(p);
  }
  return {palabras: [...palabras], cache: new Map()};
}

function parecidoCatalogo(palabra, cat) {
  if (!cat || palabra.length < 3) return 0;
  if (cat.cache.has(palabra)) return cat.cache.get(palabra);
  let mejor = 0;
  for (const p of cat.palabras) {
    if (p === palabra) { mejor = 2; break; }
    const d = distancia(palabra, p);
    const largo = Math.max(p.length, palabra.length);
    if (largo >= 5 && d <= Math.max(1, Math.floor(largo / 4)) && p[0] === palabra[0]) mejor = 1;
  }
  cat.cache.set(palabra, mejor);
  return mejor;
}

function clase(w) {
  if (/^\d{1,2}:\d{2}$/.test(w)) return 'reloj';
  if (/^(?:19|20)\d\d$/.test(w)) return 'anio';
  if (/^\d+$/.test(w)) return Number(w) <= 12 ? 'n12' : Number(w) <= 31 ? 'n31' : 'num';
  if (NUMEROS.has(w)) return 'nw';
  if (DIAS.has(w)) return 'dia';
  if (MESES.has(w)) return 'mes';
  return 'pal';
}

// Rasgos que no dependen de las etiquetas: se calculan una vez por frase.
function rasgosFijos(tokens, cat) {
  const w = tokens.map(t => sinTildes(t.texto));
  const c = w.map(clase);
  const al = w.map(p => parecidoCatalogo(p, cat));
  const get = (arr, i, def) => (i >= 0 && i < arr.length ? arr[i] : def);
  return w.map((p, i) => {
    const f = ['b', 'w=' + p, 'c=' + c[i], 'p3=' + p.slice(0, 3), 's3=' + p.slice(-3), 's2=' + p.slice(-2),
      'w-1=' + get(w, i - 1, '<'), 'w+1=' + get(w, i + 1, '>'), 'w-2=' + get(w, i - 2, '<'),
      'w+2=' + get(w, i + 2, '>'), 'w+3=' + get(w, i + 3, '>'), 'c-1=' + get(c, i - 1, '<'), 'c+1=' + get(c, i + 1, '>'),
      'c-2=' + get(c, i - 2, '<'), 'c+2=' + get(c, i + 2, '>'),
      'w-1w=' + get(w, i - 1, '<') + '_' + p, 'ww+1=' + p + '_' + get(w, i + 1, '>'),
      'cat=' + al[i], 'cat-1=' + get(al, i - 1, 0), 'cat+1=' + get(al, i + 1, 0)];
    if (/^\p{Lu}/u.test(tokens[i].texto) && i > 0) f.push('may');
    return f;
  });
}

function rasgosDinamicos(previas) {
  const t1 = previas.at(-1) || '<', t2 = previas.at(-2) || '<';
  return ['t-1=' + t1, 't-2=' + t2 + '_' + t1];
}

// Una etiqueta I- solo puede seguir a B- o I- de la misma clase.
function permitida(etiqueta, anterior) {
  if (!etiqueta.startsWith('I-')) return true;
  return anterior !== undefined && anterior !== 'O' && anterior.slice(2) === etiqueta.slice(2);
}

function puntuar(pesos, rasgos) {
  const puntos = new Map();
  for (const r of rasgos) {
    const fila = pesos[r];
    if (!fila) continue;
    for (const k in fila) puntos.set(k, (puntos.get(k) || 0) + fila[k]);
  }
  return puntos;
}

function elegir(puntos, anterior) {
  let mejor = 'O', valor = -Infinity;
  for (const e of CLASES) {
    if (!permitida(e, anterior)) continue;
    const v = puntos.get(e) || 0;
    if (v > valor) { valor = v; mejor = e; }
  }
  return mejor;
}

function decodificar(pesos, fijos) {
  const salida = [];
  for (let i = 0; i < fijos.length; i++) {
    salida.push(elegir(puntuar(pesos, [...fijos[i], ...rasgosDinamicos(salida)]), salida.at(-1)));
  }
  return salida;
}

// Entrenamiento: perceptrón promediado (Collins 2002), con las etiquetas
// predichas como contexto, igual que al usarlo.
function entrenar(frases, {epocas = 8, semilla = 7, alAvanzar} = {}) {
  const w = Object.create(null), totales = Object.create(null), marcas = Object.create(null);
  let paso = 0;
  const actualizar = (rasgo, etiqueta, delta) => {
    const clave = rasgo + '\u0001' + etiqueta;
    w[rasgo] ||= Object.create(null);
    const actual = w[rasgo][etiqueta] || 0;
    totales[clave] = (totales[clave] || 0) + (paso - (marcas[clave] || 0)) * actual;
    marcas[clave] = paso;
    w[rasgo][etiqueta] = actual + delta;
  };
  let azar = semilla >>> 0;
  const aleatorio = () => ((azar = (azar * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const preparadas = frases.map(f => ({fijos: rasgosFijos(f.tokens, prepararCatalogo(f.catalogo)), etiquetas: f.etiquetas}));
  for (let e = 0; e < epocas; e++) {
    const orden = preparadas.map((_, i) => i).sort(() => aleatorio() - 0.5);
    let errores = 0, total = 0;
    for (const n of orden) {
      const {fijos, etiquetas} = preparadas[n];
      const predichas = [];
      for (let i = 0; i < fijos.length; i++) {
        paso++;
        const rasgos = [...fijos[i], ...rasgosDinamicos(predichas)];
        const mejor = elegir(puntuar(w, rasgos), predichas.at(-1));
        const real = etiquetas[i];
        if (mejor !== real) {
          errores++;
          for (const r of rasgos) { actualizar(r, real, 1); actualizar(r, mejor, -1); }
        }
        total++;
        predichas.push(mejor);
      }
    }
    if (alAvanzar) alAvanzar({epoca: e + 1, errores, total});
  }
  // Promedio de todos los pasos, redondeado y sin los pesos casi nulos.
  const promedio = Object.create(null);
  for (const rasgo in w) {
    for (const etiqueta in w[rasgo]) {
      const clave = rasgo + '\u0001' + etiqueta;
      const total = (totales[clave] || 0) + (paso - (marcas[clave] || 0)) * w[rasgo][etiqueta];
      const valor = total / paso;
      if (Math.abs(valor) < 0.05) continue;
      (promedio[rasgo] ||= {})[etiqueta] = Math.round(valor * 10) / 10;
    }
  }
  return promedio;
}

// Pesos compactos para el bundle: {rasgo: [índice de clase, peso entero, …]}.
function compactar(pesos, umbral = 1) {
  const salida = {};
  for (const rasgo of Object.keys(pesos).sort()) {
    const fila = [];
    for (const [etiqueta, valor] of Object.entries(pesos[rasgo])) {
      const entero = Math.round(valor);
      if (Math.abs(valor) >= umbral && entero) fila.push(CLASES.indexOf(etiqueta), entero);
    }
    if (fila.length) salida[rasgo] = fila;
  }
  return salida;
}

function expandir(pesos) {
  const salida = Object.create(null);
  for (const rasgo in pesos) {
    const fila = pesos[rasgo];
    if (!Array.isArray(fila)) { salida[rasgo] = fila; continue; }
    salida[rasgo] = Object.create(null);
    for (let i = 0; i < fila.length; i += 2) salida[rasgo][CLASES[fila[i]]] = fila[i + 1];
  }
  return salida;
}

function crearEtiquetador(pesosGuardados, catalogo = []) {
  const pesos = expandir(pesosGuardados);
  const cat = prepararCatalogo(catalogo);
  return Object.freeze({
    etiquetar(texto) {
      const tokens = tokenizar(texto);
      const etiquetas = decodificar(pesos, rasgosFijos(tokens, cat));
      return tokens.map((t, i) => ({...t, etiqueta: etiquetas[i]}));
    },
  });
}

// Agrupa palabras B-/I- en tramos: [{tipo, texto, inicio, fin}].
function tramos(etiquetadas, original) {
  const salida = [];
  for (const t of etiquetadas) {
    if (t.etiqueta === 'O') continue;
    const tipo = t.etiqueta.slice(2);
    const ultimo = salida.at(-1);
    if (t.etiqueta.startsWith('I-') && ultimo?.tipo === tipo) ultimo.fin = t.fin;
    else salida.push({tipo, inicio: t.inicio, fin: t.fin});
  }
  return salida.map(s => ({...s, texto: original.slice(s.inicio, s.fin)}));
}

module.exports = {ETIQUETAS, CLASES, tokenizar, sinTildes, rasgosFijos, prepararCatalogo,
  decodificar, entrenar, compactar, expandir, crearEtiquetador, tramos, permitida};
