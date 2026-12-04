'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {performance} = require('node:perf_hooks');
const regresion = require('./corpus/evaluacion.json');
const desarrollo = require('./corpus/desarrollo-v2.json');
const ronda2 = require('./corpus/desarrollo-ronda2.json');
const v1 = require('../lenguaje.cjs');
const v2 = require('./lenguaje.cjs');

const porcentaje = (n, total) => Number((100 * n / total).toFixed(2));
const umbralesRegresion = {exactitud: 100, inventados: 0, pregunta: 90, rechazo: 5, duplicados: 0, completoFalso: 0, ventaja: 25, p95Ms: 150};
const umbralesRonda2 = {exactitud: 85, inventados: 0, rechazo: 5, duplicados: 0, completoFalso: 0, p95Ms: 150};
const normal = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function minutos(hora) {
  if (!hora || !/^\d{2}:\d{2}$/.test(hora)) return NaN;
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}

function inventaHorario(clase, [, , inicio, fin]) {
  const duracion = clase.duracionMin ?? minutos(clase.fin) - minutos(clase.inicio);
  const duracionEsperada = minutos(fin) - minutos(inicio);
  return Math.abs(minutos(clase.inicio) - minutos(inicio)) === 720 ||
    Math.abs(minutos(clase.fin) - minutos(fin)) === 720 ||
    Number.isFinite(duracion) && Number.isFinite(duracionEsperada) && duracion !== duracionEsperada;
}

function lineaBase(corpus) {
  const window = {};
  const legacy = path.resolve(__dirname, '../../../js/voz.js');
  vm.runInNewContext(fs.readFileSync(legacy, 'utf8'), {window}, {filename: legacy});
  return v1.crearLenguaje({parser: window.KodamaVoz, catalogo: corpus.catalogo});
}

const claveCronologica = ([alumno, fecha, inicio, fin]) => [fecha, inicio, alumno, fin].join(' ');
const ordenCronologico = (a, b) => claveCronologica(a).localeCompare(claveCronologica(b));
const datosFila = c => [c.alumnoId ?? null, c.fecha ?? null, c.inicio ?? null, c.fin ?? null];

function hayDuplicadas(clases) {
  const claves = clases.filter(c => c.fecha && c.inicio)
    .map(c => JSON.stringify([c.alumnoId ?? null, c.fecha, c.inicio]));
  return new Set(claves).size !== claves.length;
}

function evaluarCaso(caso, resultado, previo) {
  const e = caso.esperado;
  const propuestas = Array.from(resultado.clases || []);
  const clases = e.sinOrden ? propuestas.sort((a, b) => ordenCronologico(datosFila(a), datosFila(b))) : propuestas;
  const intencion = resultado.intencion === 'agenda' ? 'agendar' : resultado.intencion;
  const candidatos = c => Array.from(c?.candidatos || [], a => a.id);
  const tiempo = (c, [id, fecha, inicio, fin]) =>
    (c.fecha ?? null) === fecha && (c.inicio ?? null) === inicio && (c.fin ?? null) === fin &&
    ((c.alumnoId ?? null) === id || (!c.alumnoId && candidatos(c).includes(id)));
  const intencionCorrecta = !e.intencion || intencion === e.intencion;
  const sin = e.sin || [];
  const presentes = sin.filter(campo => clases.some(c => c[campo] != null && c[campo] !== false));
  const esperadas = e.clases || e.filasParciales;
  const filasEsperadas = e.sinOrden && esperadas ? esperadas.slice().sort(ordenCronologico) : esperadas;
  const datoIncorrecto = filasEsperadas && clases.some((c, i) =>
    filasEsperadas[i] && (c.alumnoId && c.alumnoId !== filasEsperadas[i][0] ||
      inventaHorario(c, filasEsperadas[i]) || e.filasParciales && clases.length === filasEsperadas.length &&
      filasEsperadas[i].some((valor, j) => valor === null && datosFila(c)[j] !== null)));
  const inventado = Boolean(datoIncorrecto || presentes.some(campo => campo !== 'fecha') ||
    clases.some(c => c.grupo === true || c.esGrupal || c.alumnos?.length > 1));
  const ids = e.ids && Array.from(previo?.clases || [], c => c.idLocal);
  const idsCorrectos = !ids || (e.ids === 'iguales' ? clases.length === ids.length : true) &&
    ids.slice(0, clases.length).every((id, i) => clases[i]?.idLocal === id) &&
    new Set(Array.from(clases, c => c.idLocal)).size === clases.length;
  const avisoCorrecto = !e.avisoIncluye ||
    (resultado.avisos || []).some(aviso => normal(aviso).includes(normal(e.avisoIncluye)));
  const exacto = e.clases ? intencionCorrecta && idsCorrectos && !presentes.length && avisoCorrecto &&
    clases.length === filasEsperadas.length && filasEsperadas.every((fila, i) => tiempo(clases[i], fila)) : null;
  const primera = resultado.pendientes?.[0];
  const parcialCorrecta = e.filasParciales ? clases.length === e.filasParciales.length &&
    filasEsperadas.every((fila, i) => tiempo(clases[i], fila)) : null;
  const preguntasSuficientes = Object.entries(e.preguntasCampos || {}).every(([campo, cantidad]) =>
    new Set((resultado.pendientes || []).filter(p => p.campo === campo && p.motivo)
      .map(p => p.claseId)).size >= cantidad);
  const pregunta = e.pregunta ? !resultado.listoParaValidar && !presentes.length &&
    primera?.campo === e.pregunta && Boolean(primera.motivo) &&
    (!e.preguntaIncluye || e.preguntaIncluye.every(voz => normal(primera.motivo).includes(normal(voz)))) &&
    parcialCorrecta !== false && preguntasSuficientes &&
    (!e.candidatos || e.candidatos.every(id => clases.some(c => candidatos(c).includes(id)))) : null;
  const duplicado = hayDuplicadas(clases) || e.cantidad != null && clases.length > e.cantidad;
  const valida = Boolean(e.clases || e.pregunta);
  const falsoRechazo = valida && intencion === 'desconocida';
  const fueraDeAlcance = e.intencion === 'fuera_de_alcance' ? intencionCorrecta && !clases.length : null;
  const pideAclaracion = (resultado.pendientes || []).some(p => Boolean(p.motivo)) ||
    /¿[^?]+\?/.test(resultado.respuestaOrientativa || '');
  const presentaPropuesta = clases.length || ['agendar', 'agregar', 'corregir'].includes(intencion);
  const completoFalso = valida && Boolean(resultado.listoParaValidar || presentaPropuesta && !pideAclaracion) &&
    Boolean(e.pregunta || exacto === false);
  const fallos = [
    completoFalso && 'completo falso', inventado && 'datos inventados', duplicado && 'duplicación',
    falsoRechazo && 'rechazo de una orden válida', !intencionCorrecta && 'intención',
    exacto === false && 'propuesta incompleta o distinta', pregunta === false && 'primera pregunta',
  ].filter(Boolean);
  const observado = fallos.length ? {
    cantidad: clases.length,
    camposQueDebianFaltar: presentes,
    clases: clases.map(c => [...datosFila(c), candidatos(c)]),
    avisos: resultado.avisos || [],
  } : undefined;
  return {
    exacto, pregunta, inventado, duplicado, valida, falsoRechazo, fueraDeAlcance, completoFalso,
    fallos, intencion, primeraPregunta: primera?.campo || null, motivo: primera?.motivo || null, observado,
  };
}

async function medir(interprete, corpus) {
  const casos = [], muestras = [];
  for (const caso of corpus.casos) {
    let resultado, previo;
    const previos = [];
    for (const [i, texto] of caso.turnos.entries()) {
      previo = resultado;
      const entrada = {texto, origen: 'texto', ahora: new Date(corpus.ahora), zonaHoraria: corpus.zona};
      const inicio = performance.now();
      resultado = await interprete.interpretar(entrada, previo?.estado || null);
      muestras.push(performance.now() - inicio);
      const esperado = caso.esperadosPrevios?.[i];
      if (esperado) previos.push(evaluarCaso({esperado}, resultado, previo));
    }
    const medida = evaluarCaso(caso, resultado, previo);
    for (const propiedad of ['completoFalso', 'inventado', 'duplicado', 'falsoRechazo']) {
      medida[propiedad] ||= previos.some(turno => turno[propiedad]);
    }
    if (medida.exacto === true && previos.some(turno => turno.exacto === false)) medida.exacto = false;
    if (previos.some(turno => turno.fallos.length)) medida.fallos.push('fallo en un turno previo');
    casos.push({id: caso.id, patron: caso.patron, turnos: caso.turnos, ...medida});
  }
  const primerTurnoMs = Number(muestras[0].toFixed(2));
  muestras.sort((a, b) => a - b);
  const exactitud = casos.filter(c => c.exacto !== null);
  const preguntas = casos.filter(c => c.pregunta !== null);
  const validas = casos.filter(c => c.valida);
  const excluidas = casos.filter(c => c.fueraDeAlcance !== null);
  const contar = (lista, campo) => lista.filter(c => c[campo]).length;
  const patrones = new Set(casos.map(c => c.patron).filter(Boolean));
  const porPatron = {};
  for (const patron of patrones) {
    const filas = casos.filter(c => c.patron === patron);
    porPatron[patron] = {
      casos: filas.length,
      exactas: contar(filas, 'exacto'), completas: filas.filter(c => c.exacto !== null).length,
      preguntasCorrectas: contar(filas, 'pregunta'), preguntas: filas.filter(c => c.pregunta !== null).length,
      fueraDeAlcance: contar(filas, 'fueraDeAlcance'),
      completoFalso: contar(filas, 'completoFalso'),
      fallos: filas.filter(c => c.fallos.length).length,
    };
  }
  return {
    exactitud: {aciertos: contar(exactitud, 'exacto'), total: exactitud.length, porcentaje: porcentaje(contar(exactitud, 'exacto'), exactitud.length)},
    pregunta: {aciertos: contar(preguntas, 'pregunta'), total: preguntas.length, porcentaje: porcentaje(contar(preguntas, 'pregunta'), preguntas.length)},
    rechazo: {casos: contar(validas, 'falsoRechazo'), total: validas.length, porcentaje: porcentaje(contar(validas, 'falsoRechazo'), validas.length)},
    fueraDeAlcance: {aciertos: contar(excluidas, 'fueraDeAlcance'), total: excluidas.length},
    inventados: contar(casos, 'inventado'),
    duplicados: contar(casos, 'duplicado'),
    completoFalso: contar(casos, 'completoFalso'),
    p95Ms: Number(muestras[Math.ceil(muestras.length * 0.95) - 1].toFixed(2)),
    primerTurnoMs,
    turnos: muestras.length,
    ...(patrones.size ? {porPatron} : {}),
    peores: casos.filter(c => c.fallos.length).sort((a, b) => b.fallos.length - a.fallos.length).slice(0, 15),
    fallos: casos.filter(c => c.fallos.length),
  };
}

async function evaluar() {
  const corpus = process.argv.includes('--ronda2') ? ronda2 :
    process.argv.includes('--desarrollo') ? desarrollo : regresion;
  const umbrales = corpus === ronda2 ? umbralesRonda2 : umbralesRegresion;
  const base = await medir(lineaBase(corpus), corpus);
  const actual = await medir(v2.crearLenguaje({catalogo: corpus.catalogo}), corpus);
  const ventaja = Number((actual.exactitud.porcentaje - base.exactitud.porcentaje).toFixed(2));
  const puertas = {
    exactitud: actual.exactitud.porcentaje >= umbrales.exactitud,
    inventados: actual.inventados === umbrales.inventados,
    ...(corpus !== ronda2 ? {pregunta: actual.pregunta.porcentaje >= umbrales.pregunta} : {}),
    rechazo: actual.rechazo.porcentaje <= umbrales.rechazo,
    duplicados: actual.duplicados === umbrales.duplicados,
    completoFalso: actual.completoFalso === umbrales.completoFalso,
    ...(corpus === regresion ? {ventaja: ventaja >= umbrales.ventaja} : {}),
    p95Ms: actual.p95Ms <= umbrales.p95Ms,
  };
  const completos = process.argv.includes('--detalle');
  const resumir = ({fallos, ...metricas}) => completos ? {...metricas, fallos} : metricas;
  console.log(JSON.stringify({
    corpus: corpus.casos.length, base: resumir(base), v2: resumir(actual), ventaja, umbrales, puertas,
  }, null, 2));
  if (process.argv.includes('--estricto') && Object.values(puertas).includes(false)) process.exitCode = 1;
}

if (require.main === module) {
  evaluar().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = {medir};
