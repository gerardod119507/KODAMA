'use strict';

const temporal = require('./temporal.cjs');
const {clasificar} = require('./nlu.cjs');
const {buscarAlumnos} = require('./alumnos.cjs');
const {asociar, detectarCantidad, cantidadesMencionadas, identidadTiempo} = require('./asociacion.cjs');
const {expandirRecurrencia} = require('./recurrencia.cjs');
const {normalizarDictado} = require('./normalizar.cjs');
const {crearVotantes} = require('./votantes.cjs');
const {ensamblar} = require('./ensamblador.cjs');

const ZONA = 'America/La_Paz';
const MAX_CLASES = 100;
const MAX_TEXTO = 12000;
const UMBRAL_DURACION = 4 * 60;
const preguntas = {
  alumnoId: '¿Para qué alumno es la clase?',
  fecha: '¿En qué fecha será la clase?',
  hoy_o_proxima: '¿Hoy o el de la próxima semana?',
  inicio: '¿A qué hora empieza la clase?',
  ampm: '¿Es por la mañana o por la tarde/noche?',
  fin: '¿A qué hora termina o cuánto dura la clase?',
  grupo: '¿Es una clase grupal o hay un error?',
  recurrencia: '¿Durante cuántas semanas se repiten las clases?',
  cantidad: '¿Cuántas clases quieres en total?',
  asociacion: '¿Qué horario corresponde a cada alumno y fecha?',
};
const informativas = new Set(['saludo', 'ayuda', 'consultar', 'despedida']);
const estructurales = new Set(['recurrencia', 'cantidad', 'asociacion', 'rango']);
const ordinales = ['primer', 'segund', 'tercer', 'cuart', 'quint', 'sext', 'septim', 'octav', 'noven', 'decim'];
const normal = texto => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const copia = valor => JSON.parse(JSON.stringify(valor));
const identificacion = c => ({id: c.id, nombre: c.nombre});
const pregunta = (campo, claseId, motivo = preguntas[campo]) => ({
  campo, motivo, ...(claseId ? {claseId} : {}),
});

function indiceDicho(texto, longitud) {
  const frase = normal(texto);
  const numero = /\b(?:clase|opcion|numero)\s+(\d{1,3})\b/.exec(frase);
  if (numero) return Number(numero[1]) - 1;
  const ordinal = ordinales.findIndex(o => new RegExp('\\b' + o + '(?:o|a)?\\b').test(frase));
  if (ordinal >= 0) return ordinal;
  if (/\bultim[ao]\b/.test(frase)) return longitud - 1;
  return null;
}

function completarFin(c) {
  if (c.inicio && c.duracionMin && !c.relojFin && !c.fin) {
    const fin = temporal.min(c.inicio) + c.duracionMin;
    if (fin < 1440) c.fin = temporal.hhmm(fin);
  }
  if (c.inicio && c.fin && c.inicio < c.fin && !c.duracionMin) {
    c.duracionMin = temporal.min(c.fin) - temporal.min(c.inicio);
  }
}

function limpiarConfirmacionDuracion(c) {
  delete c.confirmaDuracion;
  delete c.finPropuesto;
  delete c.duracionPropuesta;
  delete c.problemaHorario;
}

function reservarDuracionLarga(c) {
  if (!c.inicio || !c.fin) return;
  const minutos = temporal.min(c.fin) - temporal.min(c.inicio);
  if (minutos <= UMBRAL_DURACION || (c.duracionMin && c.duracionMin !== minutos)) return;
  c.confirmaDuracion = true;
  c.finPropuesto = c.fin;
  c.duracionPropuesta = minutos;
  c.fin = null;
  c.duracionMin = null;
}

function motivoFin(c) {
  if (c.confirmaDuracion && c.inicio && c.finPropuesto) {
    return 'La clase duraría más de cuatro horas, de ' + c.inicio + ' a ' + c.finPropuesto +
      '. ¿Confirmas esa duración?';
  }
  return c.problemaHorario || preguntas.fin;
}

function respuestaDuracion(texto) {
  const frase = normal(texto).replace(/[¡!¿?.]/g, '').trim();
  if (/^(?:si(?:,? (?:por favor|confirmo))?|confirmo (?:esa|la) duracion)$/.test(frase)) return 'si';
  if (/^no(?:,? gracias| confirmo)?$/.test(frase)) return 'no';
  return null;
}

function distribucionDicha(frase) {
  if (/^(?:uno|una) por (?:cada )?dia[.!?]*$/.test(frase)) return 'uno_por_dia';
  if (/^(?:cada un[ao] (?:los |las )?(?:todos |todas )?(?:tres |dos )?dias|todos (?:los dias )?para cada un[ao])[.!?]*$/.test(frase)) return 'cada_uno';
  return null;
}

function filaPublica(c, pendientes) {
  const datos = {
    idLocal: c.idLocal,
    alumnoId: c.alumnoId || null,
    alumno: c.alumno || null,
    fecha: c.fecha || null,
    inicio: c.inicio || null,
    fin: c.fin || null,
    duracionMin: c.duracionMin || null,
    candidatos: (c.candidatos || []).map(identificacion),
  };
  const campos = ['alumnoId', 'fecha', 'inicio', 'fin', 'duracionMin'];
  const procedencia = Object.fromEntries(campos.map(campo => [
    campo, !datos[campo] ? 'pendiente' : campo === 'duracionMin' ? 'derivada' : 'no_expuesta',
  ]));
  return {
    ...datos, procedencia,
    detalle: {
      horaPendiente: Boolean(c.relojInicio),
      rangoPendiente: Boolean(c.relojFin || !c.fin),
      problema: pendientes.find(p => p.claseId === c.idLocal)?.motivo || null,
    },
  };
}

function fusionarDuplicadas(borrador) {
  const porHorario = new Map();
  const claveDe = c => JSON.stringify([c.alumnoId || null, c.fecha, c.inicio]);
  const gruposConfirmados = new Set(borrador.filas.filter(c => c.grupoConfirmado)
    .map(claveDe));
  const duplicadas = new Map();
  borrador.filas = borrador.filas.filter(c => {
    if (!c.fecha || !c.inicio) return true;
    const clave = claveDe(c);
    if (gruposConfirmados.has(clave)) return true;
    const anterior = porHorario.get(clave);
    if (!anterior) {
      porHorario.set(clave, c);
      return true;
    }
    duplicadas.set(c.idLocal, anterior.idLocal);
    anterior.fuentesTiempo = [...new Set([...(anterior.fuentesTiempo || []), ...(c.fuentesTiempo || [])])];
    const candidatos = [...(anterior.candidatos || []), ...(c.candidatos || [])];
    anterior.candidatos = [...new Map(candidatos.map(a => [a.id, a])).values()].slice(0, 3);
    if (anterior.fin && c.fin && anterior.fin !== c.fin) {
      anterior.fin = null;
      anterior.duracionMin = null;
      anterior.problemaHorario = 'Mencionaste dos horas de fin para esa clase. ¿Cuál corresponde?';
    }
    return false;
  });
  for (const p of borrador.estructura) {
    if (duplicadas.has(p.claseId)) p.claseId = duplicadas.get(p.claseId);
  }
}

function contieneFecha(alcance, fecha) {
  if (alcance.mes) return fecha.startsWith(alcance.mes + '-');
  if (alcance.anio) return fecha.startsWith(alcance.anio + '-');
  return alcance.desde <= fecha && fecha <= alcance.hasta;
}

function preguntaDeCobertura({literal, faltantes}) {
  return pregunta('cobertura_temporal', null, 'Mencionaste «' + literal + '». ' + (faltantes.length
    ? '¿Qué clase va en esa fecha, ' + faltantes[0] + '?'
    : '¿Qué clases van en ese período?'));
}

function comprobarCobertura(tiempos, filas) {
  const pendientes = [];
  for (const t of tiempos) {
    if (t.tipo !== 'fecha' && t.tipo !== 'recurrencia') continue;
    const id = identidadTiempo(t);
    const asociadas = filas.filter(c => c.fuentesTiempo?.includes(id));
    if (t.conflictoFecha) {
      if (!asociadas.some(c => c.conflictoFecha)) pendientes.push(pregunta('fecha', null, t.problema));
      continue;
    }
    if (t.tipo === 'fecha' && (t.pendiente || t.problema) && !asociadas.length && !t.cobertura?.length) {
      const campo = t.pendiente === 'hoy_o_proxima' ? 'hoy_o_proxima' : 'fecha';
      pendientes.push(pregunta(campo, null, t.problema || undefined));
      continue;
    }
    const representadas = new Set(asociadas.map(c => c.fecha).filter(Boolean));
    if (t.tipo === 'fecha' && t.problema) {
      for (const c of asociadas) if (!c.fecha) c.problemaFecha ||= t.problema;
    }
    const fechas = t.tipo === 'fecha'
      ? !t.pendiente && !t.problema && t.fecha ? [t.fecha] : []
      : (t.expansion || []).map(f => f.fecha);
    const faltantes = fechas.filter(fecha => !representadas.has(fecha));
    const alcances = t.cobertura || [];
    for (const alcance of alcances) {
      const contiene = fecha => contieneFecha(alcance, fecha);
      const fechasFaltantes = faltantes.filter(contiene);
      if (fechasFaltantes.length || ![...representadas].some(contiene)) {
        pendientes.push({literal: alcance.literal, faltantes: fechasFaltantes, alcance});
      }
    }
    if (!alcances.length && faltantes.length) {
      pendientes.push({literal: t.texto || faltantes[0], faltantes});
    }
  }
  return pendientes;
}

function resolverCobertura(pendientes, fechas) {
  const dichas = new Set(fechas.filter(Boolean));
  return (pendientes || []).flatMap(p => {
    if (!p.literal) return [p];
    if (p.faltantes.length) {
      const faltantes = p.faltantes.filter(fecha => !dichas.has(fecha));
      return faltantes.length ? [{...p, faltantes}] : [];
    }
    return p.alcance && [...dichas].some(fecha => contieneFecha(p.alcance, fecha)) ? [] : [p];
  });
}

function revisar(borrador, referencia) {
  const {filas, estructura} = borrador;
  const pendientes = estructura.slice();
  for (let i = 0; i < filas.length; i++) {
    const c = filas[i];
    const id = c.idLocal;
    if (filas.slice(0, i).some(a => a.alumnoId && c.alumnoId && a.alumnoId !== c.alumnoId &&
        a.fecha && a.fecha === c.fecha && a.inicio && a.inicio === c.inicio) && !pendientes.some(p => p.campo === 'grupo')) {
      pendientes.push(pregunta('grupo', id));
    }
  }
  for (const c of filas) {
    const id = c.idLocal;
    if (!c.alumnoId) pendientes.push(pregunta('alumnoId', id,
      c.motivoAlumno || (c.candidatos?.length ? '¿Cuál de los alumnos sugeridos quieres?' : preguntas.alumnoId)));
    if (!c.fecha || c.fecha < referencia.hoy) {
      pendientes.push(pregunta(c.fechaOpcion ? 'hoy_o_proxima' : 'fecha', id, c.problemaFecha || undefined));
    }
    if (c.relojInicio || c.relojFin) pendientes.push(pregunta('ampm', id, c.problemaHorario || preguntas.ampm));
    if (!c.inicio && !c.relojInicio) pendientes.push(pregunta('inicio', id));
    if (c.fecha === referencia.hoy && c.inicio && c.inicio <= referencia.hora) {
      pendientes.push(pregunta('inicio', id, 'Ese horario ya pasó hoy. ¿A qué hora futura quieres agendar?'));
    }
    if (!c.fin && !c.relojFin) pendientes.push(pregunta('fin', id, motivoFin(c)));
    if (c.inicio && c.fin && (c.inicio >= c.fin ||
        (c.duracionMin && temporal.min(c.fin) - temporal.min(c.inicio) !== c.duracionMin))) {
      pendientes.push(pregunta('fin', id, '¿A qué hora termina? El fin debe ser posterior al inicio y coincidir con la duración.'));
    }
  }
  return pendientes.concat((borrador.coberturaPendiente || []).map(p => p.literal ? preguntaDeCobertura(p) : p));
}

function salida(intencion, borrador, referencia, respuesta, extra = [], bloquea = false) {
  if (borrador && !bloquea) fusionarDuplicadas(borrador);
  const pendientesBorrador = borrador ? revisar(borrador, referencia) : [];
  const pendientes = bloquea ? extra : [...extra, ...pendientesBorrador];
  const clases = (borrador?.filas || []).map(c => filaPublica(c, pendientesBorrador));
  const completo = Boolean(clases.length && !pendientes.length);
  const mensaje = respuesta || (clases.length === 1 ? '1 clase propuesta.' :
    clases.length > 1 ? clases.length + ' clases propuestas.' : 'Todavía no hay clases propuestas.');
  const estado = borrador ? {
    version: 1, borrador, ids: clases.map(c => c.idLocal), secuencia: borrador.secuencia,
    completo, respuesta: mensaje,
  } : null;
  return {
    version: 1, intencion, clases, pendientes, avisos: borrador?.avisos || [],
    listoParaValidar: !bloquea && completo, respuestaOrientativa: mensaje, estado,
  };
}

function prepararTiempos(tiempos, contexto, ajustes) {
  const horarios = tiempos.filter(t => t.tipo === 'hora' || t.tipo === 'rango');
  return tiempos.map(tiempo => {
    if (tiempo.tipo !== 'recurrencia') return tiempo;
    const rec = {...tiempo};
    const nuevaRegla = ajustes[rec.posicion[0]];
    if (nuevaRegla) {
      rec.regla = nuevaRegla;
      delete rec.pendiente;
      delete rec.problema;
    }
    if (rec.regla && !rec.pendiente && !rec.problema) {
      const horario = rec.posicionHorario
        ? horarios.find(h => h.posicion[0] === rec.posicionHorario[0] && h.posicion[1] === rec.posicionHorario[1])
        : rec.clausula
        ? horarios.find(h => h.posicion[0] >= rec.clausula[0] && h.posicion[0] < rec.clausula[1])
        : horarios[0];
      try {
        rec.expansion = expandirRecurrencia(rec.regla, {...contexto, inicio: horario?.inicio});
      } catch (error) {
        rec.problema = error.message;
      }
    }
    return rec;
  });
}

function integrar(nuevas, pendientes, secuencia) {
  const ids = new Map();
  const filas = nuevas.map(c => {
    const idLocal = 'clase-' + (++secuencia);
    ids.set(c.idLocal, idLocal);
    const fila = {...c, idLocal};
    reservarDuracionLarga(fila);
    return fila;
  });
  return {
    filas, secuencia,
    estructura: pendientes.filter(p => estructurales.has(p.campo) || p.campo === 'grupo')
      .map(p => p.claseId ? {...p, claseId: ids.get(p.claseId)} : p),
  };
}

function extraer(texto, catalogo, contexto) {
  const tiempos = temporal.extraerTiempos(texto, contexto);
  return {tiempos, menciones: buscarAlumnos(texto, catalogo, tiempos)};
}

function preparar(texto, catalogo, contexto, previo, ajustes = {}, evidencia = extraer(texto, catalogo, contexto), distribucion) {
  const tiempos = prepararTiempos(evidencia.tiempos, contexto, ajustes);
  const {menciones} = evidencia;
  const cantidades = cantidadesMencionadas(texto);
  const cantidad = detectarCantidad(texto);
  const {clases, pendientes} = asociar({menciones, tiempos, cantidad, previo: {texto, clase: previo?.clase || null, distribucion}});
  const b = integrar(clases, pendientes, previo?.secuencia || 0);
  fusionarDuplicadas(b);
  b.coberturaPendiente = comprobarCobertura(tiempos, b.filas);
  b.avisos = [...new Set(tiempos.flatMap(t => t.aviso ? [t.aviso] : []))];
  b.texto = texto;
  b.cantidad = cantidad;
  b.ajustesRegla = ajustes;
  b.reglasPendientes = tiempos.filter(t => t.tipo === 'recurrencia' && t.regla && !t.expansion?.length)
    .map(t => ({posicion: t.posicion[0], regla: t.regla}));
  if (cantidades.length > 1 && !b.estructura.some(p => p.campo === 'cantidad')) {
    b.estructura.unshift(pregunta('cantidad'));
  }
  if (b.filas.length > MAX_CLASES) {
    b.filas.length = MAX_CLASES;
    b.estructura.unshift(pregunta('cantidad', null, 'El límite es de 100 clases. ¿Qué parte quieres preparar?'));
  }
  return b;
}

// Ronda 3: si las reglas viejas no llegan a una propuesta completa, prueba el
// ensamblador nuevo (etiquetador + reglas generales). Solo lo usa si propone
// algo completo que además pasa la misma revisión; si duda, queda lo viejo
// con su pregunta.
function conEnsamblador(b, texto, catalogo, contexto, votantes = {}) {
  const referencia = temporal.referencia(contexto.ahora);
  if (!revisar(b, referencia).length) return b;
  const nuevo = ensamblar(texto, {catalogo, ahora: contexto.ahora, referencia, votoAlumno: votantes.alumno});
  if (!nuevo.ok || !nuevo.clases.length) return b;
  const candidato = integrar(nuevo.clases.map((c, i) => ({...c, idLocal: 'n' + i, candidatos: [], fuentesTiempo: []})),
    [], b.secuencia - b.filas.length);
  Object.assign(candidato, {coberturaPendiente: [], avisos: nuevo.avisos, texto, cantidad: b.cantidad,
    ajustesRegla: {}, reglasPendientes: [], ensamblador: true});
  fusionarDuplicadas(candidato);
  // Votante de horas (opcional): si no encuentra en el dictado la hora de inicio
  // de alguna clase, no se usa la propuesta nueva.
  if (votantes.tiempo) {
    const horas = new Set(votantes.tiempo(texto, contexto.ahora));
    if (candidato.filas.some(c => c.inicio && !horas.has(c.inicio))) return b;
  }
  const nuevas = revisar(candidato, referencia);
  if (!nuevas.length) return candidato;
  // Propuesta parcial (solo falta el fin): se usa si pregunta menos que la vieja
  // y nada que la vieja no preguntara.
  const viejas = revisar(b, referencia);
  const camposViejos = new Set(viejas.map(p => p.campo));
  const usar = nuevo.parcial && nuevas.every(p => camposViejos.has(p.campo)) && nuevas.length <= viejas.length;
  return usar ? candidato : b;
}

function corregirFecha(c, fecha, texto) {
  const frase = normal(texto);
  if (c.fechaOpcion && /^(?:(?:el de )?la (?:proxima|siguiente) semana|el proximo)\b/.test(frase)) {
    c.fecha = temporal.sumar(c.fechaOpcion, 7);
    c.fechaOpcion = null;
    return true;
  }
  if (fecha) {
    c.fecha = fecha.pendiente || fecha.problema ? null : fecha.fecha || null;
    c.fechaOpcion = fecha.pendiente === 'hoy_o_proxima' ? fecha.fecha : null;
    c.conflictoFecha = Boolean(fecha.conflictoFecha);
    c.problemaFecha = fecha.problema || null;
    return true;
  }
  return false;
}

function corregirHorario(c, horario, duracion, periodo, conservarPeriodo) {
  let cambio = false;
  if (horario?.inicio || horario?.relojInicio) {
    const anclarPeriodo = conservarPeriodo && !periodo && !horario.fin && !horario.relojFin &&
      temporal.validTime(c.inicio);
    const periodoAnterior = anclarPeriodo ? (temporal.min(c.inicio) < 720 ? 'am' : 'pm') : null;
    const inicio = horario.inicio || (periodoAnterior && temporal.resolverReloj(horario.relojInicio, periodoAnterior));
    if (c.inicio && c.duracionMin) c.fin = null;
    c.inicio = inicio || null;
    c.relojInicio = c.inicio ? null : horario.relojInicio || null;
    cambio = true;
  }
  if (horario?.fin || horario?.relojFin) {
    c.fin = horario.fin || null;
    c.relojFin = horario.relojFin || null;
    c.duracionMin = null;
    cambio = true;
  }
  if (periodo && !horario && (c.relojInicio || c.relojFin)) {
    if (c.relojInicio) {
      c.inicio = temporal.resolverReloj(c.relojInicio, periodo);
      if (c.inicio) c.relojInicio = null;
    }
    if (c.relojFin) {
      c.fin = temporal.resolverReloj(c.relojFin, periodo);
      if (c.fin) c.relojFin = null;
    }
    cambio = true;
  }
  if (duracion?.minutos > 0) {
    c.duracionMin = duracion.minutos;
    if (!horario?.fin && !horario?.relojFin) {
      c.relojFin = null;
      c.fin = null;
    }
    cambio = true;
  }
  if (cambio) {
    if (c.inicio && !c.fin && !c.relojFin && !c.duracionMin) {
      c.duracionMin = c.duracionPropuesta || null;
    }
    limpiarConfirmacionDuracion(c);
    if (horario?.confirmaDuracion && c.relojFin) {
      c.confirmaDuracion = true;
      c.finPropuesto = horario.finPropuesto;
      c.problemaHorario = horario.problema;
    }
    completarFin(c);
    reservarDuracionLarga(c);
  }
  return cambio;
}

function modificar(texto, b, catalogo, contexto, intencion, referencia, evidencia) {
  const frase = normal(texto);
  const pendiente = revisar(b, referencia)[0];
  if (pendiente?.campo === 'recurrencia' && b.reglasPendientes?.length && intencion === 'aclarar') {
    const primera = b.reglasPendientes[0];
    const regla = temporal.completarRegla(primera.regla, texto, contexto);
    const ajustes = {...b.ajustesRegla, [primera.posicion]: regla};
    if (regla) return reconciliar(preparar(b.texto, catalogo, contexto, b, ajustes), b);
  }
  const decision = pendiente?.campo === 'fin' && intencion === 'aclarar' ? respuestaDuracion(texto) : null;
  if (decision) {
    const c = b.filas.find(fila => fila.idLocal === pendiente.claseId);
    if (c?.confirmaDuracion && c.inicio && c.finPropuesto && !c.relojFin) {
      if (decision === 'si') {
        c.fin = c.finPropuesto;
        c.duracionMin = temporal.min(c.fin) - temporal.min(c.inicio);
      }
      limpiarConfirmacionDuracion(c);
      return b;
    }
  }
  const indice = indiceDicho(texto, b.filas.length);
  if (intencion === 'retirar') {
    const elegido = indice ?? (b.filas.length === 1 ? 0 : -1);
    if (!b.filas[elegido]) return null;
    b.filas.splice(elegido, 1);
    b.cantidad = null;
    b.estructura = b.estructura.filter(p => !['cantidad', 'grupo'].includes(p.campo));
    return b;
  }
  if (pendiente?.campo === 'asociacion' || pendiente?.campo === 'cantidad') {
    const distribucion = distribucionDicha(frase);
    if (distribucion) return reconciliar(preparar(b.texto, catalogo, contexto, b, b.ajustesRegla, undefined, distribucion), b);
    const lista = preguntaDeLista(texto, b, catalogo, contexto);
    if (lista) return lista;
  }
  const {tiempos} = evidencia;
  const menciones = evidencia.menciones.filter(m => !m.colectivo);
  const fecha = tiempos.find(t => t.tipo === 'fecha');
  const horario = tiempos.find(t => t.tipo === 'hora' || t.tipo === 'rango');
  const duracion = tiempos.find(t => t.tipo === 'duracion');
  const periodo = temporal.periodoDe(texto);
  const colectiva = /\b(?:tod[ao]s|ambos|ambas|cada un[ao]|los dos)\b/.test(frase);
  const eligeSugerido = intencion === 'aclarar' && pendiente?.campo === 'alumnoId' && !horario && !fecha && !duracion;
  const filaPendiente = b.filas.find(c => c.idLocal === pendiente?.claseId);
  const fila = !eligeSugerido && indice !== null ? b.filas[indice] : filaPendiente || (b.filas.length === 1 ? b.filas[0] : null);
  const filas = colectiva ? b.filas : fila ? [fila] : [];
  let cambio = false;
  for (const c of filas) {
    const candidato = menciones.find(m => m.exacto && m.candidatos.length === 1)?.candidatos[0] ||
      (eligeSugerido && indice !== null ? c.candidatos?.[indice] : null);
    if (candidato && (eligeSugerido || intencion === 'corregir')) {
      c.alumnoId = candidato.id;
      c.alumno = candidato.nombre;
      c.candidatos = [];
      c.grupoConfirmado = false;
      cambio = true;
    }
    const fechaCambiada = corregirFecha(c, fecha, texto);
    const horarioCambiado = corregirHorario(c, horario, duracion, periodo, intencion === 'corregir');
    if (fechaCambiada || horarioCambiado) {
      c.grupoConfirmado = false;
      cambio = true;
    }
    if (fechaCambiada && c.fecha) b.coberturaPendiente = resolverCobertura(b.coberturaPendiente, [c.fecha]);
  }
  if (!cambio) return null;
  b.estructura = b.estructura.filter(p => !(p.campo === 'grupo' || p.campo === 'rango' && filas.some(c => p.claseId === c.idLocal)));
  return b;
}

function reconciliar(ajuste, previo) {
  // Si la regla conserva una fila en la misma fecha y horario, conserva su ID.
  for (const c of ajuste.filas) {
    const coincidencias = previo.filas.filter(a => a.fecha && a.fecha === c.fecha &&
      a.inicio === c.inicio && a.alumnoId === c.alumnoId);
    if (coincidencias.length !== 1) continue;
    const anterior = coincidencias[0].idLocal;
    for (const p of ajuste.estructura) if (p.claseId === c.idLocal) p.claseId = anterior;
    c.idLocal = anterior;
  }
  return ajuste;
}

function preguntaDeLista(texto, b, catalogo, contexto) {
  const lista = /^(?:los |las )?(alumnos|fechas|horarios)\b/i.exec(texto);
  if (!lista || !b.texto) return null;
  const clase = lista[1].toLowerCase();
  const {tiempos, menciones} = extraer(b.texto, catalogo, contexto);
  const omitir = clase === 'alumnos' ? menciones :
    tiempos.filter(t =>
      clase === 'fechas' ? t.tipo === 'fecha' : t.tipo === 'hora' || t.tipo === 'rango');
  let original = b.texto;
  for (const item of omitir.slice().reverse()) {
    const [i, j] = item.posicion;
    original = original.slice(0, i) + ' '.repeat(j - i) + original.slice(j);
  }
  return reconciliar(preparar(original + ' ' + texto.slice(lista[0].length), catalogo, contexto, b, b.ajustesRegla), b);
}

function leerBorrador(estado) {
  const b = estado?.borrador;
  if (estado?.version !== 1 || !Array.isArray(b?.filas) || b.filas.length > MAX_CLASES ||
      !Array.isArray(b.estructura) || !Number.isSafeInteger(b.secuencia)) return null;
  return copia(b);
}

// votantes (opcional, para el laboratorio de combinaciones): alumno(texto, candidatos)
// elige un alumno cuando las reglas dudan; tiempo(texto, ahora) da las horas de
// inicio que encuentra; intencion(texto) confirma que se pide agendar.
function crearLenguaje({catalogo, combinacion, votantes = combinacion ? crearVotantes(combinacion) : {}, conEtiquetador = true} = {}) {
  if (!Array.isArray(catalogo)) throw Error('catalogo_invalido');
  const activos = catalogo.map(identificacion);

  async function interpretar(entrada, estadoAnterior = null) {
    const ahora = entrada?.ahora;
    const texto = typeof entrada?.texto === 'string' ? normalizarDictado(entrada.texto, ahora) : '';
    const previo = leerBorrador(estadoAnterior);
    const referenciaValida = ahora instanceof Date && Number.isFinite(ahora.getTime());
    const referencia = referenciaValida ? temporal.referencia(ahora) : {};
    const responder = (i, b = previo, mensaje, extra, bloquea) => {
      const r = salida(i, b, referencia, mensaje, extra, bloquea);
      if (bloquea && previo && b === previo) r.estado = copia(estadoAnterior);
      return r;
    };
    if (!texto || !referenciaValida || entrada.zonaHoraria !== ZONA) {
      return responder('entrada_invalida', previo, 'Escribe una instrucción para la zona de La Paz.', [], true);
    }
    if (texto.length > MAX_TEXTO) {
      return responder('limite', previo, 'Divide la instrucción en partes de hasta 12.000 caracteres.', [], true);
    }
    const contexto = {ahora, zona: ZONA};
    const evidencia = extraer(texto, activos, contexto);
    const {menciones, tiempos} = evidencia;
    const fechas = tiempos.filter(t => t.tipo === 'fecha' || t.tipo === 'recurrencia');
    const horarios = tiempos.filter(t => t.tipo === 'hora' || t.tipo === 'rango');
    const pred = await clasificar(texto, {
      hayBorrador: Boolean(previo),
      tieneAlumno: menciones.some(m => !m.colectivo && (m.exacto || m.candidatos[0]?.puntaje >= 0.3)),
      tieneHorario: fechas.length > 0 && (horarios.length > 0 || tiempos.some(t => t.tipo === 'duracion' && t.minutos > 0)),
      tieneOrdenMultiple: fechas.length > 1 && (horarios.length > 1 || menciones.filter(m => !m.colectivo).length > 1),
    });
    const frase = normal(texto);
    const pendiente = previo && revisar(previo, referencia)[0];
    const filaPendiente = pendiente?.campo === 'fin' && previo.filas.find(c => c.idLocal === pendiente.claseId);
    const decideDuracion = filaPendiente?.confirmaDuracion && filaPendiente.finPropuesto && respuestaDuracion(texto);
    if (pendiente?.campo === 'grupo' &&
        /^(?:si[ ,]+)?(?:es una|es|confirmo (?:la|que es una)) clase grupal[.!?]*$/.test(frase)) {
      const fila = previo.filas.find(c => c.idLocal === pendiente.claseId) ||
        previo.filas.find(c => c.fecha && c.inicio &&
          previo.filas.some(a => a !== c && a.fecha === c.fecha && a.inicio === c.inicio));
      for (const c of previo.filas) {
        if (fila?.fecha && c.fecha === fila.fecha && c.inicio === fila.inicio) c.grupoConfirmado = true;
      }
      return responder('aclarar', previo, 'Entendido. La revisión de horarios grupales sigue pendiente.');
    }
    const decideDistribucion = pendiente?.campo === 'asociacion' && distribucionDicha(frase);
    const respondeFecha = pendiente?.campo === 'fecha' && pred.intencion === 'desconocida' &&
      pred.confianza < 1 && fechas.some(t => t.tipo === 'fecha' && t.fecha);
    const intencion = decideDuracion || decideDistribucion || respondeFecha ? 'aclarar' : pred.intencion;
    if (intencion === 'cancelar') return responder(intencion, null, 'Se descartó el borrador.');
    if (intencion === 'fuera_de_alcance') {
      return responder(intencion, previo, 'El laboratorio prepara simulaciones de clases.', [], true);
    }
    if (intencion === 'confirmar') {
      return responder(intencion, previo, previo ? 'Revisaré la agenda para confirmar la simulación.' : '¿Qué clase quieres preparar?');
    }
    if (informativas.has(intencion)) return responder(intencion, previo, '', [], true);
    if (/\b(?:a las?|hasta las?|el|fecha|horario)\s+[^;]{1,60}\s+o\s+(?:a las?|a la|el|las|la)\b/.test(frase)) {
      const motivo = '¿Cuál de esas opciones quieres usar?';
      return responder('alternativa', previo, motivo, [pregunta('asociacion', null, motivo)], true);
    }
    if (intencion === 'agendar') {
      if (votantes.intencion && !previo && (await votantes.intencion(texto)) !== 'agendar') {
        const motivo = '¿Quieres agendar clases con esa instrucción?';
        return responder('alternativa', previo, motivo, [pregunta('asociacion', null, motivo)], true);
      }
      const b = preparar(texto, activos, contexto, previo, {}, evidencia);
      if (votantes.alumno && !previo && b.filas.length === 1) { // con varias clases, no se sabe qué nombre es de cuál
        for (const c of b.filas) {
          if (c.alumnoId || c.candidatos?.length !== 1) continue; // solo confirma un candidato único
          const id = votantes.alumno(texto, c.candidatos);
          const elegido = id && c.candidatos.find(a => a.id === id);
          if (elegido) Object.assign(c, {alumnoId: elegido.id, alumno: elegido.nombre, motivoAlumno: null});
        }
      }
      return responder(intencion, previo || !conEtiquetador ? b : conEnsamblador(b, texto, activos, contexto, votantes));
    }
    if (intencion === 'agregar' && previo) {
      const nuevas = preparar(texto, activos, contexto, {...previo, clase: previo.filas.at(-1)}, {}, evidencia);
      const b = {...previo, filas: [...previo.filas, ...nuevas.filas], secuencia: nuevas.secuencia};
      b.avisos = [...new Set([...(previo.avisos || []), ...nuevas.avisos])];
      b.coberturaPendiente = [
        ...resolverCobertura(previo.coberturaPendiente, nuevas.filas.map(c => c.fecha)),
        ...nuevas.coberturaPendiente,
      ];
      b.estructura = [...previo.estructura, ...nuevas.estructura]
        .filter(p => p.campo !== 'cantidad' || b.cantidad !== b.filas.length);
      fusionarDuplicadas(b);
      if (b.filas.length > MAX_CLASES) {
        return responder('limite', previo, 'El borrador admite hasta 100 clases.', [], true);
      }
      return responder(intencion, b);
    }
    const nombraAlumno = previo && intencion === 'desconocida' && pred.confianza < 1 &&
      menciones.some(m => m.exacto && /^[\s,.¡!¿?]*$/.test(texto.replace(m.texto, '')));
    const eligeSemana = intencion === 'desconocida' && /^el de la (?:pr[oó]xima|siguiente) semana[.!?]*$/.test(frase);
    if (previo && (nombraAlumno || eligeSemana || ['corregir', 'retirar', 'aclarar'].includes(intencion))) {
      const accion = intencion === 'desconocida' ? 'aclarar' : intencion;
      const cambio = modificar(texto, copia(previo), activos, contexto, accion, referencia, evidencia);
      if (cambio) return responder(accion, cambio.filas.length || cambio.estructura.length ? cambio : null);
      if (intencion === 'retirar' || intencion === 'corregir') {
        return responder(accion, previo, undefined, [pregunta('asociacion', null, '¿Cuál de las clases quieres ' + (accion === 'retirar' ? 'retirar' : 'corregir') + '?')], true);
      }
      if (intencion === 'aclarar' && revisar(previo, referencia).length) return responder(intencion);
    }
    const motivo = '¿Quieres agendar clases?';
    return responder('desconocida', previo, motivo, [pregunta('entrada', null, motivo)], true);
  }

  return Object.freeze({interpretar});
}

module.exports = Object.freeze({crearLenguaje, ZONA});
