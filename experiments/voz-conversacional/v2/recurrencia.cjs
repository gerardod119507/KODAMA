'use strict';

const DIA_MS = 86400000;
const SEMANAS_MAX = 52;
const CLASES_MAX = 100;

const aFecha = ms => new Date(ms).toISOString().slice(0, 10);
const msFecha = iso => /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? Date.parse(iso + 'T00:00:00Z') : NaN;
const fechaValida = iso => Number.isFinite(msFecha(iso)) && aFecha(msFecha(iso)) === iso;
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
  const {desde, dias, semanas, hasta, periodos} = datos || {};
  if (!fechaValida(desde) ||
      !Array.isArray(dias) || !dias.length || dias.some(d => !Number.isInteger(d) || d < 0 || d > 6) ||
      semanas != null && (!Number.isInteger(semanas) || semanas < 1) ||
      hasta != null && !fechaValida(hasta) ||
      semanas != null && hasta != null ||
      periodos != null && (semanas != null || hasta != null || !Array.isArray(periodos) ||
        !periodos.length || periodos.length > 12 || periodos.some(p =>
          !fechaValida(p?.desde) || !fechaValida(p?.hasta) || p.hasta < p.desde))) throw Error('recurrencia_invalida');
  return {desde, dias: [...new Set(dias)], semanas, hasta, ...(periodos ? {periodos} : {})};
}

function expandirLocal(desde, hasta, dias) {
  const fechas = [];
  for (let actual = desde; actual <= hasta; actual += DIA_MS) {
    if (dias.includes(new Date(actual).getUTCDay())) fechas.push(actual);
    if (fechas.length > CLASES_MAX) break;
  }
  return fechas;
}

function expandirRecurrencia(regla, ctx) {
  const datos = leerRegla(regla);
  if (!datos.semanas && !datos.hasta && !datos.periodos) throw Error('fin_recurrencia');
  const local = Object.fromEntries(reloj.formatToParts(ctx.ahora).map(p => [p.type, p.value]));
  const hoy = [local.year, local.month, local.day].join('-');
  const hora = local.hour + ':' + local.minute;
  const desde = msFecha(datos.desde) + (datos.desde === hoy && ctx.inicio && ctx.inicio <= hora ? DIA_MS : 0);
  const periodos = datos.periodos
    ? datos.periodos.map(p => [Math.max(desde, msFecha(p.desde)), msFecha(p.hasta)])
    : [[desde, datos.hasta ? msFecha(datos.hasta) : desde + (datos.semanas * 7 - 1) * DIA_MS]];
  const ultimaFecha = Math.max(...periodos.map(p => p[1]));
  if (ultimaFecha < desde) throw Error('recurrencia_invalida');
  if (ultimaFecha - desde >= SEMANAS_MAX * 7 * DIA_MS) throw Error('limite_semanas');
  const fechas = [...new Set(periodos.flatMap(([desde, hasta]) => expandirLocal(desde, hasta, datos.dias)))]
    .sort((a, b) => a - b);
  if (fechas.length > CLASES_MAX) throw Error('limite_clases');
  if (!fechas.length) throw Error('recurrencia_invalida');
  return fechas.map(fecha => ({fecha: aFecha(fecha)}));
}

module.exports = {expandirRecurrencia, leerRegla};
