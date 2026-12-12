'use strict';

const temporal = require('./temporal.cjs');
const {clasificar} = require('./nlu.cjs');
const {buscarAlumnos} = require('./alumnos.cjs');
const {asociar, detectarCantidad, cantidadesMencionadas, identidadTiempo} = require('./asociacion.cjs');
const {expandirRecurrencia} = require('./recurrencia.cjs');
const {normalizarDictado} = require('./normalizar.cjs');
const {crearVotantes} = require('./votantes.cjs');
const {ensamblar} = require('./ensamblador.cjs');
const memoria = require('./memoria.cjs');
const consultas = require('./consultas.cjs');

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

  async function interpretarBase(entrada, estadoAnterior = null, forzar = null) {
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
    const intencion = forzar || (decideDuracion || decideDistribucion || respondeFecha ? 'aclarar' : pred.intencion);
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

  // ---- Ronda 4: memoria de la conversación ----
  // Antes de las reglas de siempre, mira lo que ya se habló: deshacer, preguntas
  // sobre el borrador, referencias («la del martes», «la segunda», «la de Lucía»),
  // la respuesta a su propia pregunta y «y a Rodrigo…» que suma en vez de reemplazar.
  const alumnosFila = c => c.alumnoId && c.alumno ? memoria.plano(c.alumno).split(' ') : [];

  function leerMemoria(estado) {
    const m = estado?.memoria;
    return {
      historial: Array.isArray(m?.historial) ? m.historial.slice(-memoria.MAX_HISTORIAL) : [],
      pendiente: m?.pendiente && typeof m.pendiente.texto === 'string' ? m.pendiente : null,
      ultima: Array.isArray(m?.ultima) ? m.ultima : [],
      nuevas: Array.isArray(m?.nuevas) ? m.nuevas : [],
      alternativa: typeof m?.alternativa?.texto === 'string' ? m.alternativa : null,
    };
  }

  function alumnoDicho(texto, filasCandidatas) {
    const frase = memoria.plano(texto)
      .replace(/^(?:no|esa no|ese no|mejor|es|era|con|para|el alumno es|la alumna es|cambia el alumno a|cambia la alumna a)\s+/, '')
      .replace(/^(?:no|con|para|a)\s+/, '');
    if (!frase) return null;
    const tokens = frase.split(' ');
    const exactos = activos.filter(a => {
      const nombre = memoria.plano(a.nombre).split(' ');
      return tokens.every(t => nombre.includes(t)) && tokens.length >= 1;
    });
    // Con candidatos sugeridos, se elige entre ellos; si no, en todo el catálogo.
    const entre = filasCandidatas?.length ? exactos.filter(a => filasCandidatas.some(c => c.id === a.id)) : exactos;
    const lista = entre.length ? entre : exactos;
    return lista.length === 1 ? lista[0] : null;
  }

  function aplicarCambios(b, indices, texto, contexto) {
    const frase = memoria.plano(texto);
    const tiempos = temporal.extraerTiempos(normalizarDictado(texto, contexto.ahora), contexto);
    const fecha = tiempos.find(t => t.tipo === 'fecha');
    let horario = tiempos.find(t => t.tipo === 'hora' || t.tipo === 'rango');
    // «que termine a las 17:30»: una sola hora dicha como fin.
    if (horario?.tipo === 'hora' && horario.inicio && /\b(?:termin\w*|acab\w*|hasta)\b/.test(frase)) {
      horario = {tipo: 'rango', fin: horario.inicio};
    }
    let duracion = tiempos.find(t => t.tipo === 'duracion');
    const suelta = memoria.duracionSuelta(frase);
    if (!duracion && suelta) duracion = {tipo: 'duracion', minutos: suelta};
    const corrimiento = memoria.desplazamiento(frase);
    const periodo = temporal.periodoDe(texto);
    const mencion = extraer(texto, activos, contexto).menciones.find(m => m.exacto && m.candidatos.length === 1);
    const cambiaAlumno = mencion && /\b(?:con|alumn[oa]|esa no|ese no|no es|cambia|a)\b/.test(frase);
    let cambio = false;
    for (const i of indices) {
      const c = b.filas[i];
      if (!c) continue;
      if (cambiaAlumno) {
        Object.assign(c, {alumnoId: mencion.candidatos[0].id, alumno: mencion.candidatos[0].nombre, candidatos: [], motivoAlumno: null});
        cambio = true;
      }
      if (corrimiento && c.inicio) {
        const ini = temporal.min(c.inicio) + corrimiento;
        const fin = c.fin ? temporal.min(c.fin) + corrimiento : null;
        if (ini >= 0 && (fin === null || fin < 1440)) {
          c.inicio = temporal.hhmm(ini);
          if (fin !== null) c.fin = temporal.hhmm(fin);
          cambio = true;
        }
      }
      if (corregirFecha(c, fecha, texto)) cambio = true;
      if (!corrimiento && corregirHorario(c, horario, duracion, periodo, true)) cambio = true;
      if (cambio) c.grupoConfirmado = false;
    }
    return cambio;
  }

  const VERBO_QUITAR = /\b(?:quita\w*|retira\w*|elimina\w*|borra\w*|saca\w*|cancela\w*)\b/;
  const VERBO_CAMBIO = /\b(?:cambia\w*|pasa(?:la|lo|las)?|mueve\w*|muevela|pon(?:la|lo)|corrige\w*|mejor|entonces|que dure|dure|que sea|esa no|ese no|no es)\b/;
  const SUMA = /^(?:y\s+(?:a|con|para|otra|otro|tambien|agrega\w*|anade\w*|suma|pon\w*)\b|agrega|anade|suma|tambien|otra clase|y otra|y otro)/;

  function describir(b, indices) {
    return indices.map(i => b.filas[i]).filter(Boolean).map(memoria.describirFila).join('; ');
  }

  async function capaMemoria(entrada, estadoAnterior, mem) {
    const ahora = entrada?.ahora;
    const previo = leerBorrador(estadoAnterior);
    if (typeof entrada?.texto !== 'string' || !(ahora instanceof Date) || !Number.isFinite(ahora.getTime()) || entrada.zonaHoraria !== ZONA) return null;
    const texto = normalizarDictado(entrada.texto, ahora);
    if (!texto || texto.length > MAX_TEXTO) return null;
    const frase = memoria.plano(texto);
    const referencia = temporal.referencia(ahora);
    const contexto = {ahora, zona: ZONA};
    const respuesta = (intencion, b, mensaje, extra = [], bloquea = false) => {
      const r = salida(intencion, b, referencia, mensaje, extra, bloquea);
      if (bloquea && b === previo) r.estado = copia(estadoAnterior);
      return r;
    };

    if (memoria.esDeshacer(frase)) {
      const anterior = mem.historial.at(-1);
      if (!anterior) return {...respuesta('deshacer', previo, 'No hay cambios para deshacer.', [], true), deshacer: false};
      const b = copia(anterior);
      const r = respuesta('deshacer', b.filas.length ? b : null, 'Deshice el último cambio. ' + memoria.resumenBorrador(b.filas));
      return {...r, deshacer: true};
    }
    if (memoria.esCancelar(frase)) return respuesta('cancelar', null, 'Se descartó el borrador.');
    // «a las 3 o a las 4»: se pregunta cuál y se recuerda la orden para la respuesta.
    const ALTERNATIVA = /\b((?:a las?|a la)\s+\S+)\s+o\s+((?:a las?|a la)\s+\S+)(\s+(?:de|por|en) la (?:manana|tarde|noche))?/;
    if (mem.alternativa && !memoria.esPregunta(texto, frase)) {
      const m = ALTERNATIVA.exec(mem.alternativa.texto);
      const hora = /^(?:a las?|a la)\s+\S+/.exec(frase)?.[0] ||
        (/^(?:la\s+)?(?:primera|primero)\b/.test(frase) ? m?.[1] : /^(?:la\s+)?(?:segunda|segundo)\b/.test(frase) ? m?.[2] : null);
      if (m && hora) {
        const restoRespuesta = frase.replace(/^(?:a las?|a la)\s+\S+|^(?:la\s+)?(?:primera|primero|segunda|segundo)\b/, '');
        const periodoDicho = /\b(?:de|por|en) la (?:manana|tarde|noche)\b/.test(restoRespuesta);
        const combinado = mem.alternativa.texto.replace(m[0], hora + (periodoDicho ? '' : m[3] || '')) + ' ' + restoRespuesta;
        return previo?.filas.length
          ? await interpretarBase({...entrada, texto: combinado}, estadoAnterior, 'agregar')
          : await interpretarBase({...entrada, texto: combinado}, null, 'agendar');
      }
    }
    if (ALTERNATIVA.test(frase) && /\b(?:agend\w*|pon\w*|program\w*|agreg\w*|clase)\b/.test(frase)) {
      const motivo = '¿A qué hora la quieres? Puedes decir, por ejemplo, «' + ALTERNATIVA.exec(frase)[2] + '».';
      const b = previo ? copia(previo) : {filas: [], estructura: [], secuencia: 0, coberturaPendiente: [], avisos: []};
      const r = salida('aclarar', b, referencia, motivo, [pregunta('asociacion', null, motivo)], true);
      r.alternativaMemoria = {texto: frase};
      return r;
    }
    const propia = (await clasificar(texto, {hayBorrador: Boolean(previo?.filas.length)})).intencion;
    if (['ayuda', 'saludo', 'despedida', 'fuera_de_alcance', 'confirmar', 'cancelar'].includes(propia)) return null;
    if (memoria.esPregunta(texto, frase)) {
      const r = respuesta('consultar', previo, '', [], true);
      if (memoria.preguntaPorBorrador(frase)) r.consulta = {tipo: 'borrador', texto: memoria.resumenBorrador(previo?.filas || [])};
      else {
        const c = consultas.interpretarConsulta(texto, {ahora, catalogo: activos,
          fechaContexto: temporal.validDate(entrada.fechaContexto) ? entrada.fechaContexto : null,
          consultaAnterior: entrada.consultaAnterior || null});
        if (c) r.consulta = c;
      }
      return r;
    }
    if (!previo || !previo.filas.length) return null;

    // «Y a Rodrigo el martes…», «y otra el jueves…»: suma al borrador.
    // Una orden nueva con un borrador abierto también suma: para empezar de cero se dice «olvídalo».
    const ordenNueva = /^(?:\S+\s+){0,2}(?:agenda\w*|pon(?:le|me)?|programa\w*|reserva\w*|anota\w*|crea)\b/.test(frase) &&
      (await clasificar(texto, {hayBorrador: true})).intencion === 'agendar';
    if ((SUMA.test(frase) || ordenNueva) && !VERBO_QUITAR.test(frase)) {
      const CONTINUA = /\b(?:justo despues|a continuacion|seguido|ahi mismo|el mismo dia)\b/;
      const continua = CONTINUA.test(frase);
      const r = await interpretarBase(continua ? {...entrada, texto: frase.replace(CONTINUA, ' ')} : entrada, estadoAnterior, 'agregar');
      const b = r.estado?.borrador;
      if (b && continua) {
        const ultimaPrevia = previo.filas.at(-1);
        for (const c of b.filas.slice(previo.filas.length)) {
          if (!c.fecha && ultimaPrevia.fecha) c.fecha = ultimaPrevia.fecha;
          if (!c.inicio && ultimaPrevia.fin) {
            c.inicio = ultimaPrevia.fin;
            c.relojInicio = null;
            if (c.duracionMin) { c.fin = null; completarFin(c); }
          }
        }
        b.coberturaPendiente = [];
        return respuesta('agregar', b);
      }
      return r;
    }

    const refs = memoria.referencias(frase, previo.filas, {hoy: referencia.hoy, nuevas: mem.nuevas, alumnosFila});
    const quita = VERBO_QUITAR.test(frase);
    const ambigua = /\b(?:una|uno|alguna)\b/.test(refs.resto) && !refs.explicita && previo.filas.length > 1;

    // Pregunta propia: «¿Cuál quieres quitar?» → «La segunda».
    if (mem.pendiente && refs.explicita) {
      const b = copia(previo);
      if (mem.pendiente.accion === 'quitar') {
        b.filas = b.filas.filter((_, i) => !refs.indices.includes(i));
        b.cantidad = null;
        return respuesta('retirar', b.filas.length ? b : null, 'Quité ' + (refs.indices.length === 1 ? 'esa clase' : 'esas clases') + '. ' + memoria.resumenBorrador(b.filas));
      }
      const textoCambio = mem.pendiente.texto.replace(/\b(?:una|uno|alguna)\b/gi, ' ') + ' ' + refs.resto;
      if (aplicarCambios(b, refs.indices, textoCambio, contexto)) return respuesta('corregir', b, 'Listo. ' + describir(b, refs.indices) + '.');
    }

    if ((quita || VERBO_CAMBIO.test(frase)) && ambigua) {
      const accion = quita ? 'quitar' : 'corregir';
      const motivo = '¿Cuál de las clases quieres ' + (quita ? 'quitar' : 'cambiar') + '? Por ejemplo: «la segunda» o «la del ' +
        (memoria.describirFila(previo.filas.at(-1)).split(', ')[1]?.split(' ')[0] || 'martes') + '».';
      const r = respuesta(accion === 'quitar' ? 'retirar' : 'corregir', previo, motivo, [pregunta('asociacion', null, motivo)], true);
      r.pendienteMemoria = {accion, texto};
      return r;
    }

    if (refs.explicita && quita) {
      const b = copia(previo);
      b.filas = b.filas.filter((_, i) => !refs.indices.includes(i));
      b.cantidad = null;
      b.estructura = b.estructura.filter(p => !['cantidad', 'grupo'].includes(p.campo));
      return respuesta('retirar', b.filas.length ? b : null, 'Quité ' + (refs.indices.length === 1 ? 'esa clase' : 'esas clases') + '. ' + memoria.resumenBorrador(b.filas));
    }
    if (refs.explicita && refs.resto) {
      const b = copia(previo);
      if (aplicarCambios(b, refs.indices, refs.resto, contexto)) return respuesta('corregir', b, 'Listo. ' + describir(b, refs.indices) + '.');
    }

    // Sin referencia: «cámbiala a las 18:00», «y que dure dos horas», «esa no, con…».
    const recientes = [...mem.ultima, ...mem.nuevas].map(id => previo.filas.findIndex(c => c.idLocal === id)).filter(i => i >= 0);
    const pendienteAlumno = recientes.find(i => !previo.filas[i].alumnoId) ?? previo.filas.findIndex(c => !c.alumnoId);
    if (pendienteAlumno >= 0 && !/^(?:esa|ese) no\b/.test(frase)) {
      const elegido = alumnoDicho(texto, previo.filas[pendienteAlumno].candidatos);
      if (elegido && !temporal.extraerTiempos(texto, contexto).length) {
        const b = copia(previo);
        Object.assign(b.filas[pendienteAlumno], {alumnoId: elegido.id, alumno: elegido.nombre, candidatos: [], motivoAlumno: null});
        return respuesta('aclarar', b, 'Listo. ' + describir(b, [pendienteAlumno]) + '.');
      }
    }
    if (!refs.explicita && !quita && (VERBO_CAMBIO.test(frase) || /^y\s+que\b/.test(frase))) {
      const indices = previo.filas.length === 1 ? [0]
        : mem.ultima.map(id => previo.filas.findIndex(c => c.idLocal === id)).filter(i => i >= 0);
      if (indices.length) {
        const b = copia(previo);
        if (aplicarCambios(b, indices, texto, contexto)) return respuesta('corregir', b, 'Listo. ' + describir(b, indices) + '.');
      }
    }
    return null;
  }

  // Lo que dejó la pregunta anterior: «agenda ahí…», «a esa hora».
  function conContextoDeConsulta(entrada) {
    if (typeof entrada?.texto !== 'string') return entrada;
    let texto = entrada.texto;
    if (temporal.validTime(entrada.horaContexto)) texto = texto.replace(/\ba esa (?:misma )?hora\b/gi, 'a las ' + entrada.horaContexto);
    if (temporal.validDate(entrada.fechaContexto)) texto = texto.replace(/\b(?:ahí|ahi|ese día|ese dia)\b/gi, ' ');
    return texto === entrada.texto ? entrada : {...entrada, texto};
  }

  async function interpretar(entradaOriginal, estadoAnterior = null) {
    const entrada = conContextoDeConsulta(entradaOriginal);
    const mem = leerMemoria(estadoAnterior);
    const previo = leerBorrador(estadoAnterior);
    let r = (await capaMemoria(entrada, estadoAnterior, mem)) || await interpretarBase(entrada, estadoAnterior);
    // Una clase nueva sin fecha toma la del día que se acaba de consultar.
    if (r.estado && temporal.validDate(entrada.fechaContexto) && entrada.ahora instanceof Date) {
      const conocidas = new Set((previo?.filas || []).map(c => c.idLocal));
      const sinFecha = r.estado.borrador.filas.filter(c => !conocidas.has(c.idLocal) && !c.fecha);
      const dijoFecha = temporal.extraerTiempos(memoria.plano(entrada.texto), {ahora: entrada.ahora, zona: ZONA}).some(t => t.tipo === 'fecha');
      if (sinFecha.length && !dijoFecha) {
        const b = r.estado.borrador;
        for (const c of sinFecha) { c.fecha = entrada.fechaContexto; c.problemaFecha = null; c.fechaOpcion = null; }
        b.coberturaPendiente = (b.coberturaPendiente || []).filter(p => p.literal);
        b.estructura = b.estructura.filter(p => p.campo !== 'fecha');
        const extra = {consulta: r.consulta, pendienteMemoria: r.pendienteMemoria, alternativaMemoria: r.alternativaMemoria, deshacer: r.deshacer};
        r = Object.assign(salida(r.intencion, b, temporal.referencia(entrada.ahora)), extra);
      }
    }
    if (!r.estado) return r;
    const antes = previo?.filas || [];
    const despues = r.estado.borrador.filas;
    const cambio = JSON.stringify(antes) !== JSON.stringify(despues);
    const porId = new Map(antes.map(c => [c.idLocal, JSON.stringify(c)]));
    const tocadas = despues.filter(c => porId.get(c.idLocal) !== JSON.stringify(c)).map(c => c.idLocal);
    const nuevas = despues.filter(c => !porId.has(c.idLocal)).map(c => c.idLocal);
    let historial = mem.historial;
    if (r.deshacer) historial = historial.slice(0, -1);
    else if (cambio && previo) historial = memoria.agregarHistorial(historial, previo);
    // Si la pregunta de las reglas viejas pide elegir una clase, se recuerda la operación.
    let pendiente = r.pendienteMemoria || null;
    const motivo = r.pendientes?.[0]?.motivo || '';
    if (!pendiente && /^¿Cuál de las clases quieres (retirar|corregir)\?/.test(motivo)) {
      pendiente = {accion: motivo.includes('retirar') ? 'quitar' : 'corregir', texto: entrada.texto};
    }
    r.estado.memoria = {
      historial, pendiente, alternativa: r.alternativaMemoria || null,
      ultima: tocadas.length ? tocadas : mem.ultima.filter(id => despues.some(c => c.idLocal === id)),
      nuevas: nuevas.length ? nuevas : mem.nuevas.filter(id => despues.some(c => c.idLocal === id)),
    };
    delete r.pendienteMemoria;
    delete r.alternativaMemoria;
    delete r.deshacer;
    return r;
  }

  return Object.freeze({interpretar});
}

module.exports = Object.freeze({crearLenguaje, ZONA, responderConsulta: consultas.responderConsulta});
