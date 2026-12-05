'use strict';

// Etapa 3 de la ronda 3: arma las clases a partir de las etiquetas.
// Son reglas generales (no reglas por frase). Ante cualquier duda, el
// ensamblador NO propone nada y devuelve el motivo: lenguaje.cjs sigue con
// las reglas viejas (respaldo), que hacen la pregunta. Así nunca inventa.
//
// Reglas (numeradas como en el prompt de la ronda 3):
//  R1 tramos: cada alumno toma el día y la hora de su tramo; los tramos se
//     cortan en los CONECTOR o cuando un tramo ya tiene día y hora.
//  R2 una lista de días con una sola hora: la hora vale para todos.
//  R3 cada día con su hora: cada día abre su tramo.
//  R4 MISMO hereda fecha, hora o período del tramo anterior.
//  R5 repetición + mes, rango, «este mes» o N semanas: todas las fechas desde hoy.
//  R6 año dicho: la fecha queda completa; un año pasado se pregunta.
//  R7 festivos y días que no coinciden con la fecha.
//  R8 período al final de un rango vale para los dos extremos; sin período se
//     pregunta; más de 4 horas se confirma.
//  R9 una cantidad dicha tiene que cuadrar con las clases armadas; con días
//     que se repiten sin período, la cantidad da el número de semanas.
//  R10 varios alumnos con varios días en un tramo: se pregunta el reparto.
//  R11 dos horarios para los mismos días: se pregunta.
//  R12 alumno nuevo: se pregunta el nombre (reglas viejas).

const {crearEtiquetador, tramos, sinTildes} = require('./etiquetador.cjs');
const pesos = require('./etiquetador-pesos.json');

const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre',
  'octubre', 'noviembre', 'diciembre'];
const PALABRAS = {un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8,
  nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, primero: 1, primer: 1,
  veinte: 20, treinta: 30};
const LIMITE_MINUTOS = 4 * 60;
const COMUNES = new Set(('el la los las lo un una uno unos unas y e o a al de del en para por con sin este esta ese esa ' +
  'otra otro otras otros dos tres cuatro cinco seis siete ocho nueve diez luego despues tambien que se le ' +
  'programa programamos programemos agenda agendar clase clases dia dias todos todas cada semana mes').split(' '));

const pad = n => String(n).padStart(2, '0');
const iso = (y, m, d) => y + '-' + pad(m) + '-' + pad(d);
const civil = f => new Date(f + 'T00:00:00Z');
const sumar = (f, d) => { const x = civil(f); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };
const diaSemana = f => civil(f).getUTCDay();
const hhmm = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
const minutos = h => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
const valida = (y, m, d) => { const x = civil(iso(y, m, d)); return x.getUTCMonth() + 1 === m && x.getUTCDate() === d; };
const finDeMes = (y, m) => { const x = new Date(Date.UTC(y, m, 0)); return x.toISOString().slice(0, 10); };

class Duda extends Error {}
const dudar = motivo => { throw new Duda(motivo); };

function cantidadDe(texto) {
  const n = numero(texto.split(/\s+/)[0]);
  return n && n <= 50 ? n : dudar('cantidad');
}

function numero(texto) {
  const t = sinTildes(texto).trim();
  if (/^\d+$/.test(t)) return Number(t);
  return PALABRAS[t] ?? null;
}

// ---- Valores de cada tramo etiquetado -------------------------------------

function leerHora(texto) {
  const t = sinTildes(texto).replace(/^(?:a\s+)?(?:las?\s+)?/, '').trim();
  const m = /^(\d{1,2}|[a-z]+)(?::(\d{2}))?(?:\s+y\s+(media|cuarto))?$/.exec(t);
  if (!m) return null;
  const h = numero(m[1]);
  if (h == null || h > 23) return null;
  const extra = m[3] === 'media' ? 30 : m[3] === 'cuarto' ? 15 : 0;
  return {h, m: (m[2] ? Number(m[2]) : 0) + extra};
}

function leerPeriodo(texto) {
  const t = sinTildes(texto);
  if (/manana|\bam\b/.test(t)) return 'am';
  if (/mediodia/.test(t)) return 'mediodia';
  if (/tarde|noche|\bpm\b/.test(t)) return 'pm';
  return null;
}

function aMinutos({h, m}, periodo) {
  if (h >= 13) return h * 60 + m;
  if (!periodo) return null;
  if (periodo === 'am') return (h === 12 ? 0 : h) * 60 + m;
  if (periodo === 'mediodia') return (h === 12 || h < 6 ? (h % 12) + 12 : h) * 60 + m;
  return (h === 12 ? 12 : h + 12) * 60 + m;
}

function leerDuracion(texto) {
  const t = sinTildes(texto);
  if (/cada una/.test(t)) dudar('duración por clase');
  if (/hora y media/.test(t)) return 90;
  const m = /(\d+|[a-z]+) (hora|horas|minutos)( y media)?/.exec(t);
  if (/media hora/.test(t) && !m) return 30;
  if (!m) return null;
  const n = m[1] === 'media' ? 0.5 : numero(m[1]);
  if (n == null) return null;
  return Math.round(n * (m[2] === 'minutos' ? 1 : 60) + (m[3] ? 30 : 0));
}

// ---- Partes de la frase: alumno, fecha, horario, alcance ------------------

function partes(spans) {
  const salida = [];
  const abierto = () => (salida.at(-1)?.tipo === 'T' ? salida.at(-1) : null);
  // Último horario sin fin, si después solo se nombró al alumno.
  const reabrible = () => {
    for (let i = salida.length - 1; i >= 0; i--) {
      if (salida[i].tipo === 'T') return salida[i].fin ? null : salida[i];
      if (salida[i].tipo !== 'S') return null;
    }
    return null;
  };
  const nuevoHorario = () => { const h = {tipo: 'T'}; salida.push(h); return h; };
  for (const [i, s] of spans.entries()) {
    const t = sinTildes(s.texto);
    // «desde 7 de la mañana»: un «desde/hasta» pegado a una hora es un rango de horas.
    if (s.tipo === 'REPETICION' && /^(?:desde|hasta)$/.test(t) && spans[i + 1]?.tipo === 'HORA') s.tipo = 'RANGO';
    switch (s.tipo) {
      case 'VERBO': case 'RELLENO': break;
      case 'ALUMNO': salida.push({tipo: 'S', texto: s.texto}); break;
      case 'ALUMNO_NUEVO': dudar('alumno nuevo');
      case 'CANTIDAD': salida.push({tipo: 'Q', n: cantidadDe(t)}); break;
      case 'CONECTOR': {
        salida.push({tipo: 'C'});
        const q = t.match(/\b(\d+|\p{L}+) clases?\b/u); // «y luego programa cuatro clases»
        if (q) salida.push({tipo: 'Q', n: cantidadDe(q[0])});
        break;
      }
      case 'MISMO': salida.push({tipo: 'M', texto: t}); break;
      case 'RANGO': {
        if (/(?:^de|desde)$/.test(t)) {
          const h = abierto();
          if (h && h.inicio && !h.fin && !h.marcaFin) { h.inicio = null; h.periodoInicio = null; h.marcaInicio = true; }
          else if (h && !h.inicio) h.marcaInicio = true;
          else nuevoHorario().marcaInicio = true;
        } else {
          const h = abierto() || reabrible();
          if (!h || !h.inicio || h.fin) dudar('fin sin inicio');
          h.marcaFin = true;
        }
        break;
      }
      case 'HORA': {
        const valor = leerHora(s.texto) || dudar('hora ilegible');
        let h = abierto() || (reabrible()?.marcaFin ? reabrible() : null);
        if (h && h.marcaFin && !h.fin) h.fin = valor;
        else if (h && !h.inicio) h.inicio = valor;
        else if (!h || h.fin) nuevoHorario().inicio = valor;
        else dudar('dos horas seguidas');
        break;
      }
      case 'PERIODO': {
        const h = abierto() || dudar('período suelto');
        if (h.fin) h.periodoFin = leerPeriodo(s.texto);
        else if (h.inicio) h.periodoInicio = leerPeriodo(s.texto);
        else dudar('período sin hora');
        break;
      }
      case 'DURACION': {
        const h = abierto() || reabrible() || dudar('duración suelta');
        if (h.duracion != null) dudar('dos duraciones');
        h.duracion = leerDuracion(s.texto) ?? dudar('duración ilegible');
        break;
      }
      default: salida.push({tipo: 'X', etiqueta: s.tipo, texto: t, crudo: s.texto});
    }
  }
  return agruparFechas(salida);
}

// Une DIA, FECHA, MES, AÑO, RELATIVO, FESTIVO y REPETICIÓN seguidos en fechas (D)
// o alcances de repetición (R).
function agruparFechas(items) {
  const salida = [];
  let i = 0;
  while (i < items.length) {
    if (items[i].tipo !== 'X') { salida.push(items[i++]); continue; }
    const bloque = [];
    while (i < items.length && items[i].tipo === 'X') bloque.push(items[i++]);
    salida.push(...interpretarBloque(bloque));
  }
  return salida;
}

function interpretarBloque(bloque) {
  const salida = [];
  let repetir = false, diaPendiente = null;
  const conDia = f => { if (diaPendiente != null) { f.dia = diaPendiente; diaPendiente = null; } return f; };
  for (let k = 0; k < bloque.length; k++) {
    const x = bloque[k], sig = bloque[k + 1];
    const t = x.texto;
    if (x.etiqueta === 'REPETICION') {
      if (/^(?:para |en )?(?:los|cada|todos los|los dias|todos los dias)$/.test(t)) { repetir = true; continue; }
      if (/semana/.test(t)) {
        const n = numero((/(\d+|[a-z]+) semanas?/.exec(t) || [])[1] || '') || dudar('semanas');
        salida.push({tipo: 'R', semanas: n});
        continue;
      }
      if (/^(?:del|desde el|desde)$/.test(t) && sig?.etiqueta === 'FECHA') {
        // «del 5 al 28 de diciembre», «desde el 2 de diciembre hasta el 28 de diciembre»
        const leer = j => {
          const n = numero(bloque[j]?.texto.replace(/ de$/, '') || '');
          const mes = bloque[j + 1]?.etiqueta === 'MES' ? MESES.indexOf(bloque[j + 1].texto) + 1 : null;
          return {n, mes, siguiente: j + (mes ? 2 : 1)};
        };
        const a = leer(k + 1);
        const marca = bloque[a.siguiente];
        if (a.n == null || marca?.etiqueta !== 'REPETICION' || !/^(?:al|hasta el|hasta)$/.test(marca.texto) ||
            bloque[a.siguiente + 1]?.etiqueta !== 'FECHA') dudar('rango de fechas');
        const b = leer(a.siguiente + 1);
        if (b.n == null) dudar('rango de fechas');
        salida.push({tipo: 'R', diaDesde: a.n, diaHasta: b.n, mesDesde: a.mes || b.mes, mes: b.mes || a.mes});
        k = b.siguiente - 1;
        continue;
      }
      if (/hasta/.test(t) && sig?.etiqueta === 'MES') {
        salida.push({tipo: 'R', hastaAntesDe: MESES.indexOf(sig.texto) + 1});
        k++;
        continue;
      }
      if (sig?.etiqueta === 'MES' || sig?.etiqueta === 'RELATIVO') continue; // «todo el mes de» + MES
      dudar('repetición sin alcance');
    }
    if (x.etiqueta === 'MES' && !(bloque[k - 1]?.etiqueta === 'FECHA')) {
      const meses = [MESES.indexOf(t) + 1];
      while (bloque[k + 1]?.etiqueta === 'MES') meses.push(MESES.indexOf(bloque[++k].texto) + 1);
      if (meses.includes(0)) dudar('mes');
      salida.push({tipo: 'R', meses});
      continue;
    }
    if (x.etiqueta === 'RELATIVO' && /mes|semana(?!$)|subsiguiente|siguientes|proximas/.test(t) && !/^de la/.test(t)) {
      if (/este mes/.test(t)) salida.push({tipo: 'R', esteMes: true});
      else if (/subsiguiente/.test(t)) salida.push({tipo: 'R', semanas: 3});
      else if (/esta semana y la siguiente|proximas dos/.test(t)) salida.push({tipo: 'R', semanas: 2});
      else dudar('alcance relativo');
      continue;
    }
    if (x.etiqueta === 'DIA') {
      const plural = /^(?:sabados|domingos)$/.test(t);
      const d = DIAS.indexOf(plural ? t.slice(0, -1) : t);
      if (d < 0) dudar('día');
      const previo = bloque[k - 1];
      const fecha = {tipo: 'D', dia: d, repetir: repetir || plural};
      if (previo?.etiqueta === 'RELATIVO' && /^(?:siguiente|proximo|proxima)$/.test(previo.texto)) fecha.siguiente = true;
      if (sig?.etiqueta === 'RELATIVO' && /^de la (?:siguiente|proxima) semana$/.test(sig.texto)) { fecha.semanaSiguiente = true; k++; }
      else if (sig?.etiqueta === 'RELATIVO' && /^(?:que viene|de esta semana)$/.test(sig.texto)) k++;
      if (bloque[k + 1]?.etiqueta === 'FECHA' && /^\d{1,2}$/.test(bloque[k + 1].texto)) fecha.numero = Number(bloque[++k].texto);
      const siguienteParte = bloque[k + 1];
      if (!fecha.repetir && (siguienteParte?.etiqueta === 'FESTIVO' || siguienteParte?.etiqueta === 'FECHA')) {
        diaPendiente = d; // «el sábado en Navidad»: el día tiene que coincidir con la fecha (R7)
        continue;
      }
      salida.push(fecha);
      continue;
    }
    if (x.etiqueta === 'RELATIVO' && /^(?:siguiente|proximo|proxima)$/.test(t) && sig?.etiqueta === 'DIA') continue;
    if (x.etiqueta === 'RELATIVO') {
      const desplazamiento = {'hoy': 0, 'manana': 1, 'pasado manana': 2}[t];
      if (desplazamiento == null) dudar('relativo');
      salida.push({tipo: 'D', relativo: desplazamiento});
      continue;
    }
    if (x.etiqueta === 'FESTIVO') {
      const base = /navidad/.test(t) ? [12, 25] : /nochebuena/.test(t) ? [12, 24] : /ano nuevo/.test(t) ? [1, 1] : dudar('festivo');
      const corrimiento = /antes/.test(t) ? -1 : /despues/.test(t) ? 1 : 0;
      salida.push(conDia({tipo: 'D', mes: base[0], numero: base[1], corrimiento, festivo: true}));
      continue;
    }
    if (x.etiqueta === 'ANIO' && sig?.etiqueta === 'FECHA') { // «el año 2027 3 de enero»
      bloque[k + 1] = {...sig, anio: Number(t.match(/\d{4}/)[0])};
      continue;
    }
    if (x.etiqueta === 'FECHA') {
      const n = numero(t.replace(/ de$/, ''));
      const mes = sig?.etiqueta === 'MES' ? MESES.indexOf(sig.texto) + 1 : null;
      if (n == null || !mes) dudar('fecha incompleta');
      k++;
      let anio = x.anio ?? null;
      if (bloque[k + 1]?.etiqueta === 'ANIO') anio = Number(bloque[++k].texto.match(/\d{4}/)[0]);
      salida.push(conDia({tipo: 'D', mes, numero: n, anio}));
      continue;
    }
    dudar('etiqueta suelta ' + x.etiqueta);
  }
  if (repetir && !salida.some(x => x.tipo === 'D')) dudar('repetición sin día');
  return salida;
}

// ---- Tramos (R1, R3, R4) ---------------------------------------------------

function cortarTramos(items) {
  const tramosFrase = [];
  let actual = null;
  let mismoPendiente = null, tramoDelMismo = null;
  let grupo = 0; // los CONECTOR separan grupos: un alcance vale solo dentro de su grupo
  const nuevo = () => { actual = {alumnos: [], fechas: [], horarios: [], mismo: null, grupo}; tramosFrase.push(actual); };
  nuevo();
  const alcances = [], cantidades = [];
  for (const x of items) {
    if (x.tipo === 'R') { alcances.push({...x, grupo}); continue; }
    if (x.tipo === 'Q') {
      // Dicha antes de todo («programa tres clases, una para…»): vale para la frase entera.
      const alInicio = tramosFrase.every(t => !t.alumnos.length && !t.fechas.length && !t.horarios.length);
      cantidades.push({n: x.n, grupo, toda: alInicio && grupo === 0});
      continue;
    }
    if (x.tipo === 'C') { grupo++; if (actual.alumnos.length || actual.fechas.length || actual.horarios.length) nuevo(); else actual.grupo = grupo; continue; }
    const lleno = actual.fechas.length && actual.horarios.length;
    if (x.tipo === 'S') {
      if (actual.alumnos.length && (actual.fechas.length || actual.horarios.length)) nuevo();
      else if (actual.alumnos.length) dudar('varios alumnos juntos');
      actual.alumnos.push(x);
    } else if (x.tipo === 'D') {
      if (lleno) nuevo();
      else if (actual.horarios.length && actual.fechas.length === 0 && actual.alumnos.length === 0 && tramosFrase.length > 1) {
        // horario antes del día: sigue en el mismo tramo
      }
      actual.fechas.push(x);
    } else if (x.tipo === 'T') {
      if (actual.horarios.length) {
        if (actual.fechas.length && !actual.mismo) dudar('dos horarios para los mismos días');
        nuevo();
      }
      actual.horarios.push(x);
    } else if (x.tipo === 'M') {
      // «y el mismo lunes…» abre el tramo siguiente; «… también» al final marca el último.
      if (actual.fechas.length && actual.horarios.length) { mismoPendiente = x.texto; tramoDelMismo = actual; }
      else actual.mismo = x.texto;
      continue;
    }
    if (mismoPendiente && actual !== tramoDelMismo) { actual.mismo = mismoPendiente; mismoPendiente = null; }
  }
  if (mismoPendiente) actual.mismo = mismoPendiente;
  return {tramos: tramosFrase.filter(t => t.alumnos.length || t.fechas.length || t.horarios.length || t.mismo), alcances, cantidades};
}

// ---- Fechas y alcance (R5, R6, R7) -----------------------------------------

function fechaDe(f, ref, inicio = null) {
  const [y] = ref.hoy.split('-').map(Number);
  if (f.relativo != null) return sumar(ref.hoy, f.relativo);
  if (f.mes) {
    let anio = f.anio ?? y;
    if (!valida(anio, f.mes, f.numero)) dudar('fecha imposible');
    let fecha = iso(anio, f.mes, f.numero);
    if (f.corrimiento) fecha = sumar(fecha, f.corrimiento);
    if (fecha < ref.hoy) {
      if (f.anio != null) dudar('año pasado');
      anio++;
      fecha = f.corrimiento ? sumar(iso(anio, f.mes, f.numero), f.corrimiento) : iso(anio, f.mes, f.numero);
    }
    if (f.dia != null && diaSemana(fecha) !== f.dia) dudar('el día no coincide con la fecha');
    return fecha;
  }
  if (f.numero != null) dudar('número de día sin mes');
  const hoyDia = diaSemana(ref.hoy);
  if (f.semanaSiguiente || f.siguiente) { // «el siguiente sábado» = el de la semana que viene
    const lunes = sumar(ref.hoy, 7 - ((hoyDia + 6) % 7));
    return sumar(lunes, (f.dia + 6) % 7);
  }
  const delta = (f.dia - hoyDia + 7) % 7;
  if (delta === 0) {
    // «el viernes» dicho un viernes: si esa hora ya pasó, es el de la semana que viene;
    // si no, se pregunta «¿hoy o el de la próxima semana?».
    if (inicio && inicio <= ref.hora) return sumar(ref.hoy, 7);
    return {opcion: ref.hoy};
  }
  return sumar(ref.hoy, delta);
}

function rangoDeAlcance(alcances, ref) {
  if (!alcances.length) return null;
  // «esta semana, la siguiente… hasta que sea enero»: manda el límite explícito.
  const explicitos = alcances.filter(x => !x.semanas);
  if (!explicitos.length && alcances.length > 1) dudar('varios alcances');
  if (explicitos.length > 1) {
    // «todos los martes de diciembre, del 5 al 30»: vale lo que está en los dos.
    const rangos = explicitos.map(x => rangoDeAlcance([x], ref));
    const desde = rangos.map(r => r.desde).sort().at(-1), hasta = rangos.map(r => r.hasta).sort()[0];
    if (hasta < desde) dudar('alcances que no se cruzan');
    return {desde, hasta, semanas: null, avisar: rangos.some(r => r.avisar)};
  }
  const a = explicitos[0] || alcances[0];
  const [y, m] = ref.hoy.split('-').map(Number);
  const anioDe = mes => (mes < m ? y + 1 : y);
  let desde, hasta, semanas = null, avisar = false;
  if (a.meses) {
    const primero = a.meses[0], ultimo = a.meses.at(-1);
    desde = iso(anioDe(primero), primero, 1);
    hasta = finDeMes(anioDe(ultimo), ultimo);
  } else if (a.esteMes) {
    desde = iso(y, m, 1); hasta = finDeMes(y, m);
  } else if (a.diaDesde != null) {
    const mesA = a.mesDesde || m, mesB = a.mes || m;
    if (!valida(anioDe(mesA), mesA, a.diaDesde) || !valida(anioDe(mesB), mesB, a.diaHasta)) dudar('rango');
    desde = iso(anioDe(mesA), mesA, a.diaDesde);
    hasta = iso(anioDe(mesB), mesB, a.diaHasta);
    if (hasta < desde) dudar('rango');
    avisar = true;
  } else if (a.hastaAntesDe) {
    desde = ref.hoy;
    const mes = a.hastaAntesDe;
    hasta = sumar(iso(anioDe(mes) + (mes === m ? 1 : 0), mes, 1), -1);
  } else if (a.semanas) {
    if (a.semanas > 8) dudar('muchas semanas');
    semanas = a.semanas;
  }
  return {desde, hasta, semanas, avisar};
}

// ---- Horario (R8) -----------------------------------------------------------

function horarioDe(h, heredado) {
  if (!h.inicio) dudar('sin hora de inicio');
  let pInicio = h.periodoInicio, pFin = h.periodoFin;
  if (!pInicio && !pFin && heredado) pInicio = pFin = heredado;
  if (h.fin && pInicio && !pFin && h.fin.h < 13) dudar('el fin no dice si es mañana o tarde');
  let inicio = aMinutos(h.inicio, pInicio || pFin);
  let fin = h.fin ? aMinutos(h.fin, pFin || pInicio) : null;
  if (h.fin && inicio != null && fin != null && fin <= inicio && !pInicio && pFin === 'pm') {
    inicio = aMinutos(h.inicio, 'am'); // «de 11 a 1 de la tarde»
  }
  if (inicio == null || (h.fin && fin == null)) dudar('falta la mañana o la tarde');
  if (fin == null && h.duracion != null) fin = inicio + h.duracion;
  if (fin == null) return {inicio: hhmm(inicio), fin: null, periodo: inicio >= 12 * 60 ? 'pm' : 'am'}; // se pregunta el fin
  if (h.fin && h.duracion != null && fin - inicio !== h.duracion) dudar('fin y duración no coinciden');
  if (fin <= inicio || fin >= 24 * 60) dudar('fin antes del inicio');
  if (fin - inicio > LIMITE_MINUTOS) dudar('más de cuatro horas');
  return {inicio: hhmm(inicio), fin: hhmm(fin), periodo: inicio >= 12 * 60 ? 'pm' : 'am'};
}

// ---- Alumno -----------------------------------------------------------------

function distancia(a, b) {
  let previa = Array.from({length: b.length + 1}, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const fila = [i];
    for (let j = 1; j <= b.length; j++) fila[j] = Math.min(previa[j] + 1, fila[j - 1] + 1, previa[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    previa = fila;
  }
  return previa[b.length];
}

function alumnoDe(texto, catalogo, voto) {
  try {
    return alumnoReglas(texto, catalogo);
  } catch (error) {
    // Un votante opcional (laboratorio de combinaciones) puede resolver la duda.
    const id = error instanceof Duda && voto ? voto(texto, catalogo) : null;
    const elegido = id && catalogo.find(a => a.id === id);
    if (elegido) return elegido;
    throw error;
  }
}

function alumnoReglas(texto, catalogo) {
  const palabras = sinTildes(texto).split(/\s+/).filter(p => !/^(?:de|del|la|las|los|y)$/.test(p));
  const candidatos = catalogo.map(a => ({a, partes: sinTildes(a.nombre).split(/\s+/).filter(p => !/^(?:de|del|la|las|los|y)$/.test(p))}));
  const exactos = candidatos.filter(c => c.partes.length === palabras.length && c.partes.every((p, i) => p === palabras[i]));
  if (exactos.length === 1) return exactos[0].a;
  // Mismo nombre de pila; el resto se parece (apellido mal oído) o no se dijo.
  const conNombre = candidatos.filter(c => c.partes[0] === palabras[0]);
  if (palabras.length === 1) return conNombre.length === 1 ? conNombre[0].a : dudar('nombre ambiguo');
  const puntos = conNombre.map(c => {
    const resto = palabras.slice(1).join(' '), suyo = c.partes.slice(1).join(' ');
    const d = distancia(resto, suyo.slice(0, Math.max(resto.length, 1) + 2));
    return {c, d: Math.min(d, distancia(resto, suyo)) / Math.max(suyo.length, resto.length)};
  }).sort((x, y) => x.d - y.d);
  if (puntos.length && puntos[0].d <= 0.4 && (puntos.length === 1 || puntos[1].d - puntos[0].d >= 0.25)) return puntos[0].c.a;
  return dudar('alumno no reconocido');
}

// ---- Armado ----------------------------------------------------------------

function armar(texto, {catalogo, ahora, referencia, votoAlumno}) {
  if (/\b(?:no|perdon|mejor dicho|digo|corrijo|o sea|cancela|borra|quita|cambia|mueve)\b/.test(sinTildes(texto))) {
    dudar('corrección o cambio');
  }
  const etiquetador = crearEtiquetador(pesos, catalogo);
  const etiquetadas = etiquetador.etiquetar(texto);
  // Un nombre propio que el etiquetador no reconoció («para Noé el jueves»): si se
  // siguiera, su clase quedaría con el alumno de al lado. Se pregunta.
  if (etiquetadas.some((x, i) => i > 0 && x.etiqueta === 'O' && /^\p{Lu}\p{Ll}+$/u.test(x.texto) &&
      !COMUNES.has(sinTildes(x.texto.toLowerCase())))) dudar('nombre sin reconocer');
  // «Gustavo a liendre»: palabras sueltas pegadas al nombre son un apellido que no se
  // reconoció; si se siguiera, la clase quedaría con otro alumno del mismo nombre.
  etiquetadas.forEach((x, i) => {
    if (!/^[BI]-ALUMNO$/.test(x.etiqueta) || /ALUMNO/.test(etiquetadas[i + 1]?.etiqueta || '')) return;
    for (let j = i + 1; j <= i + 2 && j < etiquetadas.length; j++) {
      const y = etiquetadas[j], palabra = sinTildes(y.texto.toLowerCase());
      if (y.etiqueta !== 'O') return;
      if (!COMUNES.has(palabra) && /^\p{L}{3,}$/u.test(palabra)) dudar('apellido sin reconocer');
    }
  });
  const items = partes(tramos(etiquetadas, texto));
  const {tramos: tramosFrase, alcances, cantidades} = cortarTramos(items);
  if (!tramosFrase.length) dudar('vacío');
  const alcancePorGrupo = new Map();
  for (const t of tramosFrase) {
    if (!alcancePorGrupo.has(t.grupo)) alcancePorGrupo.set(t.grupo, rangoDeAlcance(alcances.filter(a => a.grupo === t.grupo), referencia));
  }
  if (alcances.some(a => !tramosFrase.some(t => t.grupo === a.grupo))) dudar('alcance suelto');
  // R9: «tres clases los martes» sin período = los tres martes que vienen.
  const grupos = new Set(tramosFrase.map(t => t.grupo));
  if (cantidades.length > 1) cantidades.forEach(q => { q.toda = false; }); // una por grupo
  for (const q of cantidades) {
    const g = q.toda && grupos.size > 1 ? null : (q.toda ? [...grupos][0] : q.grupo);
    q.grupo = g;
    if (g == null || alcancePorGrupo.get(g)) continue;
    const dias = new Set(tramosFrase.filter(t => t.grupo === g).flatMap(t => t.fechas.filter(f => f.repetir).map(f => f.dia)));
    if (!dias.size) continue;
    if (q.n % dias.size) dudar('la cantidad no se reparte en los días');
    alcancePorGrupo.set(g, rangoDeAlcance([{semanas: q.n / dias.size}], referencia));
  }
  const totalAlumnos = tramosFrase.flatMap(t => t.alumnos);
  // Anuncio de días que después se repiten con su hora: «el lunes y el miércoles, el lunes de 3 a 4…».
  for (let i = 0; i < tramosFrase.length; i++) {
    const t = tramosFrase[i];
    const vistos = new Map();
    t.fechas.forEach((f, j) => {
      if (f.dia == null) return;
      if (vistos.has(f.dia)) {
        const anuncio = t.fechas.slice(0, j);
        const resto = tramosFrase.slice(i).flatMap(x => x.fechas.slice(x === t ? j : 0));
        if (!anuncio.every(a => a.dia != null && resto.some(r => r.dia === a.dia))) dudar('días anunciados sin hora');
        anuncio.forEach(a => resto.filter(r => r.dia === a.dia).forEach(r => { r.siguiente ||= a.siguiente; r.repetir ||= a.repetir; }));
        t.fechas = t.fechas.slice(j);
      }
      vistos.set(f.dia, j);
    });
  }
  const clases = [];
  const avisos = [];
  let anterior = null;
  const dichas = new Set();
  for (const t of tramosFrase) {
    if (t.alumnos.length > 1) dudar('varios alumnos en un tramo');
    const alumno = t.alumnos[0] ? alumnoDe(t.alumnos[0].texto, catalogo, votoAlumno) :
      totalAlumnos.length === 1 ? alumnoDe(totalAlumnos[0].texto, catalogo, votoAlumno) : anterior?.alumno || dudar('sin alumno');
    if (t.horarios.length > 1) dudar('varios horarios en un tramo');
    let horario;
    if (t.horarios.length) horario = horarioDe(t.horarios[0], t.mismo && anterior?.horario.periodo);
    else if (t.mismo && anterior) horario = anterior.horario;
    else if (tramosFrase.length === 1) dudar('sin horario');
    else dudar('tramo sin horario');
    let fechas = t.fechas;
    if (!fechas.length) {
      if (anterior) fechas = anterior.fechasDichas;
      else dudar('sin fecha');
    }
    const alcance = alcancePorGrupo.get(t.grupo);
    const repetir = fechas.some(f => f.repetir) || alcance;
    let dias;
    if (repetir) {
      if (fechas.some(f => f.dia == null)) dudar('repetición con fecha concreta');
      if (!alcance) dudar('repetición sin período');
      dias = [];
      for (const f of fechas) {
        if (alcance.semanas) {
          const primera = fechaDe(f, referencia, horario.inicio);
          if (typeof primera !== 'string') dudar('hoy o la próxima semana');
          for (let s = 0; s < alcance.semanas; s++) dias.push(sumar(primera, 7 * s));
        } else {
          let desde = alcance.desde;
          if (desde < referencia.hoy) {
            if (alcance.avisar) avisos.push('El rango comenzaba el ' + desde + '. La propuesta empieza hoy, ' + referencia.hoy + '.');
            desde = referencia.hoy;
          }
          for (let d = desde; d <= alcance.hasta; d = sumar(d, 1)) {
            if (diaSemana(d) === f.dia && !(d === referencia.hoy && horario.inicio <= referencia.hora)) dias.push(d);
          }
        }
      }
      if (!dias.length) dudar('ninguna fecha en el período');
    } else {
      // «este martes… y el siguiente martes»: el siguiente es el de después.
      dias = fechas.map(f => {
        const d = fechaDe(f, referencia, horario.inicio);
        if (typeof d !== 'string') return d;
        if (!f.siguiente) { dichas.add(d); return d; }
        return dichas.has(d) ? sumar(d, 7) : d;
      });
    }
    for (const dicha of dias) {
      const fecha = typeof dicha === 'string' ? dicha : null;
      if (!fecha) {
        clases.push({grupo: t.grupo, alumnoId: alumno.id, alumno: alumno.nombre, fecha: null, fechaOpcion: dicha.opcion,
          inicio: horario.inicio, fin: horario.fin, duracionMin: horario.fin ? minutos(horario.fin) - minutos(horario.inicio) : null});
        continue;
      }
      if (fecha < referencia.hoy || (fecha === referencia.hoy && horario.inicio <= referencia.hora)) dudar('fecha pasada');
      clases.push({grupo: t.grupo, alumnoId: alumno.id, alumno: alumno.nombre, fecha, inicio: horario.inicio, fin: horario.fin,
        duracionMin: horario.fin ? minutos(horario.fin) - minutos(horario.inicio) : null});
    }
    anterior = {alumno, horario, fechasDichas: fechas};
  }
  const claves = new Set();
  for (const c of clases) {
    const clave = c.alumnoId + (c.fecha || c.fechaOpcion) + c.inicio;
    if (claves.has(clave)) dudar('clase repetida');
    claves.add(clave);
  }
  if (clases.length > 100) dudar('demasiadas clases');
  for (const q of cantidades) {
    const n = q.grupo == null ? clases.length : clases.filter(c => c.grupo === q.grupo).length;
    if (n !== q.n && !(q.n === 1 && q.toda)) dudar('la cantidad no cuadra'); // «una clase para…» suele ser solo el artículo
  }
  for (const c of clases) delete c.grupo;
  clases.sort((x, y) => ((x.fecha || x.fechaOpcion) + x.inicio).localeCompare((y.fecha || y.fechaOpcion) + y.inicio));
  return {clases, avisos: [...new Set(avisos)], parcial: clases.some(c => !c.fin || !c.fecha)};
}

function ensamblar(texto, contexto) {
  try {
    return {ok: true, ...armar(texto, contexto)};
  } catch (error) {
    if (error instanceof Duda) return {ok: false, motivo: error.message};
    throw error;
  }
}

module.exports = {ensamblar};
