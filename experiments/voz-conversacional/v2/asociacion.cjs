'use strict';

const {resolverReloj} = require('./temporal.cjs');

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
const numeroCantidad = `(?:\\d{1,6}|${formatoCantidad})`;
const sustantivoCantidad = '(?:clases?|sesiones?)';
const sustantivoOpcional = `(?:\\s+${sustantivoCantidad})?`;
const establecerTotal = '(?:(?:deben?|deberian?|podrian?|pueden?) ser |(?:tienen?|tendrian?) que ser |(?:son|seran|serian|quiero|quedan) )?';
const totalAntes = new RegExp(`\\ben total\\s+${establecerTotal}(${numeroCantidad})${sustantivoOpcional}\\b`, 'g');
const totalDespues = new RegExp(`\\b(${numeroCantidad})${sustantivoOpcional}\\s+en total\\b`, 'g');
const cantidadRe = new RegExp(`\\b(${numeroCantidad})\\s+${sustantivoCantidad}\\b`, 'g');

const mismaHora = /\b(?:tambien|igual(?:es)?|(?:a )?la misma hora)\b/;
const herenciaExpresa = /\b(?:igual(?:es)?|(?:a )?la misma hora)\b/;
const separador = /\b(?:luego|despu[eé]s|a continuaci[oó]n|por [uú]ltimo|finalmente|adem[aá]s|tambi[eé]n|y\s+(?:l[ao]s?\s+)?otr[oa]s?)\b/gi;
const unoPorDia = /\b(?:un[oa] (?:por|cada) (?:dia|fecha)|respectivamente)\b/;
const cadaUnoTodos = new RegExp(
  `\\bcada (?:un[oa]|alumn[oa]) (?:en )?(?:todos los|los) (?:${numeroCantidad} )?dias\\b`,
);
const claveHorario = horario => horario.posicion.join(':');

function identidadTiempo(t) {
  return t.idEvidencia ?? t.tipo + ':' + t.posicion.join(':') + (t.fecha ? ':' + t.fecha : '');
}

function leerCantidades(texto) {
  const t = normalizar(texto).replace(/\s+/g,' ');
  const coincide = (a,b) => a.index < b.index + b[0].length && b.index < a.index + a[0].length;
  const prefijados = [...t.matchAll(totalAntes)];
  const totales = [...prefijados, ...[...t.matchAll(totalDespues)].filter(m => !prefijados.some(p => coincide(m,p)))]
    .sort((a,b) => a.index-b.index);
  const nominales = [...t.matchAll(cantidadRe)].filter(m => !totales.some(total => coincide(m,total)));
  const valor = m => valores[m[1]] ?? Number(m[1]);
  const distintos = lista => [...new Set(lista.map(valor))];
  return {nominales:distintos(nominales).filter(n => n !== 1), totales:distintos(totales)};
}

function resumirCantidades(segmentos) {
  const partes = segmentos.map(leerCantidades);
  const totales = partes.flatMap(p => p.totales);
  const hayLocal = partes.slice(1).some(p => p.nominales.length);
  const locales = hayLocal ? partes.map(p => p.nominales) : [];
  if (!hayLocal) totales.unshift(...(partes[0]?.nominales || []));
  if (totales.length && locales.length && locales.every(p => p.length === 1)) {
    totales.unshift(locales.reduce((s,p) => s+p[0],0));
  }
  return {totales:[...new Set(totales)], locales};
}

function cantidadesMencionadas(texto) {
  return typeof texto === 'string' ? resumirCantidades(texto.split(separador)).totales : [];
}

function detectarCantidad(texto) {
  const cantidades = cantidadesMencionadas(texto);
  return cantidades.length === 1 ? cantidades[0] : null;
}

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
    texto: texto.slice(desde, hasta), desde,
    menciones: menciones.filter(m => m.posicion[0] >= desde && m.posicion[0] < hasta),
    tiempos: tiempos.filter(t => t.posicion[0] >= desde && t.posicion[0] < hasta),
  });
  const marcas = [...texto.matchAll(separador)];
  const anclas = eventos.filter(e => !e.tipo || e.tipo === 'fecha');
  const relojes = tiempos.filter(t => ['hora','rango'].includes(t.tipo));
  for (const conector of texto.matchAll(/\b(?:y|e)\s+(?:(?:para|con)\s+)?/gi)) {
    const inicio = conector.index + conector[0].length;
    const ancla = anclas.find(e => e.posicion[0] >= inicio &&
      /^\s*(?:el |la |los |las )?$/i.test(texto.slice(inicio,e.posicion[0])));
    if (!ancla) continue;
    const continuacion = normalizar(texto.slice(ancla.posicion[1]));
    const herencia = continuacion.search(herenciaExpresa);
    const siguienteReloj = relojes.find(t => t.posicion[0] >= ancla.posicion[1]);
    if (herencia >= 0 && (!siguienteReloj || ancla.posicion[1] + herencia < siguienteReloj.posicion[0])) {
      marcas.push(conector);
    }
  }
  marcas.sort((a,b) => a.index-b.index);
  for (const marca of marcas) {
    if (eventos.some(e => e.posicion[0] < marca.index && marca.index < e.posicion[1])) continue;
    const ultimoReloj = relojes.findLast(t => t.posicion[0] >= desde && t.posicion[1] <= marca.index);
    const pospuesta = /^tambi[eé]n$/i.test(marca[0]) && ultimoReloj ?
      anclas.find(t => t.posicion[0] >= ultimoReloj.posicion[1] && t.posicion[1] <= marca.index) : null;
    const corte = pospuesta?.posicion[0] ?? marca.index;
    const anterior = eventos.some(e => e.posicion[0] >= desde && e.posicion[1] <= corte);
    const posterior = eventos.some(e => e.posicion[0] >= marca.index + marca[0].length) ||
      herenciaExpresa.test(normalizar(texto.slice(corte)));
    const enlazaNombres = /^(?:tambien|ademas|[ye]\s)/.test(normalizar(marca[0])) && !ultimoReloj;
    if (anterior && posterior && !enlazaNombres && corte > desde) {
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

function asociarMenciones(parejas, menciones, distribucion) {
  if (menciones.length <= 1) return parejas.map(p => ({...p, mencion: menciones[0]}));
  if (distribucion === 'cada_uno') return parejas.flatMap(p => menciones.map(mencion => ({...p,mencion})));
  if (parejas.length === menciones.length) return parejas.map((p,i) => ({...p, mencion: menciones[i]}));
  if (parejas.length === 1) return menciones.map(mencion => ({...parejas[0], mencion}));
  return null;
}

function asociarRecurrencias(recurrencias, horarios, poner) {
  const usados = new Set();
  const parejas = [];
  for (const regla of recurrencias) {
    const posicionHorario = regla.posicionHorario?.join(':');
    const horario = posicionHorario ? horarios.find(h => claveHorario(h) === posicionHorario) :
      horarios.length === 1 ? horarios[0] :
      horarios.find(h => regla.clausula && h.posicion[0] >= regla.clausula[0] && h.posicion[1] <= regla.clausula[1]);
    if (horario) usados.add(horario);
    const fechas = regla.expansion?.length && !regla.problema ? regla.expansion : [{}];
    if (!fechas[0].fecha) poner('recurrencia', regla.problema || preguntas.recurrencia);
    parejas.push(...fechas.map(({fecha}) => ({
      fecha: {fecha, posicion:regla.posicion, fuentesTiempo:[identidadTiempo(regla), ...(regla.fuentesTiempo || [])]},
      horario, regla,
    })));
  }
  parejas.sort((a,b) => (a.fecha.fecha || '').localeCompare(b.fecha.fecha || '') ||
    (a.horario?.inicio || '').localeCompare(b.horario?.inicio || '') || posiciones(a.fecha,b.fecha));
  return {parejas, libres:horarios.filter(h => !usados.has(h))};
}

function fechasSinReparto(fechas, horarios, nombres, total, texto, siguiente) {
  if (fechas.length < 2 || horarios.length !== 1 || nombres.length < 2) return false;
  const igualdad = fechas.length === nombres.length;
  const contraste = siguiente?.menciones.some(m => m.colectivo) &&
    siguiente.menciones.every(m => m.colectivo);
  if (igualdad && (total === fechas.length || contraste) || unoPorDia.test(texto)) return false;
  // En una lista intercalada, cada fecha queda unida a una mención del mismo tramo.
  const intercaladas = fechas.slice(0,-1).every((f,i) => nombres.some(n =>
    n.posicion[0] > f.posicion[0] && n.posicion[0] < fechas[i+1].posicion[0]));
  return !intercaladas;
}

function preguntaReparto(numFechas, numAlumnos) {
  if (numFechas !== numAlumnos) return '¿Cada uno todos los días o a quién corresponde cada día?';
  const dias = numFechas === 2 ? 'los dos días' : numFechas === 3 ? 'los tres días' : 'todos los días';
  return `¿Cada uno ${dias} o uno por día?`;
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
      alumnoNuevo: anterior.alumnoNuevo, motivoAlumno: anterior.motivoAlumno,
    } : {alumnoId: null, alumno: null, candidatos: []};
  }
  if (mencion.alumnoNuevo) {
    const femenino = mencion.genero === 'a';
    const {alumnoNuevo} = mencion;
    const etiqueta = (femenino ? 'la ' : 'el ') + alumnoNuevo + (femenino ? ' nueva' : ' nuevo');
    const motivoAlumno = alumnoNuevo === 'estudiante' ?
      '¿Cuál es el nombre ' + (femenino ? 'de la estudiante nueva' : 'del estudiante nuevo') + '?' :
      '¿Cómo se llama ' + etiqueta + '?';
    return {alumnoId:null, alumno:null, candidatos:[], alumnoNuevo, motivoAlumno, textoAlumno:mencion.texto};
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

function heredarPeriodo(horario, anterior) {
  if (!horario || !anterior || horario.problema || anterior.confirmaDuracion ||
      (!horario.relojInicio && !horario.relojFin)) return horario;
  const periodos = [anterior.inicio, anterior.fin].filter(Boolean).map(h => min(h) < 12*60 ? 'am' : 'pm');
  if (!periodos.length || new Set(periodos).size !== 1) return horario;
  const [periodo] = periodos;
  const inicio = horario.inicio || resolverReloj(horario.relojInicio,periodo);
  const fin = horario.fin || resolverReloj(horario.relojFin,periodo);
  if (inicio && fin && inicio >= fin) return horario;
  return {
    ...horario, inicio, fin,
    relojInicio: inicio ? undefined : horario.relojInicio,
    relojFin: fin ? undefined : horario.relojFin,
  };
}

function proponer({fecha, horario, duracion, mencion}, anterior, heredarHora) {
  const alumno = identidad(mencion, anterior);
  const fechaOpcion = fecha ? (fecha.pendiente === 'hoy_o_proxima' ? fecha.fecha : undefined) : anterior?.fechaOpcion;
  const dia = fecha ? (fecha.pendiente || fecha.problema ? null : fecha.fecha ?? null) : anterior?.fecha ?? null;
  const fuentesTiempo = fecha ?
    fecha.fuentesTiempo || [identidadTiempo(fecha), ...(fecha.fuentesTiempoAdicionales || [])] :
    anterior?.fuentesTiempo || [];
  const hayHoraNueva = Boolean(horario?.inicio || horario?.relojInicio || horario?.problema);
  const esHeredada = !hayHoraNueva && heredarHora;
  const inicio = horario?.inicio ?? (esHeredada ? anterior?.inicio ?? null : null);
  const relojInicio = horario?.relojInicio ?? (esHeredada ? anterior?.relojInicio : undefined);
  const relojFin = horario?.relojFin ?? (esHeredada && !duracion ? anterior?.relojFin : undefined);
  let fin = horario?.fin ?? (esHeredada && !relojFin && !duracion ? anterior?.fin ?? null : null);
  let duracionMin = duracion?.minutos ?? (esHeredada && !fin && !relojFin ? anterior?.duracionMin ?? null : null);
  const confirmacionPrevia = esHeredada && !horario && !duracion && anterior?.confirmaDuracion ? anterior : null;
  let problema = horario?.problema || duracion?.problema || confirmacionPrevia?.problemaHorario || null;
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
  const confirmaDuracion = Boolean(horario?.confirmaDuracion || confirmacionPrevia || duracionMin > 240);
  const finPropuesto = horario?.finPropuesto ?? confirmacionPrevia?.finPropuesto ?? fin;
  const duracionPropuesta = horario?.duracionPropuesta ?? confirmacionPrevia?.duracionPropuesta ?? duracionMin;
  if (confirmaDuracion) {
    fin = null;
    duracionMin = null;
    problema ||= 'La clase dura más de cuatro horas. ¿Confirmas esta duración?';
  }
  return {
    ...alumno, fecha: dia, inicio, fin, duracionMin, fuentesTiempo,
    ...(fecha?.conflictoFecha ? {
      conflictoFecha:true, problemaFecha:fecha.problema, fechaOpciones:fecha.fechaOpciones,
    } : {}),
    ...(relojInicio ? {relojInicio} : {}), ...(relojFin ? {relojFin} : {}),
    ...(fechaOpcion ? {fechaOpcion} : {}),
    ...(confirmaDuracion ? {confirmaDuracion, finPropuesto, duracionPropuesta} : {}),
    ...(problema ? {problemaHorario:problema} : {}),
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
  if (!clase.alumnoId) poner('alumnoId', clase.motivoAlumno ||
    (clase.candidatos.length ? preguntas.candidato : preguntas.alumnoId));
  if (!clase.fecha) {
    if (clase.motivoFecha === 'hoy_o_proxima') poner('hoy_o_proxima');
    else poner('fecha', clase.problemaFecha || (clase.motivoFecha === 'pasada' ? preguntas.pasada : preguntas.fecha));
  }
  if (clase.relojInicio || clase.relojFin) poner('ampm', clase.problemaHorario || preguntas.ampm);
  else if (!clase.inicio) poner('inicio', clase.detalle.problema || preguntas.inicio);
  if (clase.detalle.problema && clase.inicio && !clase.relojFin) poner('fin', clase.detalle.problema);
  else if (clase.inicio && !clase.fin && !clase.relojFin) poner('fin');
}

function preguntarCantidad(numeros) {
  return '¿Quieres ' + new Intl.ListFormat('es',{type:'disjunction'}).format(numeros.map(String)) + ' clases en total?';
}

function asociar({menciones = [], tiempos = [], cantidad = null, previo = null} = {}) {
  const texto = typeof previo?.texto === 'string' ? previo.texto : '';
  // «también» y «el mismo lunes / el mismo día» heredan el período (tarde o
  // noche) de la clase anterior cuando la hora nueva no lo dice.
  const marcasTambien = [...texto.matchAll(/\b(?:tambi[eé]n|el mism[oa] (?:d[ií]a|fecha|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo))\b/gi)]
    .map(m => m.index);
  const partes = dividir(texto, menciones, tiempos);
  const {totales, locales} = resumirCantidades(partes.map(p => p.texto));
  const total = totales.length === 1 ? totales[0] : totales.length ? null : cantidad;
  const pendientes = [];
  const poner = (campo, motivo = preguntas[campo]) => {
    if (!pendientes.some(p => p.campo === campo)) pendientes.push({campo,motivo});
  };
  const clases = [];
  const claves = new Map();
  const mencionados = new Map();
  let anterior = previo?.clase ?? null;
  for (const [indice, parte] of partes.entries()) {
    const cantidadAntes = clases.length;
    let nombres = parte.menciones.filter(m => !m.colectivo).sort(posiciones);
    const colectivo = parte.menciones.find(m => m.colectivo);
    if (!nombres.length && colectivo && mencionados.size) {
      const esPareja = /^(?:amb[oa]s|l[oa]s dos)$/.test(normalizar(colectivo.texto));
      if (esPareja && mencionados.size !== 2) poner('asociacion', '¿A qué dos alumnos te refieres?');
      else nombres = [...mencionados.values()];
    }
    for (const mencionado of nombres) {
      const clave = mencionado.exacto ? mencionado.candidatos[0].id :
        mencionado.alumnoNuevo ? 'nuevo:' + mencionado.posicion.join(':') : normalizar(mencionado.texto);
      mencionados.set(clave, mencionado);
    }
    const tiempos = parte.tiempos.slice().sort(posiciones);
    const recurrencias = tiempos.filter(t => t.tipo === 'recurrencia');
    const fechas = tiempos.filter(t => t.tipo === 'fecha');
    const horarios = tiempos.filter(t => t.tipo === 'hora' || t.tipo === 'rango');
    const duraciones = tiempos.filter(t => t.tipo === 'duracion');
    const textoParte = normalizar(parte.texto);
    const distribucion = previo?.distribucion ||
      (unoPorDia.test(textoParte) ? 'uno_por_dia' : cadaUnoTodos.test(textoParte) ? 'cada_uno' : null);
    if (!recurrencias.length && !distribucion && fechasSinReparto(fechas,horarios,nombres,total,textoParte,partes[indice+1])) {
      poner('asociacion', preguntaReparto(fechas.length,nombres.length));
      continue;
    }
    const repetidas = asociarRecurrencias(recurrencias, horarios, poner);
    const horariosSueltos = repetidas.libres.length ? repetidas.libres : horarios.length === 1 ? horarios : [];
    const sueltas = !recurrencias.length || fechas.length || repetidas.libres.length ?
      distribuirFechas(fechas,horariosSueltos) : [];
    const parejas = sueltas && [...repetidas.parejas,...sueltas];
    if (parejas && (parejas.length > MAX_CLASES ||
        distribucion === 'cada_uno' && parejas.length * nombres.length > MAX_CLASES)) {
      poner('cantidad', 'El borrador admite hasta 100 clases. ¿Qué horarios quieres conservar?');
      continue;
    }
    const asignadas = parejas && asociarMenciones(parejas,nombres,distribucion);
    const conDuracion = asignadas && asociarDuraciones(asignadas,horarios,duraciones,parte.texto);
    if (!conDuracion) {
      poner('asociacion');
      continue;
    }

    const anteriorParte = anterior;
    const heredarHora = mismaHora.test(textoParte);
    for (const [i, plan] of conDuracion.entries()) {
      const limiteInferior = conDuracion[i-1]?.horario?.posicion[1] ?? parte.desde ?? 0;
      const limiteSuperior = conDuracion[i+1]?.horario?.posicion[0] ?? (parte.desde ?? 0) + parte.texto.length;
      const diceTambien = marcasTambien.some(p => p >= limiteInferior && p < limiteSuperior);
      const horario = diceTambien ? heredarPeriodo(plan.horario,anterior) : plan.horario;
      const clase = proponer({...plan,horario}, anteriorParte, heredarHora);
      const {motivoFecha, ...fila} = clase;
      if (fila.alumnoId && fila.fecha && fila.inicio && fila.fin) {
        const clave = JSON.stringify([fila.alumnoId,fila.fecha,fila.inicio,fila.fin]);
        const duplicada = claves.get(clave);
        if (duplicada) {
          duplicada.fuentesTiempo = [...new Set([...duplicada.fuentesTiempo,...fila.fuentesTiempo])];
          continue;
        }
        claves.set(clave,clase);
      }
      clase.idLocal = fila.idLocal = `pre-${clases.length+1}`;
      clases.push(clase);
      anterior = fila;
    }
    const localesParte = locales[indice] || [];
    if (localesParte.length > 1) poner('cantidad', preguntarCantidad(localesParte));
    else if (localesParte.length && clases.length - cantidadAntes !== localesParte[0]) {
      poner('cantidad', `En ese tramo pediste ${localesParte[0]} clases. ¿Qué horarios quieres conservar o añadir?`);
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
  if (totales.length > 1) {
    const i = pendientes.findIndex(p => p.campo === 'cantidad');
    if (i >= 0) pendientes.splice(i,1);
    poner('cantidad', preguntarCantidad(totales));
  } else if (total != null && total !== clases.length) {
    poner('cantidad', `Pediste ${total} clases. ¿Qué horario corresponde a cada una?`);
  }
  if (clases.length > MAX_CLASES) poner('cantidad', 'El borrador admite hasta 100 clases. ¿Qué horarios quieres conservar?');
  if (pendientes.some(p => p.campo === 'asociacion') ||
      total != null && clases.length > total ||
      clases.length > MAX_CLASES) return {clases: [], pendientes};
  for (const clase of clases) verificarCampos(clase, pendientes);
  return {clases: clases.map(({motivoFecha,...clase}) => clase), pendientes};
}

module.exports = {asociar, detectarCantidad, cantidadesMencionadas, identidadTiempo};
