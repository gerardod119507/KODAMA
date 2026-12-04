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

test('Chrono aporta fechas relativas opcionales respetando la extracción local', () => {
  let instalado = true;
  try { require.resolve('chrono-node/es'); } catch (_) { instalado = false; }
  const texto = 'dentro de tres días de 15:00 a 16:00';
  const tipos = T.extraerTiempos(texto, {...ctx, chrono: false}).map(x => x.tipo);
  assert.deepEqual(tipos, ['rango']);
  if (instalado) assert.equal(extraer(texto)[0].fecha, '2027-02-11');
});

test('el adaptador de medición opcional no sustituye evidencia local', () => {
  const texto = 'mañana a las tres por una hora y media';
  const tiempos = T.extraerTiempos(texto, {
    ...ctx,
    reconocedor: s => [{tipo: 'duracion', posicion: [s.indexOf('una hora'), s.indexOf('una hora') + 8], minutos: 60}],
  });
  assert.deepEqual(valores(tiempos, 'tipo', 'minutos'), [['fecha', null], ['hora', null], ['duracion', 90]]);
});
