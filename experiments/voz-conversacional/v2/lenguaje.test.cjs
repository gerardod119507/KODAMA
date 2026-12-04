'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {waitFor} = require('xstate');
const {crearMotor} = require('../motor.cjs');
const {crearLenguaje, ZONA} = require('./lenguaje.cjs');

const catalogo = [
  {id: 'prueba-1', nombre: 'Celia Galván'},
  {id: 'prueba-2', nombre: 'Iván Doria'},
  {id: 'prueba-3', nombre: 'Celia Ruiz'},
];
const ahora = new Date('2026-12-10T14:00:00Z');
const entrada = texto => ({texto, origen: 'texto', ahora, zonaHoraria: ZONA});
const crear = () => crearLenguaje({catalogo});
const publicarTurno = async (lenguaje, texto, turno = null) => lenguaje.interpretar(entrada(texto), turno?.estado);
const ver = r => r.clases.map(({alumnoId, fecha, inicio, fin}) => [alumnoId, fecha, inicio, fin]);

test('la pregunta de período precede a la de duración, sin inventar horarios', async () => {
  const lenguaje = crear();
  const inicial = await publicarTurno(lenguaje, 'Iván Doria tiene clase el sábado a las cinco');
  assert.equal(inicial.version, 1);
  assert.equal(inicial.intencion, 'agendar');
  assert.equal(inicial.pendientes[0].campo, 'ampm');
  assert.deepEqual(ver(inicial), [['prueba-2', '2026-12-12', null, null]]);
  const periodo = await publicarTurno(lenguaje, 'de la tarde', inicial);
  assert.equal(periodo.pendientes[0].campo, 'fin');
  assert.deepEqual(ver(periodo), [['prueba-2', '2026-12-12', '17:00', null]]);
  const duracion = await publicarTurno(lenguaje, 'durará una hora y media', periodo);
  assert.equal(duracion.listoParaValidar, true);
  assert.deepEqual(ver(duracion), [['prueba-2', '2026-12-12', '17:00', '18:30']]);
  assert.equal(duracion.clases[0].idLocal, inicial.clases[0].idLocal);
  assert.equal(inicial.clases[0].inicio, null);
});

test('una corrección posicional y el retiro conservan la identidad de las otras filas', async () => {
  const lenguaje = crear();
  const agenda = await publicarTurno(lenguaje,
    'Agenda dos clases con Iván Doria, el viernes de 15:00 a 16:00 y el sábado de 15:00 a 16:30');
  assert.equal(agenda.clases.length, 2);
  const ids = agenda.estado.ids;
  const corregida = await publicarTurno(lenguaje, 'Cambia la segunda a las 5 de la tarde', agenda);
  assert.equal(corregida.intencion, 'corregir');
  assert.deepEqual(corregida.estado.ids, ids);
  assert.deepEqual(ver(corregida), [
    ['prueba-2', '2026-12-11', '15:00', '16:00'],
    ['prueba-2', '2026-12-12', '17:00', '18:30'],
  ]);
  const retiro = await publicarTurno(lenguaje, 'Retira la primera', corregida);
  assert.deepEqual(retiro.estado.ids, ids.slice(1));
  assert.deepEqual(ver(retiro), [['prueba-2', '2026-12-12', '17:00', '18:30']]);
});

test('pregunta por alumno ambiguo y conserva las opciones hasta una selección', async () => {
  const lenguaje = crear();
  const inicial = await publicarTurno(lenguaje, 'Clase con Celia pasado mañana de 16:00 a 17:00');
  assert.equal(inicial.pendientes[0].campo, 'alumnoId');
  assert.equal(inicial.clases[0].alumnoId, null);
  assert.deepEqual(inicial.clases[0].candidatos.map(c => c.id).sort(), ['prueba-1', 'prueba-3']);
  const afirmacion = await publicarTurno(lenguaje, 'sí', inicial);
  assert.equal(afirmacion.clases[0].alumnoId, null);
  const aclaracion = await publicarTurno(lenguaje, 'Celia Ruiz', afirmacion);
  assert.equal(aclaracion.clases[0].alumnoId, 'prueba-3');
  assert.equal(aclaracion.listoParaValidar, true);
});

test('el actor v2 descarta el catálogo anterior y revalida para simular una confirmación', async () => {
  let activos = catalogo;
  let validaciones = 0;
  const actor = crearMotor({
    ahora: () => ahora,
    api: {listarAlumnos: async () => activos},
    validar: async () => {
      validaciones++;
      return {estado: 'valido', conflictos: [], avisos: []};
    },
  });
  const enviar = texto => {
    actor.send({type: 'TEXTO', texto});
    return waitFor(actor, s => s.value !== 'procesando', {timeout: 4000});
  };
  try {
    const lista = await enviar('Iván Doria tiene clase mañana de 5 a 7 de la noche');
    assert.equal(lista.value, 'revision');
    assert.equal(validaciones, 1);
    const sim = await enviar('Confirma la simulación');
    assert.equal(sim.value, 'confirmado');
    assert.equal(validaciones, 2);
    activos = catalogo.filter(c => c.id !== 'prueba-2');
    const cambio = await enviar('Confirma la simulación');
    assert.equal(cambio.value, 'esperando');
    assert.deepEqual(cambio.context.clases, []);
    assert.equal(validaciones, 2);
  } finally {
    actor.stop();
  }
});

test('una orden fuera de alcance o negada no altera el borrador', async () => {
  const lenguaje = crear();
  const inicial = await publicarTurno(lenguaje, 'Celia Galván tiene clase mañana a las 16:00');
  for (const [texto, intencion] of [
    ['Agenda el sábado y registra un pago', 'fuera_de_alcance'],
    ['No quiero agendar el sábado a las seis', 'desconocida'],
  ]) {
    const r = await publicarTurno(lenguaje, texto, inicial);
    assert.equal(r.intencion, intencion);
    assert.deepEqual(r.estado, inicial.estado);
    assert.equal(r.listoParaValidar, false);
    assert.ok(r.pendientes.length <= 1);
  }
});


test('el día de hoy se distingue de su próxima ocurrencia por una respuesta explícita', async () => {
  const lenguaje = crear();
  const inicial = await publicarTurno(lenguaje, 'Celia Galván tiene clase el jueves de 16:00 a 17:00');
  assert.equal(inicial.pendientes[0].campo, 'hoy_o_proxima');
  assert.equal(inicial.clases[0].fecha, null);
  const r = await publicarTurno(lenguaje, 'el de la próxima semana', inicial);
  assert.equal(r.intencion, 'aclarar');
  assert.equal(r.clases[0].fecha, '2026-12-17');
  assert.equal(r.clases[0].idLocal, inicial.clases[0].idLocal);
});


test('un borrador de la versión anterior o incompleto permite preparar otro turno', async () => {
  const lenguaje = crear();
  for (const estado of [
    {version: 1, borrador: {clases: []}},
    {version: 1, borrador: {filas: []}},
  ]) {
    const r = await lenguaje.interpretar(entrada('Iván Doria tiene clase mañana de 16:00 a 17:00'), estado);
    assert.equal(r.listoParaValidar, true);
    assert.deepEqual(r.estado.ids, ['clase-1']);
  }
});


test('corregir la hora conserva el período resuelto de esa clase, sus minutos e identidad', async () => {
  const lenguaje = crear();
  const r = await publicarTurno(lenguaje,
    'Agenda dos clases con Iván Doria mañana de 8 a 9 de la mañana y el sábado de 16:00 a 17:30');
  const ajustada = await publicarTurno(lenguaje, 'cambia la segunda a las cinco', r);
  assert.equal(ajustada.intencion, 'corregir');
  assert.deepEqual(ajustada.estado.ids, r.estado.ids);
  assert.deepEqual(ver(ajustada), [
    ['prueba-2', '2026-12-11', '08:00', '09:00'],
    ['prueba-2', '2026-12-12', '17:00', '18:30'],
  ]);
  const matinal = await publicarTurno(lenguaje, 'mueve la primera a las nueve y media', ajustada);
  assert.deepEqual(matinal.estado.ids, r.estado.ids);
  assert.deepEqual(ver(matinal)[0], ['prueba-2', '2026-12-11', '09:30', '10:30']);
});

test('corregir no toma el período de una clase vecina ni de un horario no resuelto', async () => {
  const lenguaje = crear();
  const r = await publicarTurno(lenguaje,
    'Agenda dos clases con Iván Doria mañana a las dieciséis y el sábado a las ocho por una hora');
  const ajuste = await publicarTurno(lenguaje, 'cambia la segunda a las cinco', r);
  assert.deepEqual(ajuste.estado.ids, r.estado.ids);
  assert.equal(ajuste.clases[1].inicio, null);
  assert.equal(ajuste.clases[1].fin, null);
  assert.ok(ajuste.pendientes.some(p => p.campo === 'ampm' && p.claseId === r.clases[1].idLocal));
  assert.equal(ajuste.listoParaValidar, false);
});


test('una duración de más de cuatro horas requiere respuesta propia antes de validar', async () => {
  const lenguaje = crear();
  const r = await publicarTurno(lenguaje, 'Agenda con Iván Doria mañana de 08:00 a 14:00');
  assert.equal(r.pendientes[0].campo, 'fin');
  assert.match(r.pendientes[0].motivo, /más de cuatro horas.*08:00 a 14:00.*Confirmas/);
  assert.equal(r.clases[0].fin, null);
  assert.equal(r.clases[0].duracionMin, null);
  const general = await publicarTurno(lenguaje, 'Confirma la simulación', r);
  assert.equal(general.intencion, 'confirmar');
  assert.equal(general.listoParaValidar, false);
  const aceptada = await publicarTurno(lenguaje, 'Sí, confirmo', general);
  assert.equal(aceptada.listoParaValidar, true);
  assert.equal(aceptada.clases[0].fin, '14:00');
  assert.equal(aceptada.clases[0].duracionMin, 360);
  assert.deepEqual(aceptada.estado.ids, r.estado.ids);
  const ajustada = await publicarTurno(lenguaje, 'Mueve la primera a las nueve', aceptada);
  assert.equal(ajustada.clases[0].inicio, '09:00');
  assert.match(ajustada.pendientes[0].motivo, /09:00 a 15:00/);
  assert.equal(ajustada.listoParaValidar, false);
  const descartada = await publicarTurno(lenguaje, 'No', ajustada);
  assert.match(descartada.pendientes[0].motivo, /cuánto dura/);
  assert.equal(descartada.clases[0].fin, null);
});

test('un fin contradictorio exige un período y luego confirmación si la duración queda larga', async () => {
  const lenguaje = crear();
  const r = await publicarTurno(lenguaje, 'Programa con Celia Galván mañana de 8 de la mañana hasta las 10 de la tarde');
  assert.equal(r.pendientes[0].campo, 'ampm');
  assert.match(r.pendientes[0].motivo, /10 de la mañana.*10 de la noche/);
  assert.equal(r.clases[0].fin, null);
  const insuficiente = await publicarTurno(lenguaje, 'sí', r);
  assert.equal(insuficiente.pendientes[0].campo, 'ampm');
  assert.equal(insuficiente.clases[0].fin, null);
  const periodo = await publicarTurno(lenguaje, 'de la noche', insuficiente);
  assert.equal(periodo.pendientes[0].campo, 'fin');
  assert.equal(periodo.clases[0].fin, null);
  assert.match(periodo.pendientes[0].motivo, /08:00 a 22:00.*Confirmas/);
  const aceptada = await publicarTurno(lenguaje, 'sí', periodo);
  assert.deepEqual(ver(aceptada), [['prueba-1', '2026-12-11', '08:00', '22:00']]);
  assert.equal(aceptada.listoParaValidar, true);
});

test('cada recurrencia se resuelve en su cláusula y las clases ya fechadas mantienen sus IDs', async () => {
  const lenguaje = crear();
  const r = await publicarTurno(lenguaje, 'Agenda con Iván Doria cada viernes de 15:00 a 16:00 ' +
    'y luego otra con Celia Galván cada sábado de 10:00 am a 12:00 pm durante dos semanas');
  assert.equal(r.pendientes[0].campo, 'recurrencia');
  assert.equal(r.listoParaValidar, false);
  assert.equal(r.clases.filter(c => c.fecha).length, 2);
  const resuelta = await publicarTurno(lenguaje, 'durante dos semanas', r);
  assert.deepEqual(ver(resuelta), [
    ['prueba-2', '2026-12-11', '15:00', '16:00'],
    ['prueba-2', '2026-12-18', '15:00', '16:00'],
    ['prueba-1', '2026-12-12', '10:00', '12:00'],
    ['prueba-1', '2026-12-19', '10:00', '12:00'],
  ]);
  assert.deepEqual(resuelta.estado.ids.slice(-2), r.estado.ids.slice(-2));
  assert.equal(resuelta.listoParaValidar, true);
});

test('una orden elíptica con fecha y duración pregunta por la hora de inicio', async () => {
  const lenguaje = crear();
  const r = await publicarTurno(lenguaje, 'Celia Galván el lunes por media hora');
  assert.equal(r.intencion, 'agendar');
  assert.equal(r.pendientes[0].campo, 'inicio');
  assert.deepEqual(ver(r), [['prueba-1', '2026-12-14', null, null]]);
  const s = await publicarTurno(lenguaje, 'a las 14:30', r);
  assert.deepEqual(ver(s), [['prueba-1', '2026-12-14', '14:30', '15:00']]);
  assert.equal(s.listoParaValidar, true);
});

test('la composición fusiona el mismo inicio sin perder el ID al agregarlo otra vez', async () => {
  const lenguaje = crear();
  const inicial = await publicarTurno(lenguaje, 'Agenda a Iván Doria mañana de 15:00 a 16:00');
  const repetida = await publicarTurno(lenguaje, 'Agrega otra mañana de 15:00 a 16:00', inicial);
  assert.deepEqual(ver(repetida), ver(inicial));
  assert.deepEqual(repetida.estado.ids, inicial.estado.ids);
  assert.equal(repetida.listoParaValidar, true);
  const conflicto = await publicarTurno(lenguaje, 'Agrega otra mañana de 15:00 a 17:00', repetida);
  assert.equal(conflicto.clases.length, 1);
  assert.equal(conflicto.clases[0].fin, null);
  assert.match(conflicto.pendientes[0].motivo, /dos horas de fin/);
  assert.equal(conflicto.listoParaValidar, false);
});

test('las filas sin alumno se fusionan solo cuando coinciden fecha e inicio conocidos', async () => {
  const lenguaje = crear();
  const r = await publicarTurno(lenguaje, 'Una clase para un alumno nuevo mañana de 15:00 a 16:00');
  const s = await publicarTurno(lenguaje, 'Agrega otra mañana de 15:00 a 16:00 para un estudiante nuevo', r);
  assert.deepEqual(ver(s), [[null, '2026-12-11', '15:00', '16:00']]);
  assert.deepEqual(s.estado.ids, r.estado.ids);
  assert.equal(s.pendientes[0].campo, 'alumnoId');
});

test('si la asociación omite una fecha reconocida queda una pregunta aun al confirmar', async () => {
  const lenguaje = crear();
  const r = await publicarTurno(lenguaje, 'Agenda dos clases para Iván Doria mañana el sábado y el lunes a las 15:00 por una hora');
  assert.equal(r.listoParaValidar, false);
  assert.ok(r.pendientes.some(p => p.campo === 'cobertura_temporal' && p.motivo.includes('2026-12-14')));
  const s = await publicarTurno(lenguaje, 'Confirma la simulación', r);
  assert.equal(s.listoParaValidar, false);
  assert.deepEqual(s.pendientes, r.pendientes);
});

test('solo una confirmación grupal explícita exceptúa esa hora de la fusión', async () => {
  const lenguaje = crear();
  const r = await publicarTurno(lenguaje, 'Agenda a Iván Doria y Celia Galván mañana de 15:00 a 16:00');
  assert.equal(r.pendientes[0].campo, 'grupo');
  const s = await publicarTurno(lenguaje, 'Sí es una clase grupal', r);
  assert.equal(s.intencion, 'aclarar');
  const t = await publicarTurno(lenguaje, 'Agrega otra con Iván Doria mañana de 15:00 a 16:00', s);
  assert.equal(t.clases.length, 3);
  assert.equal(t.listoParaValidar, false);
  const u = await publicarTurno(lenguaje, 'Agrega otra con Celia Ruiz mañana de 15:00 a 16:00', t);
  const v = await publicarTurno(lenguaje, 'Agrega otra con Celia Ruiz mañana de 15:00 a 16:00', u);
  assert.equal(v.clases.filter(c => c.alumnoId === 'prueba-3').length, 1);
});

test('la protección de cobertura conserva una pregunta para cada mes omitido', async () => {
  const lenguaje = crear();
  const r = await publicarTurno(lenguaje, 'Programa dos clases para Iván Doria los martes de diciembre y enero de tres a cuatro de la tarde');
  const referencias = r.pendientes.filter(p => p.campo === 'cobertura_temporal').map(p => p.motivo);
  assert.equal(r.listoParaValidar, false);
  assert.ok(referencias.some(p => p.includes('diciembre')));
  assert.ok(referencias.some(p => p.includes('enero')));
});

test('el año sin día requiere aclaración y admite una fecha explícita en ese año', async () => {
  const lenguaje = crear();
  const r = await publicarTurno(lenguaje, 'Agenda para Iván Doria el año 2027 de 3 a 4 de la tarde');
  assert.equal(r.listoParaValidar, false);
  assert.match(r.pendientes[0].motivo, /2027/);
  const s = await publicarTurno(lenguaje, 'el 3 de enero del 2027', r);
  assert.deepEqual(ver(s), [['prueba-2', '2027-01-03', '15:00', '16:00']]);
  assert.equal(s.listoParaValidar, true);
});
