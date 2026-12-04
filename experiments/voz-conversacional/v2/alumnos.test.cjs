'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {buscarAlumnos} = require('./alumnos.cjs');

const catalogo = [
  {id:'t1',nombre:'Nerea Montiel'},
  {id:'t2',nombre:'Nerea Montejo'},
  {id:'t3',nombre:'Gael Prado'},
  {id:'t4',nombre:'Julia del Río'},
  {id:'t5',nombre:'Marcel David Peña'},
  {id:'t6',nombre:'Joel Ávila'},
];

test('distingue identidades exactas, posiciones originales y colectivos', () => {
  const texto = '✨ Para JULIA del Río, Gael Prado y Joel Ávila. Para los dos, ambos y todos.';
  const menciones = buscarAlumnos(texto,catalogo);
  assert.deepEqual(menciones.map(m => texto.slice(...m.posicion)), ['JULIA del Río','Gael Prado','Joel Ávila','los dos','ambos','todos']);
  assert.deepEqual(menciones.slice(0,3).map(m => m.candidatos[0].id), ['t4','t3','t6']);
  assert.ok(menciones.slice(0,3).every(m => m.exacto));
  assert.ok(menciones.slice(3).every(m => m.colectivo && !m.exacto && !m.candidatos.length));
});

test('una coincidencia parcial o fonética ofrece candidatos ordenados sin elegir', () => {
  const [parcial] = buscarAlumnos('Clase para Nerea el sábado',catalogo);
  const [fonetica] = buscarAlumnos('Clase con Joel Abila mañana',catalogo);
  assert.equal(parcial.exacto,false);
  assert.deepEqual(new Set(parcial.candidatos.map(a => a.id)),new Set(['t1','t2']));
  assert.equal(fonetica.exacto,false);
  assert.equal(fonetica.candidatos[0].id,'t6');
  assert.ok(fonetica.candidatos.every((a,i) => i === 0 || a.puntaje <= fonetica.candidatos[i-1].puntaje));
});

test('propone hasta tres candidatos para un nombre sin coincidencias claras', () => {
  const [mencion] = buscarAlumnos('Clase con Ema Vivero el jueves',catalogo);
  assert.equal(mencion.texto,'Ema Vivero');
  assert.equal(mencion.exacto,false);
  assert.equal(mencion.candidatos.length,3);
  assert.ok(mencion.candidatos.every((a,i) => i === 0 || a.puntaje <= mencion.candidatos[i-1].puntaje));
});

test('lee nombres consecutivos y conserva las partículas del nombre compuesto', () => {
  const [julia,marcel] = buscarAlumnos('Clases para Julia del Río Marcel David Peña de la siguiente semana',catalogo);
  assert.deepEqual([julia.texto,marcel.texto],['Julia del Río','Marcel David Peña']);
  assert.ok(julia.exacto && marcel.exacto);
});

test('no convierte un apellido adicional ni homónimos del catálogo en coincidencias exactas', () => {
  const [mencion] = buscarAlumnos('Clase con Gael Prado Solís mañana',catalogo);
  const [duplicado] = buscarAlumnos('Clase con Gael Prado mañana', [...catalogo,{id:'otro', nombre:'Gael Prado'}]);
  assert.equal(mencion.texto,'Gael Prado Solís');
  assert.equal(mencion.exacto,false);
  assert.equal(mencion.candidatos[0].id,'t3');
  assert.equal(duplicado.exacto,false);
  assert.deepEqual(duplicado.candidatos.map(x => x.id),['t3','otro']);
});

test('reconoce una mención al inicio y mantiene la diferencia entre n y ñ', () => {
  const [mencion] = buscarAlumnos('Marcel David Pena tiene clase el viernes',catalogo);
  assert.equal(mencion.exacto,false);
  assert.equal(mencion.candidatos[0].id,'t5');
  assert.deepEqual(buscarAlumnos('Necesito una clase mañana a las tres',catalogo),[]);
});

test('reserva ambos para personas y conserva el rol explícito de alumno nuevo', () => {
  const texto = 'para ambos a las dos para una estudiante nueva';
  const [ambos, nueva] = buscarAlumnos(texto,catalogo);
  assert.equal(ambos.colectivo,true);
  assert.equal(nueva.alumnoNuevo,'estudiante');
  assert.equal(nueva.genero,'a');
  assert.equal(nueva.texto,'estudiante nueva');
  assert.deepEqual(nueva.candidatos,[]);
});

test('una mención parcial al principio conserva las opciones al aparecer un día', () => {
  const [mencion] = buscarAlumnos('Nerea el día jueves a las ocho de la mañana',catalogo);
  assert.equal(mencion.texto,'Nerea');
  assert.equal(mencion.exacto,false);
  assert.deepEqual(new Set(mencion.candidatos.map(a => a.id)),new Set(['t1','t2']));
});

test('una muletilla por el nombre de un alumno nuevo queda dentro de la misma mención', () => {
  const texto = 'para un estudiante nuevo que todavía no me dijo su nombre el jueves por la tarde';
  const menciones = buscarAlumnos(texto,catalogo);
  assert.equal(menciones.length,1);
  assert.equal(menciones[0].alumnoNuevo,'estudiante');
});

test('reconoce nombres parciales junto al final de horarios, incluso sin preposición', () => {
  const texto = 'lunes de 3 a 4 de la tarde Nerea miércoles de 5 a 8 Gael';
  const tiempos = ['de 3 a 4 de la tarde','de 5 a 8'].map(rango => {
    const i = texto.indexOf(rango);
    return {tipo:'rango',posicion:[i,i+rango.length]};
  });
  const menciones = buscarAlumnos(texto,catalogo,tiempos);
  assert.deepEqual(menciones.map(m => m.texto),['Nerea','Gael']);
  assert.ok(menciones.every(m => m.candidatos.length && !m.exacto));
});

test('un verbo de agenda conjugado antes de clases no parece un alumno adicional', () => {
  const menciones = buscarAlumnos('programemos clases para el día jueves de tres a cuatro para Nerea Montiel',catalogo);
  assert.deepEqual(menciones.map(m => m.texto),['Nerea Montiel']);
});
