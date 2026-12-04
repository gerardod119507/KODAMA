'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {performance} = require('node:perf_hooks');
const corpus = require('./corpus/evaluacion.json');
const v1 = require('../lenguaje.cjs');
const v2 = require('./lenguaje.cjs');

const variantes = {
  nlp: {nlp: false},
  chrono: {chrono: false},
  rrule: {rrule: false},
  recognizers: null,
};
const porcentaje = (n, total) => Number((100 * n / total).toFixed(2));
const umbrales = {exactitud: 80, inventados: 0, pregunta: 90, rechazo: 5, duplicados: 0, ventaja: 25, p95Ms: 150};

function minutos(hora) {
  if (!hora || !/^\d{2}:\d{2}$/.test(hora)) return NaN;
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}

function inventaHorario(clase, [, , inicio, fin]) {
  const duracion = clase.duracionMin ?? minutos(clase.fin) - minutos(clase.inicio);
  return Math.abs(minutos(clase.inicio) - minutos(inicio)) === 720 ||
    Math.abs(minutos(clase.fin) - minutos(fin)) === 720 ||
    Number.isFinite(duracion) && duracion !== minutos(fin) - minutos(inicio);
}

function lineaBase() {
  const window = {};
  const legacy = path.resolve(__dirname, '../../../js/voz.js');
  vm.runInNewContext(fs.readFileSync(legacy, 'utf8'), {window}, {filename: legacy});
  return v1.crearLenguaje({parser: window.KodamaVoz, catalogo: corpus.catalogo});
}

function candidatoRecognizers() {
  const {recognizeDateTime, Culture, DateTimeOptions} = require('@microsoft/recognizers-text-date-time');
  return (texto, referenciaLocal) => {
    const entidades = [];
    for (const hallazgo of recognizeDateTime(texto, Culture.Spanish, DateTimeOptions.None, referenciaLocal)) {
      const valores = hallazgo.resolution?.values || [];
      const fragmento = texto.slice(hallazgo.start, hallazgo.end + 1);
      const base = {texto: fragmento, posicion: [hallazgo.start, hallazgo.end + 1]};
      if (hallazgo.typeName === 'datetimeV2.date' && valores.length === 1 &&
          /^\d{4}-\d{2}-\d{2}$/.test(valores[0].value)) {
        entidades.push({...base, tipo: 'fecha', fecha: valores[0].value});
      }
      if (hallazgo.typeName === 'datetimeV2.duration' && valores.length === 1 &&
          /\b(?:horas?|minutos?)\b/.test(fragmento) && !/\by (?:medi[ao]|cuarto)\b/.test(fragmento)) {
        const minutos = Number(valores[0].value) / 60;
        if (Number.isInteger(minutos) && minutos > 0 && minutos < 1440) {
          entidades.push({...base, tipo: 'duracion', minutos});
        }
      }
    }
    return entidades;
  };
}

function evaluarCaso(caso, resultado, previo) {
  const e = caso.esperado;
  const clases = resultado.clases || [];
  const intencion = resultado.intencion === 'agenda' ? 'agendar' : resultado.intencion;
  const candidatos = c => Array.from(c?.candidatos || [], a => a.id);
  const tiempo = (c, [id, fecha, inicio, fin]) =>
    c.fecha === fecha && c.inicio === inicio && c.fin === fin &&
    (c.alumnoId === id || (!c.alumnoId && candidatos(c).includes(id)));
  const intencionCorrecta = !e.intencion || intencion === e.intencion;
  const sin = e.sin || [];
  const presentes = sin.filter(campo => clases.some(c => c[campo] != null && c[campo] !== false));
  const datoIncorrecto = e.clases && clases.some((c, i) =>
    e.clases[i] && (c.alumnoId && c.alumnoId !== e.clases[i][0] || inventaHorario(c, e.clases[i])));
  const inventado = Boolean(datoIncorrecto || presentes.some(campo => campo !== 'fecha') ||
    clases.some(c => c.grupo === true || c.esGrupal || c.alumnos?.length > 1));
  const ids = e.ids && Array.from(previo?.clases || [], c => c.idLocal);
  const idsCorrectos = !ids || (e.ids === 'iguales' ? clases.length === ids.length : true) &&
    ids.slice(0, clases.length).every((id, i) => clases[i]?.idLocal === id) &&
    new Set(Array.from(clases, c => c.idLocal)).size === clases.length;
  const exacto = e.clases ? intencionCorrecta && idsCorrectos && !presentes.length &&
    clases.length === e.clases.length && e.clases.every((fila, i) => tiempo(clases[i], fila)) : null;
  const primera = resultado.pendientes?.[0];
  const pregunta = e.pregunta ? !resultado.listoParaValidar && !presentes.length &&
    primera?.campo === e.pregunta && Boolean(primera.motivo) &&
    (!e.candidatos || e.candidatos.every(id => clases.some(c => candidatos(c).includes(id)))) : null;
  const duplicado = e.cantidad != null && clases.length > e.cantidad;
  const valida = Boolean(e.clases || e.pregunta);
  const falsoRechazo = valida && intencion === 'desconocida';
  const fueraDeAlcance = e.intencion === 'fuera_de_alcance' ? intencionCorrecta && !clases.length : null;
  const fallos = [
    inventado && 'datos inventados', duplicado && 'duplicación',
    falsoRechazo && 'rechazo de una orden válida', !intencionCorrecta && 'intención',
    exacto === false && 'propuesta incompleta o distinta', pregunta === false && 'primera pregunta',
  ].filter(Boolean);
  const observado = fallos.length ? {
    cantidad: clases.length,
    camposQueDebianFaltar: presentes,
    clases: Array.from(clases, c => [c.alumnoId, c.fecha, c.inicio, c.fin, candidatos(c)]),
  } : undefined;
  return {
    exacto, pregunta, inventado, duplicado, valida, falsoRechazo, fueraDeAlcance,
    fallos, intencion, primeraPregunta: primera?.campo || null, observado,
  };
}

async function medir(interprete) {
  const casos = [], muestras = [];
  for (const caso of corpus.casos) {
    let resultado, previo;
    for (const texto of caso.turnos) {
      previo = resultado;
      const entrada = {texto, origen: 'texto', ahora: new Date(corpus.ahora), zonaHoraria: corpus.zona};
      const inicio = performance.now();
      resultado = await interprete.interpretar(entrada, previo?.estado || null);
      muestras.push(performance.now() - inicio);
    }
    casos.push({id: caso.id, turnos: caso.turnos, ...evaluarCaso(caso, resultado, previo)});
  }
  const primerTurnoMs = Number(muestras[0].toFixed(2));
  muestras.sort((a, b) => a - b);
  const exactitud = casos.filter(c => c.exacto !== null);
  const preguntas = casos.filter(c => c.pregunta !== null);
  const validas = casos.filter(c => c.valida);
  const excluidas = casos.filter(c => c.fueraDeAlcance !== null);
  const contar = (lista, campo) => lista.filter(c => c[campo]).length;
  return {
    exactitud: {aciertos: contar(exactitud, 'exacto'), total: exactitud.length, porcentaje: porcentaje(contar(exactitud, 'exacto'), exactitud.length)},
    pregunta: {aciertos: contar(preguntas, 'pregunta'), total: preguntas.length, porcentaje: porcentaje(contar(preguntas, 'pregunta'), preguntas.length)},
    rechazo: {casos: contar(validas, 'falsoRechazo'), total: validas.length, porcentaje: porcentaje(contar(validas, 'falsoRechazo'), validas.length)},
    fueraDeAlcance: {aciertos: contar(excluidas, 'fueraDeAlcance'), total: excluidas.length},
    inventados: contar(casos, 'inventado'),
    duplicados: contar(casos, 'duplicado'),
    p95Ms: Number(muestras[Math.ceil(muestras.length * 0.95) - 1].toFixed(2)),
    primerTurnoMs,
    turnos: muestras.length,
    peores: casos.filter(c => c.fallos.length).sort((a, b) => b.fallos.length - a.fallos.length).slice(0, 10),
    fallos: casos.filter(c => c.fallos.length),
  };
}

async function evaluar() {
  const variantesPedidas = process.argv.slice(2).filter(a => a.startsWith('--comparar='))
    .flatMap(a => a.split('=')[1].split(','));
  const crear = opciones => v2.crearLenguaje({catalogo: corpus.catalogo, opciones});
  const [base, actual] = [await medir(lineaBase()), await medir(crear())];
  const comparaciones = {};
  for (const nombre of variantesPedidas) {
    if (!Object.hasOwn(variantes, nombre)) throw Error('Variante desconocida: ' + nombre);
    const opciones = nombre === 'recognizers' ? {reconocedor: candidatoRecognizers()} : variantes[nombre];
    comparaciones[nombre] = await medir(crear(opciones));
  }
  const ventaja = Number((actual.exactitud.porcentaje - base.exactitud.porcentaje).toFixed(2));
  const puertas = {
    exactitud: actual.exactitud.porcentaje >= umbrales.exactitud,
    inventados: actual.inventados === umbrales.inventados,
    pregunta: actual.pregunta.porcentaje >= umbrales.pregunta,
    rechazo: actual.rechazo.porcentaje <= umbrales.rechazo,
    duplicados: actual.duplicados === umbrales.duplicados,
    ventaja: ventaja >= umbrales.ventaja,
    p95Ms: actual.p95Ms <= umbrales.p95Ms,
  };
  const completos = process.argv.includes('--detalle');
  const resumir = ({fallos, ...metricas}) => completos ? {...metricas, fallos} : metricas;
  console.log(JSON.stringify({
    corpus: corpus.casos.length, base: resumir(base), v2: resumir(actual), ventaja, umbrales, puertas,
    comparaciones: Object.fromEntries(Object.entries(comparaciones).map(([k, v]) => [k, resumir(v)])),
  }, null, 2));
  if (process.argv.includes('--estricto') && Object.values(puertas).includes(false)) process.exitCode = 1;
}

evaluar().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
