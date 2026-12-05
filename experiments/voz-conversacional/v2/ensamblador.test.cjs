'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {ensamblar} = require('./ensamblador.cjs');
const {normalizarDictado} = require('./normalizar.cjs');
const temporal = require('./temporal.cjs');
const {crearLenguaje, ZONA} = require('./lenguaje.cjs');

// Viernes 4 de diciembre de 2026, 8:00 en La Paz.
const ahora = new Date('2026-12-04T12:00:00.000Z');
const catalogo = [
  {id: 'a1', nombre: 'Ana Brezal'}, {id: 't1', nombre: 'Teo Albor'}, {id: 's1', nombre: 'Sara Retal'},
  {id: 'c1', nombre: 'Celia Galván'}, {id: 'c2', nombre: 'Celia Ruiz'}, {id: 'n1', nombre: 'Noé Astera'},
];
const armar = texto => ensamblar(normalizarDictado(texto, ahora), {catalogo, ahora, referencia: temporal.referencia(ahora)});
const filas = r => r.clases.map(c => [c.alumnoId, c.fecha, c.inicio, c.fin]);
const duda = (texto, motivo) => {
  const r = armar(texto);
  assert.equal(r.ok, false, texto + ' → ' + JSON.stringify(r.clases));
  if (motivo) assert.match(r.motivo, motivo);
};

test('R1: tramos cortados por conectores; el día se hereda', () => {
  const r = armar('programa una clase para el día martes para Teo va a durar desde las 2 de la tarde hasta las 3 de la tarde ' +
    'luego tenemos una clase con Ana desde las 3 de la tarde hasta las 5 de la tarde y por último una clase con Sara desde las 5 de la tarde hasta las 7 de la noche');
  assert.deepEqual(filas(r), [['t1', '2026-12-08', '14:00', '15:00'], ['a1', '2026-12-08', '15:00', '17:00'],
    ['s1', '2026-12-08', '17:00', '19:00']]);
});

test('R1 y R3: cada día con su hora y su alumno, sin conectores', () => {
  const r = armar('programamos una clase para el día lunes de 3 a 4 de la tarde para Teo el día martes de 3 a 5 de la tarde para Ana');
  assert.deepEqual(filas(r), [['t1', '2026-12-07', '15:00', '16:00'], ['a1', '2026-12-08', '15:00', '17:00']]);
});

test('R2: una lista de días con una sola hora', () => {
  const r = armar('programa una clase para Teo Albor el día lunes martes y miércoles de 3 a 4 de la tarde');
  assert.deepEqual(filas(r), ['2026-12-07', '2026-12-08', '2026-12-09'].map(f => ['t1', f, '15:00', '16:00']));
});

test('R3 + R5: horario distinto por día durante un mes', () => {
  const r = armar('programamos clases para Sara Retal los martes de 3 a 4 de la tarde y los jueves de 4 a 5 de la tarde todo el mes de diciembre');
  assert.equal(r.clases.length, 8);
  assert.deepEqual(filas(r).slice(0, 2), [['s1', '2026-12-08', '15:00', '16:00'], ['s1', '2026-12-10', '16:00', '17:00']]);
});

test('R4: «el mismo lunes» para otro alumno y «también» heredan el período', () => {
  assert.deepEqual(filas(armar('programa una clase el lunes de 4 a 5 de la tarde para Ana Brezal y el mismo lunes de 5 a 6 para Teo Albor')),
    [['a1', '2026-12-07', '16:00', '17:00'], ['t1', '2026-12-07', '17:00', '18:00']]);
  assert.deepEqual(filas(armar('programa una clase para Ana Brezal el día lunes de 4:30 a 6:30 de la tarde y el día martes de 4:30 a 6:30 también')),
    [['a1', '2026-12-07', '16:30', '18:30'], ['a1', '2026-12-08', '16:30', '18:30']]);
});

test('R5: un rango que empezó en el pasado arranca hoy y avisa; N semanas', () => {
  const r = armar('programemos clases para Sara Retal los lunes de 4 a 5 de la tarde desde el 2 de diciembre hasta el 28 de diciembre');
  assert.deepEqual(r.clases.map(c => c.fecha), ['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']);
  assert.match(r.avisos[0], /empieza hoy/);
  const s = armar('programa una clase para Teo Albor el siguiente martes de 6 a 7 de la tarde y así por dos semanas seguidas');
  assert.deepEqual(s.clases.map(c => c.fecha), ['2026-12-08', '2026-12-15']);
});

test('R5: varios meses se cubren todos', () => {
  const r = armar('programa una clase para Teo Albor los días martes del mes de diciembre y enero de 3 a 4 de la tarde');
  assert.equal(r.clases.length, 8);
  assert.equal(r.clases.at(-1).fecha, '2027-01-26');
});

test('R6: año dicho completa la fecha; un año pasado se pregunta', () => {
  assert.deepEqual(filas(armar('programemos clases para el 3 de enero del 2027 de 3 a 4 de la tarde para Sara Retal')),
    [['s1', '2027-01-03', '15:00', '16:00']]);
  duda('programa una clase para 1994 el 8 de marzo para Teo de 3 a 4 de la tarde');
});

test('R7: festivo con día que no coincide se pregunta', () => {
  assert.deepEqual(filas(armar('dame una clase para Navidad para Sara Retal a las 3 de la tarde durará una hora la clase')),
    [['s1', '2026-12-25', '15:00', '16:00']]);
  duda('programa para Sara Retal el sábado en Navidad de 2 a 3 de la tarde', /no coincide/);
});

test('R8: período al final del rango vale para los dos; sin período o más de 4 horas se pregunta', () => {
  duda('programa una clase para Ana Brezal el martes a las 4 de la tarde hasta las 6', /fin no dice/);
  assert.deepEqual(filas(armar('programa una clase para Ana Brezal el martes de 3 a 4 de la tarde')), [['a1', '2026-12-08', '15:00', '16:00']]);
  duda('programa una clase para Ana Brezal el martes de 3 a 4', /mañana o la tarde/);
  duda('programa una clase para Ana Brezal el lunes a las 8 de la mañana hasta las 10 de la noche', /cuatro horas/);
});

test('R9 a R12: cantidad, reparto, dos rangos y alumno nuevo quedan para preguntar', () => {
  duda('programa tres clases para Ana el lunes y el martes de 3 a 4 de la tarde', /cantidad/);
  duda('programa tres clases una para Ana otra para Teo otra para Sara el día lunes a las 3 de la tarde', /varios alumnos/);
  duda('programa una clase para el día lunes miércoles y viernes para Ana para Teo y para Sara de 4 a 5 de la tarde');
  duda('programa una clase para Teo los martes y jueves de 1 a 2 y de 3 a 4 de la tarde este mes', /dos horarios/);
  duda('programemos una clase para una alumna nueva el día lunes de 5 a 7 de la tarde', /alumno nuevo/);
});

test('R9: la cantidad cuadra, o da las semanas de los días que se repiten', () => {
  const clases = r => r.clases.map(c => [c.alumnoId, c.fecha, c.inicio, c.fin].join(' '));
  assert.deepEqual(clases(armar('programa tres clases una para Teo Albor de 3 a 4 de la tarde el lunes la segunda para Sara de 4 a 5 de la tarde el martes y para Noé Asterra de 3 a 4 de la tarde el día miércoles')),
    ['t1 2026-12-07 15:00 16:00', 's1 2026-12-08 16:00 17:00', 'n1 2026-12-09 15:00 16:00']);
  const r = armar('programa tres clases para Teo los martes de 3 a 4 de la tarde y luego programa dos clases para Sara los jueves de 3 a 5 de la tarde');
  assert.deepEqual(clases(r), ['t1 2026-12-08 15:00 16:00', 's1 2026-12-10 15:00 17:00', 't1 2026-12-15 15:00 16:00',
    's1 2026-12-17 15:00 17:00', 't1 2026-12-22 15:00 16:00']);
  duda('programa cinco clases para Teo los martes y jueves de 3 a 4 de la tarde', /reparte/);
});

test('cinco alumnos en un dictado, cada uno con su día y su hora', () => {
  const r = armar('programa clases para Ana el lunes de 3 a 4 de la tarde para Teo el martes de 4 a 5 de la tarde para Sara el miércoles de 5 a 6 de la tarde para Noé el jueves de 3 a 4 de la tarde y para Celia Ruiz el sábado de 9 a 10 de la mañana');
  assert.deepEqual(r.clases.map(c => c.alumnoId + ' ' + c.fecha), ['c2 2026-12-05', 'a1 2026-12-07', 't1 2026-12-08', 's1 2026-12-09', 'n1 2026-12-10']);
});

test('un nombre que no está en la lista nunca toma el alumno de al lado', () => {
  duda('programa clases para Sara el miércoles de 5 a 6 de la tarde para Bruno el jueves de 3 a 4 de la tarde y para Celia Ruiz el sábado de 9 a 10 de la mañana', /nombre sin reconocer/);
});

test('un apellido que no es el suyo no se pasa por alto', () => {
  duda('programa una clase para Teo a liendre el jueves de 4 a 5 de la tarde');
  duda('programa una clase para Teo zorrilla el jueves de 4 a 5 de la tarde');
});

test('dos alcances se cruzan; «este martes y el siguiente martes» son dos semanas', () => {
  const r = armar('programa una clase para todos los martes del mes de diciembre desde el 5 de diciembre hasta el 30 de diciembre para Sara desde las 3 hasta las 4 de la tarde');
  assert.deepEqual(r.clases.map(c => c.fecha), ['2026-12-08', '2026-12-15', '2026-12-22', '2026-12-29']);
  const s = armar('programa dos clases para Teo Albor este martes de 3 a 4 de la tarde y el siguiente martes de 4 a 5 de la tarde');
  assert.deepEqual(s.clases.map(c => c.fecha + ' ' + c.inicio), ['2026-12-08 15:00', '2026-12-15 16:00']);
});

test('alumno: nombre solo si es único, apellido mal oído por parecido', () => {
  assert.equal(armar('programa una clase para Ana el martes de 3 a 4 de la tarde').clases[0].alumnoId, 'a1');
  assert.equal(armar('programa una clase para Celia galvania el martes de 3 a 4 de la tarde').clases[0].alumnoId, 'c1');
  duda('programa una clase para Celia el martes de 3 a 4 de la tarde', /ambiguo/);
});

test('hoy coincide con el día dicho: se pregunta, salvo que esa hora ya haya pasado', () => {
  const r = armar('programa una clase para Ana Brezal el viernes de 3 a 4 de la tarde');
  assert.equal(r.parcial, true);
  assert.deepEqual([r.clases[0].fecha, r.clases[0].fechaOpcion], [null, '2026-12-04']);
  const tarde = new Date('2026-12-05T00:00:00.000Z'); // viernes 20:00 en La Paz
  const s = ensamblar(normalizarDictado('programa una clase para Ana Brezal el viernes de 3 a 4 de la tarde', tarde),
    {catalogo, ahora: tarde, referencia: temporal.referencia(tarde)});
  assert.equal(s.clases[0].fecha, '2026-12-11');
});

test('conectado a lenguaje: completa lo que las reglas viejas dejaban a medias', async () => {
  const lenguaje = crearLenguaje({catalogo});
  const r = await lenguaje.interpretar({
    texto: 'programa una clase para el día martes para Teo de 2 a 3 de la tarde luego tenemos una clase con Ana de 3 a 5 de la tarde',
    ahora, zonaHoraria: ZONA,
  });
  assert.equal(r.listoParaValidar, true);
  assert.deepEqual(r.clases.map(c => [c.alumnoId, c.fecha, c.inicio, c.fin]),
    [['t1', '2026-12-08', '14:00', '15:00'], ['a1', '2026-12-08', '15:00', '17:00']]);
});

test('conectado a lenguaje: sin hora de fin, pregunta solo el fin con las fechas bien', async () => {
  const lenguaje = crearLenguaje({catalogo});
  const r = await lenguaje.interpretar({
    texto: 'programa una clase para Sara Retal el siguiente martes y el siguiente viernes el martes a las 6 de la tarde y el viernes a las 2 de la tarde y así por dos semanas seguidas',
    ahora, zonaHoraria: ZONA,
  });
  assert.equal(r.listoParaValidar, false);
  assert.deepEqual(r.clases.map(c => c.fecha), ['2026-12-08', '2026-12-11', '2026-12-15', '2026-12-18']);
  assert.ok(r.pendientes.every(p => p.campo === 'fin'));
});
