'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('./temporal.cjs');

const ctx = {ahora: new Date('2027-02-08T14:00:00Z'), zona: T.ZONA};
const extraer = texto => T.extraerTiempos(texto, ctx);
const deTipo = (texto, tipo) => extraer(texto).filter(x => x.tipo === tipo);
const valores = (lista, ...claves) => lista.map(v => claves.map(c => v[c] ?? null));

test('fecha boliviana cerca de medianoche UTC', () => {
  const madrugadaUTC = new Date('2027-02-08T02:00:00Z');
  assert.equal(T.referencia(madrugadaUTC).hoy, '2027-02-07');
  const [fecha] = T.extraerTiempos('mañana', {...ctx, ahora: madrugadaUTC});
  assert.equal(fecha.fecha, '2027-02-08');
});

test('fecha relativa de dos días y marcadores de la mañana sin duplicación', () => {
  const texto = 'pasado mañana a las tres y media de la mañana';
  assert.deepEqual(valores(extraer(texto), 'tipo', 'fecha', 'inicio'), [
    ['fecha', '2027-02-10', null], ['hora', null, '03:30'],
  ]);
});

test('día futuro, día homónimo, semana siguiente y fecha pasada', () => {
  assert.equal(deTipo('el domingo', 'fecha')[0].fecha, '2027-02-14');
  const [hoy] = deTipo('el lunes', 'fecha');
  assert.equal(hoy.pendiente, 'hoy_o_proxima');
  assert.equal(hoy.fecha, '2027-02-08');
  assert.equal(deTipo('el martes de la siguiente semana', 'fecha')[0].fecha, '2027-02-16');
  assert.equal(deTipo('el 07/02/2027', 'fecha')[0].pendiente, 'pasada');
  assert.equal(deTipo('el 30 de febrero', 'fecha')[0].fecha, undefined);
  assert.ok(deTipo('el 30 de febrero', 'fecha')[0].problema);
});

test('fecha numérica española no se confunde con una hora', () => {
  assert.deepEqual(valores(extraer('el 27/02 de 16:00 a 16:45'), 'tipo', 'fecha', 'inicio', 'fin'), [
    ['fecha', '2027-02-27', null, null], ['rango', null, '16:00', '16:45'],
  ]);
});

test('año al inicio o al final y ordinal del primer día no crean relojes', () => {
  const diciembre = {...ctx, ahora: new Date('2026-12-04T12:00:00Z')};
  for (const [fechaDicha, fecha] of [['el 3 de enero del 2027', '2027-01-03'],
    ['para el año 2027 3 de enero', '2027-01-03'], ['el primero de enero del 2027', '2027-01-01']]) {
    assert.deepEqual(valores(T.extraerTiempos(fechaDicha + ' de 3 a 4 de la tarde', diciembre), 'tipo', 'fecha', 'inicio', 'fin'),
      [['fecha', fecha, null, null], ['rango', null, '15:00', '16:00']], fechaDicha);
  }
  assert.equal(T.extraerTiempos('1994 el 8 de marzo', diciembre)[0].pendiente, 'pasada');
});

test('festivos y diferencias relativas se calculan en el año correspondiente', () => {
  const diciembre = {...ctx, ahora: new Date('2026-12-04T12:00:00Z')};
  for (const [frase, esperada] of [['Navidad', '2026-12-25'], ['Nochebuena', '2026-12-24'],
    ['un día después de Navidad', '2026-12-26'], ['un día antes de Año Nuevo', '2026-12-31'],
    ['dos días después de Año Nuevo', '2027-01-03'], ['Año Nuevo del 2028', '2028-01-01']]) {
    assert.equal(T.extraerTiempos(frase, diciembre)[0].fecha, esperada, frase);
  }
});

test('un festivo y un día de semana incompatible generan una fecha pendiente', () => {
  const diciembre = {...ctx, ahora: new Date('2026-12-04T12:00:00Z')};
  const fechas = T.extraerTiempos('el siguiente viernes un día antes de Navidad y también el 28 de diciembre', diciembre);
  assert.equal(fechas.length, 2);
  assert.equal(fechas[0].fecha, undefined);
  assert.deepEqual(fechas[0].fechaOpciones, ['2026-12-11', '2026-12-24']);
  assert.match(fechas[0].problema, /viernes.*jueves/);
  assert.equal(fechas[1].fecha, '2026-12-28');
  assert.equal(T.extraerTiempos('el jueves 24 de diciembre', diciembre)[0].fecha, '2026-12-24');
  assert.equal(T.extraerTiempos('el sábado en Navidad', diciembre).length, 1);
  assert.equal(T.extraerTiempos('el viernes en Nochebuena', diciembre)[0].conflictoFecha, true);
});

test('offsets cubren Unicode descompuesto y no indexan por grafemas', () => {
  const texto = '📚 mie\u0301rcoles a las seis de la tarde';
  const [fecha, hora] = extraer(texto);
  assert.equal(fecha.posicion[0], 3);
  assert.equal(texto.slice(...fecha.posicion), 'mie\u0301rcoles');
  assert.equal(texto.slice(...hora.posicion), 'a las seis de la tarde');
});

test('hora ambigua retiene reloj literal y permite resolver AM/PM', () => {
  const [hora] = deTipo('mañana a las diez y media', 'hora');
  assert.equal(hora.inicio, undefined);
  assert.equal(hora.pendiente, 'ampm');
  assert.deepEqual(hora.relojInicio, {hora: 10, minuto: 30});
  assert.equal(T.resolverReloj(hora.relojInicio, 'en la tarde'), '22:30');
  assert.equal(T.resolverReloj(hora.relojInicio, 'de la mañana'), '10:30');
});

test('ambigüedad con hora 1–11 y formatos inequívocos', () => {
  assert.deepEqual(valores(deTipo('a las 9:15', 'hora'), 'inicio', 'pendiente'), [[null, 'ampm']]);
  for (const [texto, inicio] of [['08:15', '08:15'], ['21:15', '21:15'], ['4pm', '16:00'],
    ['a las 12 a. m.', '00:00'], ['a las 12 p.m.', '12:00']]) {
    assert.deepEqual(valores(deTipo(texto, 'hora'), 'inicio', 'pendiente'), [[inicio, null]], texto);
  }
});

test('doce dicho en un rango puede ser mediodía o medianoche', () => {
  const [rango] = extraer('de ocho a doce');
  assert.deepEqual(rango.relojInicio, {hora: 8, minuto: 0});
  assert.deepEqual(rango.relojFin, {hora: 12, minuto: 0});
  assert.equal(rango.pendiente, 'ampm');
  assert.equal(rango.fin, undefined);
});

test('período final para dos extremos y para horas enumeradas', () => {
  assert.deepEqual(valores(deTipo('el martes de 5 a 7 de la noche', 'rango'), 'inicio', 'fin'), [['17:00', '19:00']]);
  assert.deepEqual(valores(deTipo('el jueves a las tres y a las siete de la tarde', 'hora'), 'inicio', 'fin'), [['15:00', null], ['19:00', null]]);
});

test('hasta aislado y rangos ambiguos conservan el fin', () => {
  assert.deepEqual(valores(deTipo('el viernes hasta las cuatro de la tarde', 'hora'), 'inicio', 'fin'), [[null, '16:00']]);
  const [rango] = deTipo('a las 4 pm hasta las seis', 'rango');
  assert.equal(rango.inicio, '16:00');
  assert.equal(rango.fin, undefined);
  assert.deepEqual(rango.relojFin, {hora: 6, minuto: 0});
  assert.equal(rango.pendiente, 'ampm');
});

test('rango con guion no duplica su último extremo', () => {
  assert.deepEqual(valores(extraer('martes 17:15-19:30'), 'tipo', 'inicio', 'fin'), [
    ['fecha', null, null], ['rango', '17:15', '19:30'],
  ]);
});

test('los minutos con un período explícito pertenecen al mismo reloj', () => {
  for (const [texto, esperado] of [
    ['de 5 pm a 6:30 pm', [['rango', '17:00', '18:30', null]]],
    ['a las 12:00 pm por media hora', [['hora', '12:00', null, null], ['duracion', null, null, 30]]],
    ['de 10:00 am a 11:00 am', [['rango', '10:00', '11:00', null]]],
    ['a las 3:00 pm y a las 5:30 pm', [['hora', '15:00', null, null], ['hora', '17:30', null, null]]],
  ]) {
    assert.deepEqual(valores(extraer(texto), 'tipo', 'inicio', 'fin', 'minutos'), esperado, texto);
  }
});

test('el verbo de finalización une ambos relojes aunque no haya puntuación', () => {
  for (const verbo of ['va a terminar a las', 'va a acabar a las', 'durará hasta las', 'va a durar hasta las', 'finaliza a las']) {
    const texto = 'a las dos de la tarde ' + verbo + ' cuatro de la tarde y ya está';
    assert.deepEqual(valores(extraer(texto), 'tipo', 'inicio', 'fin'), [['rango', '14:00', '16:00']], verbo);
  }
});

test('el fin desnudo puede continuar el período verbal del inicio', () => {
  assert.deepEqual(valores(extraer('a las seis de la mañana va a durar hasta las ocho'), 'tipo', 'inicio', 'fin'),
    [['rango', '06:00', '08:00']]);
  const [rango] = extraer('a las nueve de la mañana hasta las ocho');
  assert.equal(rango.inicio, '09:00');
  assert.equal(rango.fin, undefined);
  assert.equal(rango.pendiente, 'ampm');
});

test('una hora reiterada al comienzo de un rango conserva solamente el rango', () => {
  const horas = extraer('a las 3 de 3 a 5 de la tarde');
  assert.deepEqual(valores(horas, 'tipo', 'inicio', 'fin', 'periodoInicio', 'periodoFin'),
    [['rango', '15:00', '17:00', 'pm', 'pm']]);
});

test('una autocorrección conserva solo el último fin de una clase', () => {
  for (const ajuste of ['ocho de la mañana', 'digo a las ocho de la mañana', 'perdón, a las ocho de la mañana']) {
    const texto = 'a las seis de la mañana va a acabar a las ocho de la noche ' + ajuste + ' y nada más';
    assert.deepEqual(valores(extraer(texto), 'tipo', 'inicio', 'fin'), [['rango', '06:00', '08:00']], ajuste);
  }
  const [rango, ...extras] = extraer('a las siete de la mañana termina a las ocho de la tarde ocho de la noche');
  assert.deepEqual(extras, []);
  assert.equal(rango.inicio, '07:00');
  assert.equal(rango.fin, undefined);
  assert.equal(rango.finPropuesto, '20:00');
  assert.equal(rango.confirmaDuracion, true);
  assert.match(rango.problema, /más de cuatro horas/);
});

test('un rango explícito superior a cuatro horas requiere confirmación', () => {
  const [rango] = extraer('de ocho de la mañana hasta las diez de la noche');
  assert.equal(rango.inicio, '08:00');
  assert.equal(rango.fin, undefined);
  assert.equal(rango.finPropuesto, '22:00');
  assert.equal(rango.pendiente, 'ampm');
  assert.match(rango.problema, /diez|10/);
  assert.match(rango.problema, /mañana.*noche/);
  assert.deepEqual(valores(extraer('de 08:00 a 12:00'), 'tipo', 'inicio', 'fin'), [['rango', '08:00', '12:00']]);
});

test('rango de días consecutivos es inclusivo y conserva el horario común', () => {
  const texto = 'de martes a viernes de cinco a seis de la tarde';
  assert.deepEqual(valores(extraer(texto), 'tipo', 'fecha', 'inicio', 'fin'), [
    ['fecha', '2027-02-09', null, null], ['fecha', '2027-02-10', null, null],
    ['fecha', '2027-02-11', null, null], ['fecha', '2027-02-12', null, null], ['rango', null, '17:00', '18:00'],
  ]);
  assert.deepEqual(deTipo('el viernes de la semana que viene', 'fecha').map(t => t.fecha), ['2027-02-19']);
});

test('una semana sin día en la segunda cláusula queda pendiente', () => {
  const [fecha, alcance] = deTipo('mañana por una hora y para la otra persona la siguiente semana por dos horas', 'fecha');
  assert.equal(fecha.fecha, '2027-02-09');
  assert.equal(alcance.fecha, undefined);
  assert.equal(alcance.semana, '2027-02-15');
  assert.match(alcance.problema, /Qué día/);
});

test('un alumno nuevo tras una duración no se confunde con otra hora', () => {
  const texto = 'mañana a las tres de la tarde por una hora de un alumno nuevo';
  assert.deepEqual(extraer(texto).map(t => t.tipo), ['fecha', 'hora', 'duracion']);
});

test('duración en colocaciones naturales conserva orden y minutos', () => {
  assert.deepEqual(valores(deTipo('durará una hora y media, luego otra por 90 minutos, y la última media hora', 'duracion'), 'minutos'), [[90], [90], [30]]);
  assert.deepEqual(valores(deTipo('por una hora y quince minutos', 'duracion'), 'minutos'), [[75]]);
  assert.deepEqual(valores(deTipo('por treinta y cinco minutos', 'duracion'), 'minutos'), [[35]]);
});

test('una hora fuera de rango o con período contradictorio pide corrección', () => {
  for (const texto of ['a las 25:15', 'a las 21:60', 'a las 21:15 am']) {
    const [hora] = extraer(texto);
    assert.equal(hora.inicio, undefined);
    assert.ok(hora.problema, texto);
  }
});

test('días y semanas relativos se calculan a partir de la fecha local', () => {
  assert.deepEqual(valores(extraer('dentro de tres días de 15:00 a 16:00'), 'tipo', 'fecha'), [
    ['fecha', '2027-02-11'], ['rango', null],
  ]);
  assert.equal(deTipo('en dos semanas', 'fecha')[0].fecha, '2027-02-22');
  assert.equal(deTipo('hace dos días', 'fecha')[0].pendiente, 'pasada');
});
