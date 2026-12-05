'use strict';

// Votantes opcionales del laboratorio de combinaciones (ronda 3, diciembre 2026).
// Cada votante da una segunda opinión; nunca escribe nada ni usa la red.
//  - Fuse.js: elige un alumno cuando las reglas dudan, solo si el nombre se parece
//    claramente a uno (y con margen sobre el segundo).
//  - Chrono (español): lista las horas que encuentra en el dictado. Si una clase de
//    la propuesta nueva empieza a una hora que Chrono no ve, se queda la propuesta
//    vieja. Compara la hora sin mañana/tarde, porque Chrono no entiende «de 3 a 4 de
//    la tarde» como dos horas de la tarde.

const Fuse = require('fuse.js');
const chronoEs = require('chrono-node/es');

const sinTildes = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function alumnoFuse(texto, candidatos) {
  const palabras = sinTildes(texto).split(/[^a-zñ]+/).filter(p => p.length > 2);
  if (!palabras.length || !candidatos.length) return null;
  const fuse = new Fuse(palabras, {includeScore: true, threshold: 0.4});
  const puntos = candidatos.map(a => {
    const partes = sinTildes(a.nombre).split(/\s+/);
    const nombre = fuse.search(partes[0])[0]?.score ?? 1;
    const apellido = partes[1] ? (fuse.search(partes[1])[0]?.score ?? 0.6) : 0;
    return {a, s: nombre * 0.7 + apellido * 0.3, nombre, apellido};
  }).sort((x, y) => x.s - y.s);
  // Si se dijo algo más que el nombre (un apellido) y no se parece al suyo, no se elige:
  // «Gustavo a liendre» no es «Gustavo Cejas».
  const corto = palabras.length <= 3;
  if (corto && palabras.length > 1 && puntos[0] && puntos[0].apellido > 0.35) return null;
  if (puntos[0].s > 0.3) return null;
  if (puntos[1] && puntos[1].s - puntos[0].s < 0.15) return null;
  return puntos[0].a.id;
}

function horasChrono(texto, ahora) {
  const dos = n => String(n).padStart(2, '0');
  const horas = [];
  for (const r of chronoEs.parse(texto, ahora, {forwardDate: true})) {
    for (const c of [r.start, r.end]) {
      if (!c || !c.isCertain('hour')) continue;
      const h = c.get('hour') % 12, m = dos(c.get('minute') || 0);
      horas.push(dos(h) + ':' + m, dos(h + 12) + ':' + m);
    }
  }
  return horas;
}

const COMBINACIONES = {
  etiquetador: () => ({}),
  fuse: () => ({alumno: alumnoFuse}),
  'fuse-chrono': () => ({alumno: alumnoFuse, tiempo: horasChrono}),
};

function crearVotantes(combinacion) {
  return (COMBINACIONES[combinacion] || COMBINACIONES.etiquetador)();
}

module.exports = {crearVotantes, alumnoFuse, horasChrono, COMBINACIONES: Object.keys(COMBINACIONES)};
