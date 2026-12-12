'use strict';
// Ronda 4, checkpoint 2: memoria de la conversación. Nombres inventados, distintos
// de los del examen de conversaciones.
const test = require('node:test');
const assert = require('node:assert/strict');
const memoria = require('./memoria.cjs');
const temporal = require('./temporal.cjs');
const {crearLenguaje, ZONA} = require('./lenguaje.cjs');

const catalogo = [
  {id: 'm1', nombre: 'Pablo Quiroga'},
  {id: 'm2', nombre: 'Sonia Arce'},
  {id: 'm3', nombre: 'Sonia Ayala'},
  {id: 'm4', nombre: 'Elmer Choque'},
];
const ahora = new Date('2026-12-10T14:00:00Z'); // jueves 10, 10:00 en La Paz
async function charla(frases) {
  const L = crearLenguaje({catalogo, combinacion: 'fuse'});
  let estado = null;
  const salidas = [];
  for (const texto of frases) {
    const r = await L.interpretar({texto, origen: 'texto', ahora, zonaHoraria: ZONA}, estado);
    if (r.estado || r.intencion === 'cancelar' || r.intencion === 'deshacer') estado = r.estado;
    salidas.push(r);
  }
  return salidas;
}
const ver = r => r.clases.map(c => [c.alumno && c.alumnoId ? c.alumno : null, c.fecha, c.inicio, c.fin]);

test('piezas: desplazamientos, duraciones sueltas, preguntas y deshacer', () => {
  assert.equal(memoria.desplazamiento('la del martes una hora mas tarde'), 60);
  assert.equal(memoria.desplazamiento('mejor media hora mas temprano'), -30);
  assert.equal(memoria.desplazamiento('una hora antes'), -60);
  assert.equal(memoria.desplazamiento('a las 4 una hora'), null);
  assert.equal(memoria.duracionSuelta('la primera hora y media'), 90);
  assert.equal(memoria.esPregunta('¿Qué tengo preparado?', 'que tengo preparado'), true);
  assert.equal(memoria.esPregunta('Y que dure dos horas', 'y que dure dos horas'), false);
  assert.equal(memoria.esPregunta('¿Puedes agendar a Pablo?', 'puedes agendar a pablo'), false);
  assert.equal(memoria.esDeshacer('deshaz el ultimo cambio'), true);
  assert.equal(memoria.esDeshacer('vuelve a como estaba'), true);
  assert.equal(memoria.esCancelar('no olvidalo'), true);
});

test('«el jueves 17» y «el sábado 19» usan el número cuando coincide con el día', () => {
  const t = s => temporal.extraerTiempos(s, {ahora, zona: ZONA}).filter(x => x.tipo === 'fecha').map(x => x.fecha);
  assert.deepEqual(t('el jueves 17 a las 3'), ['2026-12-17']);
  assert.deepEqual(t('el sábado 19 de 10:00 a 11:00'), ['2026-12-19']);
  // Si el número no cae en ese día, queda la regla de siempre.
  assert.deepEqual(t('el viernes 12'), ['2026-12-11']);
});

test('entiende la respuesta a su propia pregunta', async () => {
  const r = await charla(['Agenda a Pablo Quiroga el lunes de 15:00 a 16:00 y el miércoles de 15:00 a 16:00', 'Quita una', 'La primera']);
  assert.ok(r[1].pendientes.length);
  assert.deepEqual(ver(r[1]), ver(r[0]));
  assert.deepEqual(ver(r[2]), [['Pablo Quiroga', '2026-12-16', '15:00', '16:00']]);
  const c = await charla(['Agenda a Pablo Quiroga el lunes de 15:00 a 16:00 y el miércoles de 15:00 a 16:00', 'Cambia una a las seis de la tarde', 'La del lunes']);
  assert.deepEqual(ver(c[2]), [['Pablo Quiroga', '2026-12-14', '18:00', '19:00'], ['Pablo Quiroga', '2026-12-16', '15:00', '16:00']]);
});

test('referencias por día, orden y alumno, con dos datos juntos', async () => {
  const r = await charla([
    'Agenda a Sonia Arce el lunes de 15:00 a 16:00 y a Elmer Choque el martes de 15:00 a 16:00',
    'La del martes una hora más tarde',
    'La de Sonia mejor el miércoles',
    'La segunda que dure hora y media',
    'Quita la de Elmer',
  ]);
  assert.deepEqual(ver(r[1])[1], ['Elmer Choque', '2026-12-15', '16:00', '17:00']);
  assert.deepEqual(ver(r[2])[0], ['Sonia Arce', '2026-12-16', '15:00', '16:00']);
  assert.deepEqual(ver(r[3])[1], ['Elmer Choque', '2026-12-15', '16:00', '17:30']);
  assert.deepEqual(ver(r[4]), [['Sonia Arce', '2026-12-16', '15:00', '16:00']]);
});

test('deshacer vuelve atrás paso a paso y avisa cuando no hay más', async () => {
  const r = await charla(['Agenda a Elmer Choque el sábado de 15:00 a 16:00', 'Cámbiala a las 17:00', 'Y que dure dos horas', 'Deshaz', 'Deshaz otra vez', 'Deshaz']);
  assert.deepEqual(ver(r[2]), [['Elmer Choque', '2026-12-12', '17:00', '19:00']]);
  assert.deepEqual(ver(r[3]), [['Elmer Choque', '2026-12-12', '17:00', '18:00']]);
  assert.deepEqual(ver(r[4]), [['Elmer Choque', '2026-12-12', '15:00', '16:00']]);
  assert.match(r[5].respuestaOrientativa, /No hay cambios para deshacer/);
  assert.deepEqual(ver(r[5]), [['Elmer Choque', '2026-12-12', '15:00', '16:00']]);
});

test('«y a…» y una orden nueva suman al borrador en vez de reemplazarlo', async () => {
  const r = await charla([
    'Agenda a Pablo Quiroga el lunes de 15:00 a 16:00',
    'Y a Elmer Choque justo después, una hora',
    'Agenda a Sonia Arce el martes de 9:00 a 10:00 de la mañana',
  ]);
  assert.deepEqual(ver(r[1]), [['Pablo Quiroga', '2026-12-14', '15:00', '16:00'], ['Elmer Choque', '2026-12-14', '16:00', '17:00']]);
  assert.equal(r[2].clases.length, 3);
});

test('una pregunta no cambia el borrador; la del borrador se responde', async () => {
  const r = await charla(['Agenda a Pablo Quiroga el lunes de 15:00 a 16:00', '¿A qué hora es la clase de Elmer mañana?', '¿Qué tengo preparado?']);
  assert.equal(r[1].intencion, 'consultar');
  assert.deepEqual(ver(r[1]), ver(r[0]));
  assert.match(r[2].consulta.texto, /Pablo Quiroga, lunes 14, de 15:00 a 16:00/);
});

test('nombres: respuesta con solo el apellido y «esa no, con…»', async () => {
  const r = await charla(['Agenda a Sonia mañana de 15:00 a 16:00', 'Ayala', 'Esa no, con Sonia Arce']);
  assert.deepEqual(ver(r[0]), [[null, '2026-12-11', '15:00', '16:00']]);
  assert.deepEqual(ver(r[1]), [['Sonia Ayala', '2026-12-11', '15:00', '16:00']]);
  assert.deepEqual(ver(r[2]), [['Sonia Arce', '2026-12-11', '15:00', '16:00']]);
});

test('elegir entre dos horas y descartar con «olvídalo»', async () => {
  const r = await charla(['Agenda a Elmer Choque el martes a las 5 o a las 6 de la tarde', 'A las 6, una hora', 'No, olvídalo']);
  assert.ok(r[0].pendientes.length);
  assert.deepEqual(ver(r[1]), [['Elmer Choque', '2026-12-15', '18:00', '19:00']]);
  assert.equal(r[2].intencion, 'cancelar');
  assert.equal(r[2].estado, null);
});
