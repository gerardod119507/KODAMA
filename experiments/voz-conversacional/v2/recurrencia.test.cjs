'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {extraerTiempos, completarRegla, ZONA} = require('./temporal.cjs');
const {expandirRecurrencia} = require('./recurrencia.cjs');

const ctx = {ahora: new Date('2027-02-08T14:00:00Z'), zona: ZONA};
const extraer = texto => extraerTiempos(texto, ctx).find(x => x.tipo === 'recurrencia');
const fechas = (regla, opciones = {}) => expandirRecurrencia(regla, {...ctx, ...opciones}).map(f => f.fecha);

test('dos días durante cuatro semanas expanden a ocho ocurrencias ordenadas', () => {
  const recurrencia = extraer('todos los lunes y miércoles durante cuatro semanas de 16:00 a 17:00');
  const esperado = ['2027-02-08', '2027-02-10', '2027-02-15', '2027-02-17', '2027-02-22', '2027-02-24', '2027-03-01', '2027-03-03'];
  assert.deepEqual(fechas(recurrencia.regla), esperado);
});

test('hasta fecha inclusiva conserva solo los días pedidos', () => {
  const recurrencia = extraer('cada martes hasta el 23 de febrero');
  assert.deepEqual(fechas(recurrencia.regla), ['2027-02-09', '2027-02-16', '2027-02-23']);
});

test('repetición coloquial llega hasta el inicio del mes indicado', () => {
  const {regla} = extraer('los días sábados de 15:00 a 16:00 esta semana la siguiente hasta que comience marzo');
  assert.deepEqual(fechas(regla), ['2027-02-13', '2027-02-20', '2027-02-27']);
});

test('repetición por el resto del mes conserva todos los días dichos', () => {
  const texto = 'los martes jueves y domingos por lo que resta de febrero';
  const {regla} = extraer(texto);
  assert.deepEqual(fechas(regla), [
    '2027-02-09', '2027-02-11', '2027-02-14', '2027-02-16', '2027-02-18', '2027-02-21',
    '2027-02-23', '2027-02-25', '2027-02-28',
  ]);
});

test('el mes dicho junto al día acota la recurrencia al calendario', () => {
  const ahora = new Date('2027-02-12T12:00:00Z');
  const {regla} = extraerTiempos('los sábados de febrero desde las dos hasta las cuatro de la tarde',
    {...ctx, ahora}).find(t => t.tipo === 'recurrencia');
  assert.deepEqual(fechas(regla, {ahora}), ['2027-02-13', '2027-02-20', '2027-02-27']);
});

test('dos días de la semana siguiente se repiten durante dos semanas completas', () => {
  const {regla} = extraer('el siguiente martes y el siguiente viernes a las cuatro de la tarde y así por dos semanas seguidas');
  assert.deepEqual(fechas(regla), ['2027-02-16', '2027-02-19', '2027-02-23', '2027-02-26']);
});

test('repetición explícita sin fecha final o sin día es pendiente', () => {
  assert.equal(extraer('los sábados de 14:00 a 15:00').pendiente, 'fin_recurrencia');
  assert.equal(extraer('a las 15:00 por una hora y así por dos semanas').pendiente, 'fin_recurrencia');
  assert.deepEqual(fechas(extraer('pasado mañana a las 15:00 y así por dos semanas').regla),
    ['2027-02-10', '2027-02-17']);
});

test('dos series encadenadas conservan cláusulas temporales propias', () => {
  const texto = 'cada martes a las seis de la tarde por dos semanas y por último cada viernes de cinco a seis de la tarde por dos semanas';
  const series = extraerTiempos(texto, ctx).filter(t => t.tipo === 'recurrencia');
  assert.equal(series.length, 2);
  assert.deepEqual(series.map(s => fechas(s.regla)), [['2027-02-09', '2027-02-16'], ['2027-02-12', '2027-02-19']]);
  assert.match(texto.slice(...series[0].clausula), /^cada martes/);
  assert.match(texto.slice(...series[1].clausula), /^por último cada viernes/);
});

test('puede completar la recurrencia después de pedir el fin', () => {
  const recurrencia = extraer('cada jueves');
  assert.equal(recurrencia.pendiente, 'fin_recurrencia');
  assert.throws(() => fechas(recurrencia.regla), /fin_recurrencia/);
  const corregida = completarRegla(recurrencia.regla, 'durante dos semanas', ctx);
  assert.deepEqual(fechas(corregida), ['2027-02-11', '2027-02-18']);
  const hasta = completarRegla(recurrencia.regla, 'hasta el 25 de febrero', ctx);
  assert.deepEqual(fechas(hasta), ['2027-02-11', '2027-02-18', '2027-02-25']);
});

test('si el horario de hoy ya pasó desplaza el inicio de la serie', () => {
  const {regla} = extraer('cada lunes durante dos semanas');
  assert.deepEqual(fechas(regla, {inicio: '09:00'}), ['2027-02-15', '2027-02-22']);
  assert.deepEqual(fechas(regla, {inicio: '11:00'}), ['2027-02-08', '2027-02-15']);
});

test('límites de semanas y clases rechazan antes de validar agenda', () => {
  assert.throws(() => fechas(extraer('cada lunes durante 53 semanas').regla), /limite_semanas/);
  assert.throws(() => fechas(extraer('cada lunes, martes y miércoles durante 52 semanas').regla), /limite_clases/);
  assert.equal(fechas(extraer('cada lunes y martes durante 50 semanas').regla).length, 100);
  assert.equal(fechas(extraer('cada lunes durante 52 semanas').regla).length, 52);
});

test('límite vencido o regla ajena falla sin expandir', () => {
  const recurrencia = extraer('cada martes hasta el 2 de febrero');
  assert.ok(recurrencia.problema);
  assert.throws(() => fechas(recurrencia.regla), /recurrencia_invalida/);
  assert.throws(() => fechas('{"desde":"2027-03-14","dias":[77],"semanas":2}'), /recurrencia_invalida/);
});
