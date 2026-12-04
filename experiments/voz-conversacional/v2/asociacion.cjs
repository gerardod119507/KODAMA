'use strict';

const MAX_CLASES = 100;
const normalizar = texto => texto.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const posiciones = (a,b) => a.posicion[0] - b.posicion[0];
const numeros = ['cero','uno','dos','tres','cuatro','cinco','seis','siete','ocho','nueve','diez','once','doce',
  'trece','catorce','quince','dieciseis','diecisiete','dieciocho','diecinueve','veinte','veintiuno','veintidos',
  'veintitres','veinticuatro','veinticinco','veintiseis','veintisiete','veintiocho','veintinueve'];
const decenas = ['treinta','cuarenta','cincuenta','sesenta','setenta','ochenta','noventa'];
const valores = Object.fromEntries(numeros.map((n,i) => [n,i]));
valores.una = valores.un = 1;
valores.veintiuna = valores.veintiun = 21;
decenas.forEach((nombre,i) => {
  valores[nombre] = 30 + i*10;
  numeros.slice(1,10).forEach((unidad,j) => {
    valores[nombre+' y '+unidad] = 31 + i*10 + j;
  });
  valores[nombre+' y una'] = valores[nombre+' y un'] = 31 + i*10;
});
valores.cien = valores.ciento = 100;
const formatoCantidad = Object.keys(valores).sort((a,b) => b.length-a.length).join('|');
const cantidadRe = new RegExp(`\\b(\\d{1,6}|${formatoCantidad})\\s+(?:clases?|sesiones?)\\b`, 'g');

function cantidadesMencionadas(texto) {
  if (typeof texto !== 'string') return [];
  const t = normalizar(texto).replace(/\s+/g,' ');
  const seguidas = /\b(?:luego|despues|tambien|ademas|y)\s+(?:otr[oa]|una mas)\b/;
  const cantidades = [];
  for (const m of t.matchAll(cantidadRe)) {
    const cantidad = valores[m[1]] ?? Number(m[1]);
    const agregado = seguidas.test(t.slice(m.index + m[0].length));
    const esLimite = /\b(?:solo|exactamente)\s*$/.test(t.slice(0,m.index));
    if (cantidad === 1 && agregado && !esLimite) continue;
    cantidades.push(cantidad);
  }
  return [...new Set(cantidades)];
}

function detectarCantidad(texto) {
  const cantidades = cantidadesMencionadas(texto);
  return cantidades.length === 1 ? cantidades[0] : null;
}

const mismaHora = /\b(?:tambien|igual(?:es)?|(?:a )?la misma hora)\b/;
const separador = /\b(?:luego|despu[eé]s|a continuaci[oó]n|por [uú]ltimo|finalmente|adem[aá]s|tambi[eé]n|y\s+otr[oa])\b/gi;
const cada = /\b(?:cada\s+(?:una|uno|clase|sesion)|para\s+(?:ambos|ambas|l[oa]s dos|todos|todas)|todas?|amb[oa]s)\b/;
const min = hora => Number(hora.slice(0,2)) * 60 + Number(hora.slice(3));
const hora = n => `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n % 60).padStart(2,'0')}`;

const preguntas = {
  alumnoId: '¿Para qué alumno es la clase?',
  candidato: '¿Cuál de los alumnos sugeridos quieres?',
  fecha: '¿En qué fecha será la clase?',
  pasada: 'Esa fecha ya pasó. ¿Qué fecha futura quieres?',
  hoy_o_proxima: '¿Hoy o el de la próxima semana?',
  inicio: '¿A qué hora empieza la clase?',
  ampm: '¿De la mañana o de la tarde/noche? Puedes decir «todas en la tarde».',
  fin: '¿A qué hora termina o cuánto dura la clase?',
  conflicto: 'La duración y el rango no coinciden. ¿Qué hora de fin quieres?',
  recurrencia: '¿Durante cuántas semanas se repiten las clases?',
  asociacion: 'Las cantidades de alumnos, fechas u horas no coinciden. ¿Qué horario corresponde a cada clase?',
  grupo: '¿Es una clase grupal o hay un error?',
  cantidad: '¿Cuántas clases quieres y qué horario corresponde a cada una?',
};

function dividir(texto, menciones, tiempos) {
  if (!texto) return [{texto, menciones, tiempos}];
  const partes = [];
  const eventos = [...menciones.filter(m => !m.colectivo), ...tiempos].sort(posiciones);
  let desde = 0;
  const tomar = (hasta) => ({
    texto: texto.slice(desde, hasta),
    menciones: menciones.filter(m => m.posicion[0] >= desde && m.posicion[0] < hasta),
    tiempos: tiempos.filter(t => t.posicion[0] >= desde && t.posicion[0] < hasta),
  });
  for (const marca of texto.matchAll(separador)) {
    const corte = marca.index;
    if (eventos.some(e => e.posicion[0] >= desde && e.posicion[1] <= corte) &&
        (eventos.some(e => e.posicion[0] >= corte + marca[0].length) ||
         /\b(?:a )?la misma hora\b/.test(normalizar(texto.slice(corte))))) {
      partes.push(tomar(corte));
      desde = corte;
    }
  }
  partes.push(tomar(texto.length));
  return partes;
}

function distribuirFechas(fechas, horarios) {
  if (fechas.length < 2 || horarios.length < 2) {
    return Array.from({length: Math.max(fechas.length, horarios.length, 1)}, (_,i) => ({
      fecha: fechas[fechas.length === 1 ? 0 : i],
      horario: horarios[horarios.length === 1 ? 0 : i],
    }));
  }
  if (fechas.length === horarios.length) {
    return fechas.map((fecha,i) => ({fecha, horario: horarios[i]}));
  }
  // Una segunda hora dentro de la misma fecha no es una segunda fecha.
  const intercaladas = fechas.some((fecha,i) => fechas[i+1] && horarios.some(h =>
    h.posicion[0] > fecha.posicion[0] && h.posicion[0] < fechas[i+1].posicion[0]));
  if (!intercaladas) return null;
  const parejas = horarios.map(horario => ({
    horario, fecha: fechas.findLast(f => f.posicion[0] < horario.posicion[0]),
  }));
  return parejas.every(p => p.fecha) && fechas.every(f => parejas.some(p => p.fecha === f)) ? parejas : null;
}

function asociarMenciones(parejas, menciones) {
  if (menciones.length <= 1) return parejas.map(p => ({...p, mencion: menciones[0]}));
  if (parejas.length === menciones.length) return parejas.map((p,i) => ({...p, mencion: menciones[i]}));
  if (parejas.length === 1) return menciones.map(mencion => ({...parejas[0], mencion}));
  return null;
}

function asociarDuraciones(parejas, horarios, duraciones, texto) {
  if (duraciones.length < 2) {
    const d = duraciones[0];
    if (!d) return parejas;
    if (horarios.length < 2 || d.posicion[0] < horarios[0].posicion[0] ||
        d.posicion[0] > horarios.at(-1).posicion[0] || cada.test(normalizar(texto))) {
      return parejas.map(p => ({...p, duracion: d}));
    }
    const cercano = horarios.findLast(h => h.posicion[1] <= d.posicion[0]) || horarios[0];
    return parejas.map(p => ({...p, duracion: p.horario === cercano ? d : undefined}));
  }
  if (duraciones.length === horarios.length && parejas.length >= horarios.length) {
    return parejas.map(p => ({...p, duracion: duraciones[horarios.indexOf(p.horario)]}));
  }
  if (duraciones.length === parejas.length) return parejas.map((p,i) => ({...p, duracion: duraciones[i]}));
  return null;
}

function identidad(mencion, anterior) {
  if (!mencion) {
    return anterior ? {
      alumnoId: anterior.alumnoId ?? null, alumno: anterior.alumno ?? null,
      candidatos: anterior.candidatos ?? [], textoAlumno: anterior.textoAlumno,
    } : {alumnoId: null, alumno: null, candidatos: []};
  }
  const candidatos = mencion.candidatos.map(({id,nombre}) => ({id,nombre}));
  const asignado = mencion.exacto && candidatos.length === 1 ? candidatos[0] : null;
  return {
    alumnoId: asignado?.id ?? null,
    alumno: asignado?.nombre ?? null,
    candidatos: asignado ? [] : candidatos,
    textoAlumno: mencion.texto,
  };
}

function proponer({fecha, horario, duracion, mencion}, anterior, heredarHora) {
  const alumno = identidad(mencion, anterior);
  const fechaOpcion = fecha ? (fecha.pendiente === 'hoy_o_proxima' ? fecha.fecha : undefined) : anterior?.fechaOpcion;
  const dia = fecha ? (fecha.pendiente || fecha.problema ? null : fecha.fecha ?? null) : anterior?.fecha ?? null;
  const hayHoraNueva = Boolean(horario?.inicio || horario?.relojInicio || horario?.problema);
  const esHeredada = !hayHoraNueva && heredarHora;
  const inicio = horario?.inicio ?? (esHeredada ? anterior?.inicio ?? null : null);
  const relojInicio = horario?.relojInicio ?? (esHeredada ? anterior?.relojInicio : undefined);
  const relojFin = horario?.relojFin ?? (esHeredada && !duracion ? anterior?.relojFin : undefined);
  let fin = horario?.fin ?? (esHeredada && !relojFin && !duracion ? anterior?.fin ?? null : null);
  let duracionMin = duracion?.minutos ?? (heredarHora && !fin && !relojFin ? anterior?.duracionMin ?? null : null);
  let problema = horario?.problema || duracion?.problema || null;
  if (inicio && fin) {
    const calculada = min(fin) - min(inicio);
    if (calculada <= 0 || duracionMin != null && duracionMin !== calculada) {
      problema = preguntas.conflicto;
      fin = null;
    } else {
      duracionMin = calculada;
    }
  } else if (inicio && duracionMin != null && !relojFin) {
    const total = min(inicio) + duracionMin;
    if (total < 24*60) fin = hora(total);
    else problema = 'La clase termina otro día. ¿Qué horario quieres usar?';
  }
  return {
    ...alumno, fecha: dia, inicio, fin, duracionMin,
    ...(relojInicio ? {relojInicio} : {}), ...(relojFin ? {relojFin} : {}),
    ...(fechaOpcion ? {fechaOpcion} : {}),
    procedencia: {
      alumnoId: alumno.alumnoId ? 'no_expuesta' : 'pendiente', fecha: dia ? 'no_expuesta' : 'pendiente',
      inicio: inicio ? 'no_expuesta' : 'pendiente', fin: fin ? (horario?.fin ? 'no_expuesta' : 'derivada') : 'pendiente',
      duracionMin: duracionMin != null ? (duracion?.minutos ? 'no_expuesta' : 'derivada') : 'pendiente',
    },
    detalle: {horaPendiente: Boolean(relojInicio || relojFin), rangoPendiente: Boolean(relojFin || problema), problema},
    motivoFecha: fecha?.pendiente || fecha?.problema || (fechaOpcion ? 'hoy_o_proxima' : undefined),
  };
}

function verificarCampos(clase, pendientes) {
  const poner = (campo, motivo = preguntas[campo]) => pendientes.push({campo, claseId: clase.idLocal, motivo});
  if (!clase.alumnoId) poner('alumnoId', clase.candidatos.length ? preguntas.candidato : preguntas.alumnoId);
  if (!clase.fecha) {
    if (clase.motivoFecha === 'hoy_o_proxima') poner('hoy_o_proxima');
    else poner('fecha', clase.motivoFecha === 'pasada' ? preguntas.pasada : preguntas.fecha);
  }
  if (clase.relojInicio || clase.relojFin) poner('ampm');
  else if (!clase.inicio) poner('inicio', clase.detalle.problema || preguntas.inicio);
  if (clase.detalle.problema && clase.inicio) poner('fin', clase.detalle.problema);
  else if (clase.inicio && !clase.fin && !clase.relojFin) poner('fin');
}

function asociar({menciones = [], tiempos = [], cantidad = null, previo = null} = {}) {
  const texto = typeof previo?.texto === 'string' ? previo.texto : '';
  const partes = dividir(texto, menciones, tiempos);
  const pendientes = [];
  const poner = (campo, motivo = preguntas[campo]) => {
    if (!pendientes.some(p => p.campo === campo)) pendientes.push({campo,motivo});
  };
  const clases = [];
  const claves = new Set();
  const mencionados = new Map();
  let anterior = previo?.clase ?? null;
  for (const parte of partes) {
    let nombres = parte.menciones.filter(m => !m.colectivo).sort(posiciones);
    const colectivo = parte.menciones.find(m => m.colectivo);
    if (!nombres.length && colectivo && mencionados.size) {
      const esPareja = /^(?:amb[oa]s|l[oa]s dos)$/.test(normalizar(colectivo.texto));
      if (esPareja && mencionados.size !== 2) poner('asociacion', '¿A qué dos alumnos te refieres?');
      else nombres = [...mencionados.values()];
    }
    for (const mencionado of nombres) {
      const clave = mencionado.exacto ? mencionado.candidatos[0].id : normalizar(mencionado.texto);
      mencionados.set(clave, mencionado);
    }
    const tiempos = parte.tiempos.slice().sort(posiciones);
    const recurrencias = tiempos.filter(t => t.tipo === 'recurrencia');
    let fechas = tiempos.filter(t => t.tipo === 'fecha');
    const horarios = tiempos.filter(t => t.tipo === 'hora' || t.tipo === 'rango');
    const duraciones = tiempos.filter(t => t.tipo === 'duracion');
    let anteriorParaParte = anterior;

    if (recurrencias.length) {
      anteriorParaParte = anterior ? {...anterior, fecha: null} : null;
      const regla = recurrencias[0];
      if (recurrencias.length !== 1 || regla.problema || !regla.expansion?.length) {
        poner('recurrencia', regla.problema || preguntas.recurrencia);
      } else {
        fechas = regla.expansion.map(({fecha}) => ({fecha,posicion:regla.posicion}));
      }
    }
    const parejas = distribuirFechas(fechas, horarios);
    const asignadas = parejas && asociarMenciones(parejas, nombres);
    const conDuracion = asignadas && asociarDuraciones(asignadas, horarios, duraciones, parte.texto);
    if (!conDuracion) {
      poner('asociacion');
      continue;
    }

    const heredarHora = mismaHora.test(normalizar(parte.texto));
    for (const plan of conDuracion) {
      const clase = proponer(plan, anteriorParaParte, heredarHora);
      const {motivoFecha, ...fila} = clase;
      if (fila.alumnoId && fila.fecha && fila.inicio && fila.fin) {
        const clave = JSON.stringify([fila.alumnoId,fila.fecha,fila.inicio,fila.fin]);
        if (claves.has(clave)) continue;
        claves.add(clave);
      }
      clase.idLocal = fila.idLocal = `pre-${clases.length+1}`;
      clases.push(clase);
      anterior = fila;
    }
  }

  const horariosIdentidad = new Map();
  for (const c of clases) {
    if (!c.fecha || !c.inicio) continue;
    const llave = c.fecha + ' ' + c.inicio;
    const alumno = c.alumnoId || (c.textoAlumno ? normalizar(c.textoAlumno) : null);
    if (alumno && horariosIdentidad.has(llave) && horariosIdentidad.get(llave) !== alumno) poner('grupo');
    if (alumno) horariosIdentidad.set(llave, alumno);
  }
  const cantidades = cantidadesMencionadas(texto);
  if (cantidades.length > 1 || cantidad != null && cantidad !== clases.length) {
    poner('cantidad', cantidad == null ? preguntas.cantidad :
      `Pediste ${cantidad} clases. ¿Qué horario corresponde a cada una?`);
  }
  if (clases.length > MAX_CLASES) poner('cantidad', 'El borrador admite hasta 100 clases. ¿Qué horarios quieres conservar?');
  if (pendientes.some(p => p.campo === 'asociacion') ||
      cantidades.length > 1 || cantidad != null && clases.length > cantidad ||
      clases.length > MAX_CLASES) return {clases: [], pendientes};
  for (const clase of clases) verificarCampos(clase, pendientes);
  return {clases: clases.map(({motivoFecha,...clase}) => clase), pendientes};
}

module.exports = {asociar, detectarCantidad, cantidadesMencionadas};
