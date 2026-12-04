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
  assert.deepEqual(fechas(recurrencia.regla, {rrule: false}), esperado);
});

test('hasta fecha inclusiva conserva solo los días pedidos', () => {
  const recurrencia = extraer('cada martes hasta el 23 de febrero');
  assert.deepEqual(fechas(recurrencia.regla), ['2027-02-09', '2027-02-16', '2027-02-23']);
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
