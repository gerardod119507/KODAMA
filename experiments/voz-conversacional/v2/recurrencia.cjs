'use strict';

const DIA_MS = 86400000;
const SEMANAS_MAX = 52;
const CLASES_MAX = 100;

function cargarRRule(cargar) {
  try {
    return cargar();
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND' || !error.message.startsWith("Cannot find module 'rrule'")) throw error;
    return null;
  }
}

const RRule = typeof KODAMA_CON_RRULE !== 'undefined' && !KODAMA_CON_RRULE
  ? null : cargarRRule(() => require('rrule').RRule);
const aFecha = ms => new Date(ms).toISOString().slice(0, 10);
const msFecha = iso => /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? Date.parse(iso + 'T00:00:00Z') : NaN;
const reloj = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/La_Paz', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function leerRegla(regla) {
  let datos;
  try {
    datos = JSON.parse(regla);
  } catch (_) {
    throw Error('recurrencia_invalida');
  }
  const {desde, dias, semanas, hasta} = datos || {};
  if (!Number.isFinite(msFecha(desde)) || aFecha(msFecha(desde)) !== desde ||
      !Array.isArray(dias) || !dias.length || dias.some(d => !Number.isInteger(d) || d < 0 || d > 6) ||
      semanas != null && (!Number.isInteger(semanas) || semanas < 1) ||
      hasta != null && (!Number.isFinite(msFecha(hasta)) || aFecha(msFecha(hasta)) !== hasta) ||
      semanas != null && hasta != null) throw Error('recurrencia_invalida');
  return {desde, dias: [...new Set(dias)], semanas, hasta};
}

function expandirLocal(desde, hasta, dias) {
  const fechas = [];
  for (let actual = desde; actual <= hasta; actual += DIA_MS) {
    if (dias.includes(new Date(actual).getUTCDay())) fechas.push(actual);
    if (fechas.length > CLASES_MAX) break;
  }
  return fechas;
}

function expandirConRRule(desde, hasta, dias) {
  const semana = [RRule.SU, RRule.MO, RRule.TU, RRule.WE, RRule.TH, RRule.FR, RRule.SA];
  const regla = new RRule({
    freq: RRule.WEEKLY,
    dtstart: new Date(desde),
    until: new Date(hasta),
    byweekday: dias.map(d => semana[d]),
    wkst: RRule.MO,
  });
  return regla.all((_, i) => i <= CLASES_MAX).map(Number);
}

function expandirRecurrencia(regla, ctx) {
  const datos = leerRegla(regla);
  if (!datos.semanas && !datos.hasta) throw Error('fin_recurrencia');
  const local = Object.fromEntries(reloj.formatToParts(ctx.ahora).map(p => [p.type, p.value]));
  const hoy = [local.year, local.month, local.day].join('-');
  const hora = local.hour + ':' + local.minute;
  const desde = msFecha(datos.desde) + (datos.desde === hoy && ctx.inicio && ctx.inicio <= hora ? DIA_MS : 0);
  const hasta = datos.hasta ? msFecha(datos.hasta) : desde + (datos.semanas * 7 - 1) * DIA_MS;
  if (hasta < desde) throw Error('recurrencia_invalida');
  if (hasta - desde >= SEMANAS_MAX * 7 * DIA_MS) throw Error('limite_semanas');
  const motor = RRule && ctx.rrule !== false ? expandirConRRule : expandirLocal;
  const fechas = motor(desde, hasta, datos.dias);
  if (fechas.length > CLASES_MAX) throw Error('limite_clases');
  if (!fechas.length) throw Error('recurrencia_invalida');
  return fechas.map(fecha => ({fecha: aFecha(fecha)}));
}

module.exports = {expandirRecurrencia, leerRegla};
