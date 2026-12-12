'use strict';
// Examen de conversaciones (ronda 4, diciembre 2026).
// Pasa cada conversación de conversaciones.json por el mismo camino que usa el
// laboratorio de la app: motor XState + intérprete v2 con Fuse.js + validador de
// decisiones, con alumnos y agenda inventados. No escribe nada ni usa la red.
//   node examinar.cjs            resumen y tabla por conversación
//   node examinar.cjs --detalle  además, cada turno que falla y por qué
//   node examinar.cjs --json r.json  guarda los resultados
const path = require('node:path');
const fs = require('node:fs');
const {waitFor} = require('xstate');
const {crearMotor} = require('../motor.cjs');
const D = require('../decisiones.cjs');

const EXAMEN = require('./conversaciones.json');
const estable = s => !['procesando', 'clasificar', 'escuchando', 'hablando'].includes(s.value);
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function revisarTurno(espera, s) {
  const c = s.context, fallas = [];
  const texto = [c.respuesta, c.pregunta].filter(Boolean).join('\n');
  if (espera.clases) {
    const hay = c.clases.map(x => [x.alumnoId ? x.alumno : null, x.fecha, x.inicio, x.fin]);
    if (!igual(hay, espera.clases)) fallas.push('borrador: esperaba ' + JSON.stringify(espera.clases) + ', quedó ' + JSON.stringify(hay));
  }
  const pregunta = Boolean(c.pregunta) || /\?/.test(c.respuesta || '');
  if (espera.pregunta === true && !pregunta) fallas.push('debía preguntar algo y no preguntó');
  if (espera.pregunta === false && pregunta) fallas.push('no debía preguntar y preguntó');
  if (espera.confirmado === true && !c.confirmado) fallas.push('debía confirmar la simulación');
  for (const t of espera.incluye || []) if (!texto.includes(t)) fallas.push('la respuesta no dice «' + t + '»');
  for (const t of espera.noIncluye || []) if (texto.includes(t)) fallas.push('la respuesta dice «' + t + '»');
  return fallas;
}

async function correrConversacion(conv, examen = EXAMEN) {
  const api = D.crearAdaptadorSintetico({alumnos: examen.alumnos, bloques: examen.agenda});
  const ahora = () => new Date(examen.ahora);
  const actor = crearMotor({api, validar: D.validar, ahora, combinacion: 'fuse'});
  const turnos = [];
  try {
    for (const t of conv.turnos) {
      actor.send({type: 'TEXTO', texto: t.dice});
      const s = await waitFor(actor, estable, {timeout: 8000});
      const fallas = revisarTurno(t.espera, s);
      turnos.push({dice: t.dice, ok: !fallas.length, fallas, respuesta: s.context.respuesta, pregunta: s.context.pregunta});
    }
  } finally { actor.stop(); }
  const primerError = turnos.findIndex(t => !t.ok);
  return {id: conv.id, tema: conv.tema, largo: conv.turnos.length, ok: primerError < 0,
    turnosOk: turnos.filter(t => t.ok).length, hastaPrimerError: primerError < 0 ? turnos.length : primerError, turnos};
}

async function examinar(examen = EXAMEN) {
  const resultados = [];
  for (const conv of examen.conversaciones) resultados.push(await correrConversacion(conv, examen));
  const porLargo = {};
  for (const r of resultados) {
    const g = porLargo[r.largo] ||= {conversaciones: 0, completas: 0, turnos: 0, turnosOk: 0};
    g.conversaciones++; g.completas += r.ok ? 1 : 0; g.turnos += r.largo; g.turnosOk += r.turnosOk;
  }
  const total = resultados.reduce((a, r) => ({conversaciones: a.conversaciones + 1, completas: a.completas + (r.ok ? 1 : 0),
    turnos: a.turnos + r.largo, turnosOk: a.turnosOk + r.turnosOk}), {conversaciones: 0, completas: 0, turnos: 0, turnosOk: 0});
  return {total, porLargo, resultados};
}

module.exports = {examinar, correrConversacion, revisarTurno};

if (require.main === module) {
  (async () => {
    const args = process.argv.slice(2);
    const r = await examinar();
    const pct = (a, b) => (100 * a / b).toFixed(1).replace('.', ',') + ' %';
    console.log('Examen de conversaciones: ' + r.total.completas + ' de ' + r.total.conversaciones +
      ' conversaciones sin ningún error (' + pct(r.total.completas, r.total.conversaciones) + ')');
    console.log('Turnos correctos: ' + r.total.turnosOk + ' de ' + r.total.turnos + ' (' + pct(r.total.turnosOk, r.total.turnos) + ')');
    for (const [largo, g] of Object.entries(r.porLargo)) {
      console.log('  ' + largo + ' turnos: ' + g.completas + '/' + g.conversaciones + ' conversaciones, ' + g.turnosOk + '/' + g.turnos + ' turnos');
    }
    console.log('\n| Conversación | Tema | Turnos bien | Primer error |\n|---|---|---:|---:|');
    for (const c of r.resultados) {
      console.log('| ' + c.id + ' | ' + c.tema + ' | ' + c.turnosOk + '/' + c.largo + ' | ' + (c.ok ? '—' : 'turno ' + (c.hastaPrimerError + 1)) + ' |');
    }
    if (args.includes('--detalle')) {
      for (const c of r.resultados) for (const [i, t] of c.turnos.entries()) if (!t.ok) {
        console.log('\n' + c.id + ' turno ' + (i + 1) + ': «' + t.dice + '»\n  KODAMA: ' + t.respuesta.replace(/\n/g, ' | ') + (t.pregunta ? ' [' + t.pregunta + ']' : ''));
        for (const f of t.fallas) console.log('  ✗ ' + f);
      }
    }
    const j = args.indexOf('--json');
    if (j >= 0 && args[j + 1]) fs.writeFileSync(path.resolve(args[j + 1]), JSON.stringify(r, null, 2));
  })().catch(e => { console.error(e); process.exit(1); });
}
