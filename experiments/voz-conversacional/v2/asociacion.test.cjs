'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {buscarAlumnos} = require('./alumnos.cjs');
const {asociar, detectarCantidad, cantidadesMencionadas} = require('./asociacion.cjs');

const catalogo = [
  {id:'t1',nombre:'Nerea Montiel'}, {id:'t2',nombre:'Gael Prado'}, {id:'t3',nombre:'Julia del Río'},
];

const fecha = (texto,dia,props) => ({tipo:'fecha',texto,fecha:dia,...props});
const rango = (texto,inicio,fin,props) => ({tipo:'rango',texto,inicio,fin,...props});
const reloj = (texto,inicio,props) => ({tipo:'hora',texto,inicio,...props});
const duracion = (texto,minutos) => ({tipo:'duracion',texto,minutos});
function interpretar(texto, tiempos, clase) {
  const ocupados = new Map();
  return asociar({
    menciones: buscarAlumnos(texto,catalogo),
    tiempos: tiempos.map(t => {
      const i = texto.indexOf(t.texto,ocupados.get(t.texto) ?? 0);
      assert.ok(i >= 0,t.texto);
      const fin = i + t.texto.length;
      ocupados.set(t.texto,fin);
      return {...t, posicion:[i,fin]};
    }),
    cantidad: detectarCantidad(texto),
    previo: {texto,clase},
  });
}
const resumir = ({clases}) => clases.map(c => [c.alumnoId,c.fecha,c.inicio,c.fin]);

test('asocia las tres listas por orden sin cruzarlas ni duplicarlas', () => {
  const r = interpretar('Tres sesiones, jueves sábado y viernes, a las 17:00, 13:00 y 15:00, para Nerea Montiel, Julia del Río y Gael Prado, de una hora cada una',[
    fecha('jueves','2026-12-10'),fecha('sábado','2026-12-12'),fecha('viernes','2026-12-11'),
    reloj('17:00','17:00'),reloj('13:00','13:00'),reloj('15:00','15:00'),duracion('una hora',60),
  ]);
  assert.deepEqual(resumir(r),[
    ['t1','2026-12-10','17:00','18:00'],['t3','2026-12-12','13:00','14:00'],['t2','2026-12-11','15:00','16:00'],
  ]);
  assert.deepEqual(r.pendientes,[]);
});

test('horarios seguidos heredan el día y los colectivos no agregan alumnos', () => {
  const r = interpretar('Dos clases para Gael Prado y Nerea Montiel el viernes a las 16:00 y a las 18:00, media hora para ambos',[
    fecha('viernes','2026-12-11'),reloj('16:00','16:00'),reloj('18:00','18:00'),duracion('media hora',30),
  ]);
  assert.deepEqual(resumir(r),[['t2','2026-12-11','16:00','16:30'],['t1','2026-12-11','18:00','18:30']]);
  assert.deepEqual(r.pendientes,[]);
});

test('hora heredada explícitamente por continuación y fin derivado por duración', () => {
  const r = interpretar('Clase para Julia del Río el viernes de 14:00 a 14:45 y también el sábado a la misma hora',[
    fecha('viernes','2026-12-11'),rango('de 14:00 a 14:45','14:00','14:45'),fecha('sábado','2026-12-12'),
  ]);
  assert.deepEqual(resumir(r),[['t3','2026-12-11','14:00','14:45'],['t3','2026-12-12','14:00','14:45']]);
  const s = interpretar('Otra a la misma hora',[],r.clases[0]);
  assert.deepEqual(resumir(s),[['t3','2026-12-11','14:00','14:45']]);
});

test('dos cláusulas con distinta duración conservan el contexto del día', () => {
  const r = interpretar('Una clase con Nerea Montiel el viernes a las 15:00 por media hora y luego otra con Julia del Río a las 16:00 por una hora',[
    fecha('viernes','2026-12-11'),reloj('15:00','15:00'),duracion('media hora',30),reloj('16:00','16:00'),duracion('una hora',60),
  ]);
  assert.deepEqual(resumir(r),[['t1','2026-12-11','15:00','15:30'],['t3','2026-12-11','16:00','17:00']]);
  assert.deepEqual(r.pendientes,[]);
});

test('fecha, duración y período ambiguos se conservan como preguntas', () => {
  const r = interpretar('Clase con Gael Prado el viernes a las cinco',[
    fecha('viernes','2026-12-11',{pendiente:'hoy_o_proxima'}),
    reloj('a las cinco',undefined,{pendiente:'ampm',relojInicio:{hora:5,minuto:0}}),
  ]);
  assert.deepEqual(resumir(r),[['t2',null,null,null]]);
  assert.equal(r.clases[0].fechaOpcion,'2026-12-11');
  assert.deepEqual(r.clases[0].relojInicio,{hora:5,minuto:0});
  assert.deepEqual(r.pendientes.map(p => p.campo),['hoy_o_proxima','ampm']);
  assert.ok(r.pendientes.every(p => p.claseId === r.clases[0].idLocal));
});

test('retiene un final explícito y pide inicio, y no inventa la duración', () => {
  const r = interpretar('Clase con Gael Prado mañana hasta las 16:00',[
    fecha('mañana','2026-12-12'),reloj('hasta las 16:00',undefined,{fin:'16:00'}),
  ]);
  assert.deepEqual(resumir(r),[['t2','2026-12-12',null,'16:00']]);
  assert.equal(r.clases[0].duracionMin,null);
  assert.equal(r.pendientes[0].campo,'inicio');
  const s = interpretar('Clase con Gael Prado mañana a las 15:00',[
    fecha('mañana','2026-12-12'),reloj('a las 15:00','15:00'),
  ]);
  assert.deepEqual(resumir(s),[['t2','2026-12-12','15:00',null]]);
  assert.equal(s.pendientes[0].campo,'fin');
});

test('la mención parecida ofrece opciones y no asigna identidades', () => {
  const r = interpretar('Clase con Gael Pardo mañana de 16:00 a 17:00',[
    fecha('mañana','2026-12-12'),rango('de 16:00 a 17:00','16:00','17:00'),
  ]);
  assert.equal(r.clases[0].alumnoId,null);
  assert.equal(r.clases[0].candidatos[0].id,'t2');
  assert.equal(r.pendientes[0].campo,'alumnoId');
});

test('conflicto grupal y cantidades que no coinciden quedan pendientes', () => {
  const r = interpretar('Una clase para Nerea Montiel y Gael Prado mañana de 18:00 a 19:00',[
    fecha('mañana','2026-12-12'),rango('de 18:00 a 19:00','18:00','19:00'),
  ]);
  assert.deepEqual(resumir(r),[['t1','2026-12-12','18:00','19:00'],['t2','2026-12-12','18:00','19:00']]);
  assert.equal(r.pendientes[0].campo,'grupo');
  assert.equal(r.pendientes[0].motivo,'¿Es una clase grupal o hay un error?');
  const s = interpretar('Tres clases para Nerea Montiel, Gael Prado y Julia del Río el lunes y martes de 16:00 a 17:00',[
    fecha('lunes','2026-12-14'),fecha('martes','2026-12-15'),rango('de 16:00 a 17:00','16:00','17:00'),
  ]);
  assert.deepEqual(s.clases,[]);
  assert.equal(s.pendientes[0].campo,'asociacion');
  assert.deepEqual(cantidadesMencionadas('Pido cuatro sesiones: no, tres sesiones'),[4,3]);
  assert.equal(detectarCantidad('ochenta y seis clases durante 7 semanas'),86);
});

test('despliega los días de una regla ordenadamente y pregunta ante falta de límite', () => {
  const texto = 'Clase con Julia del Río todos los martes y jueves por dos semanas de 16:00 a 17:00';
  const fechas = ['2026-12-15','2026-12-17','2026-12-22','2026-12-24'];
  const regla = {tipo:'recurrencia',texto:'todos los martes y jueves por dos semanas'};
  const horario = rango('de 16:00 a 17:00','16:00','17:00');
  const r = interpretar(texto,[{...regla,expansion:fechas.map(fecha => ({fecha}))},horario]);
  assert.deepEqual(resumir(r),fechas.map(f => ['t3',f,'16:00','17:00']));
  const s = interpretar(texto,[{...regla,pendiente:'fin_recurrencia'},horario]);
  assert.equal(s.pendientes[0].campo,'recurrencia');
  assert.equal(s.clases[0].fecha,null);
});

test('el límite de cien filas bloquea la propuesta sin crear filas adicionales', () => {
  const texto = 'Clases con Julia del Río cada martes de 16:00 a 17:00';
  const regla = {tipo:'recurrencia',texto:'cada martes',expansion:Array.from({length:101},(_,i) => ({fecha:new Date(Date.UTC(2026,11,15+i*7)).toISOString().slice(0,10)}))};
  const r = interpretar(texto,[regla,rango('de 16:00 a 17:00','16:00','17:00')]);
  assert.equal(r.clases.length,0);
  assert.equal(r.pendientes[0].campo,'cantidad');
});

test('un colectivo en la siguiente cláusula recupera los alumnos anteriores y requiere aclarar un horario compartido', () => {
  const r = interpretar('Clases con Nerea Montiel y Gael Prado el martes y jueves de 16:00 a 17:00 y también el viernes para los dos',[
    fecha('martes','2026-12-08'),fecha('jueves','2026-12-10'),rango('de 16:00 a 17:00','16:00','17:00'),fecha('viernes','2026-12-11'),
  ]);
  assert.deepEqual(resumir(r),[
    ['t1','2026-12-08','16:00','17:00'],['t2','2026-12-10','16:00','17:00'],
    ['t1','2026-12-11','16:00','17:00'],['t2','2026-12-11','16:00','17:00'],
  ]);
  assert.equal(r.pendientes[0].campo,'grupo');
});

test('el artículo singular permite encadenar y el total explícito sí limita', () => {
  const texto = 'programa una clase con Nerea Montiel el jueves de 14:00 a 15:00 luego tenemos una clase con Julia del Río el viernes de 16:00 a 17:00';
  const evidencia = [
    fecha('jueves','2026-12-10'),rango('de 14:00 a 15:00','14:00','15:00'),
    fecha('viernes','2026-12-11'),rango('de 16:00 a 17:00','16:00','17:00'),
  ];
  const r = interpretar(texto,evidencia);
  assert.equal(r.clases.length,2);
  assert.deepEqual(r.pendientes,[]);
  assert.equal(detectarCantidad(texto),null);
  assert.equal(detectarCantidad('para un alumno y en total una'),1);
  assert.equal(detectarCantidad('quiero una clase en total'),1);
  assert.equal(detectarCantidad('en total serán 12'),12);
  const s = interpretar(texto + ' en total debe ser una',evidencia);
  assert.equal(s.clases.length,0);
  assert.equal(s.pendientes[0].campo,'cantidad');
});

test('conserva las dos filas claras y pregunta ambos valores ante un total contradictorio', () => {
  const r = interpretar('programa seis clases con Nerea Montiel el jueves de 14:00 a 15:00 luego con Julia del Río el viernes de 16:00 a 17:00 en total tienen que ser 12',[
    fecha('jueves','2026-12-10'),rango('de 14:00 a 15:00','14:00','15:00'),
    fecha('viernes','2026-12-11'),rango('de 16:00 a 17:00','16:00','17:00'),
  ]);
  assert.equal(r.clases.length,2);
  assert.equal(r.pendientes[0].campo,'cantidad');
  assert.match(r.pendientes[0].motivo,/6 o 12/);
});

test('cuenta los segmentos locales sin confundirlos con el total', () => {
  const r = interpretar('dos sesiones con Nerea Montiel el jueves a las 14:00 y a las 16:00 por media hora luego dos sesiones con Julia del Río el viernes a las 15:00 y a las 17:00 por una hora en total cuatro',[
    fecha('jueves','2026-12-10'),reloj('14:00','14:00'),reloj('16:00','16:00'),duracion('media hora',30),
    fecha('viernes','2026-12-11'),reloj('15:00','15:00'),reloj('17:00','17:00'),duracion('una hora',60),
  ]);
  assert.deepEqual(r.pendientes,[]);
  assert.equal(r.clases.length,4);
  assert.deepEqual(cantidadesMencionadas('seis clases luego dos clases en total deben ser 8'),[8]);
});

test('asocia fecha previa a la mención y conserva la pregunta exacta de alumno nuevo', () => {
  const r = interpretar('para el día jueves de la proxima semana para un alumno nuevo de 08:00 a 10:00 nada más',[
    fecha('jueves','2026-12-17'),rango('de 08:00 a 10:00','08:00','10:00'),
  ]);
  assert.deepEqual(resumir(r),[[null,'2026-12-17','08:00','10:00']]);
  assert.equal(r.clases[0].alumnoNuevo,'alumno');
  assert.equal(r.pendientes[0].motivo,'¿Cómo se llama el alumno nuevo?');
});

test('un conector dentro de la lista de nombres conserva el horario compartido', () => {
  const r = interpretar('programa para Nerea Montiel y para también para Julia del Río ambos el martes a las 15:00 por una hora',[
    fecha('martes','2026-12-08'),reloj('a las 15:00','15:00'),duracion('una hora',60),
  ]);
  assert.deepEqual(resumir(r),[['t1','2026-12-08','15:00','16:00'],['t3','2026-12-08','15:00','16:00']]);
  assert.equal(r.pendientes[0].campo,'grupo');
});

test('el siguiente nombre y día heredan el rango aunque el conector solo sea y', () => {
  const r = interpretar('Nerea Montiel el jueves de 08:00 a 10:00 y para Julia del Río el viernes a la misma hora',[
    fecha('jueves','2026-12-10'),rango('de 08:00 a 10:00','08:00','10:00'),fecha('viernes','2026-12-11'),
  ]);
  assert.deepEqual(resumir(r),[['t1','2026-12-10','08:00','10:00'],['t3','2026-12-11','08:00','10:00']]);
  assert.deepEqual(r.pendientes,[]);
});

test('si un horario abarca más de cuatro horas conserva un final por confirmar', () => {
  const ambiguo = interpretar('el viernes con Nerea Montiel de 08:00 hasta las diez de la noche',[
    fecha('viernes','2026-12-11'),
    rango('de 08:00 hasta las diez de la noche','08:00',undefined,{
      relojFin:{hora:10,minuto:0},finPropuesto:'22:00',confirmaDuracion:true,
      problema:'¿Termina a las diez de la mañana o de la noche?',
    }),
  ]);
  const explicito = interpretar('el viernes con Nerea Montiel a las 09:00 por cinco horas',[
    fecha('viernes','2026-12-11'),reloj('a las 09:00','09:00'),duracion('cinco horas',300),
  ]);
  assert.equal(ambiguo.pendientes[0].campo,'ampm');
  assert.equal(ambiguo.pendientes[0].motivo,'¿Termina a las diez de la mañana o de la noche?');
  assert.equal(ambiguo.clases[0].fin,null);
  assert.equal(ambiguo.clases[0].finPropuesto,'22:00');
  assert.equal(explicito.pendientes[0].campo,'fin');
  assert.equal(explicito.clases[0].fin,null);
  assert.equal(explicito.clases[0].duracionMin,null);
  assert.equal(explicito.clases[0].finPropuesto,'14:00');
  assert.equal(explicito.clases[0].duracionPropuesta,300);
});

test('conserva la posición de dos alumnos nuevos separados por una introducción de segunda clase', () => {
  const r = interpretar('programa dos clases una el jueves de 13:00 a 14:00 para un alumno nuevo y la otra el viernes de 09:00 a 10:00 para una alumna nueva',[
    fecha('jueves','2026-12-10'),rango('de 13:00 a 14:00','13:00','14:00'),
    fecha('viernes','2026-12-11'),rango('de 09:00 a 10:00','09:00','10:00'),
  ]);
  assert.deepEqual(resumir(r),[[null,'2026-12-10','13:00','14:00'],[null,'2026-12-11','09:00','10:00']]);
  assert.equal(r.pendientes[0].motivo,'¿Cómo se llama el alumno nuevo?');
  assert.equal(r.pendientes[1].motivo,'¿Cómo se llama la alumna nueva?');
});

test('también puede heredar el período del rango anterior con horas distintas', () => {
  const t = 'Julia del Río el lunes de 16:30 a 18:30 y el martes de tres a cinco también';
  const evidencia = [
    fecha('lunes','2026-12-07'),rango('de 16:30 a 18:30','16:30','18:30'),
    fecha('martes','2026-12-08'),rango('de tres a cinco',undefined,undefined,{
      relojInicio:{hora:3,minuto:0},relojFin:{hora:5,minuto:0},pendiente:'ampm',
    }),
  ];
  const r = interpretar(t,evidencia);
  assert.deepEqual(resumir(r),[['t3','2026-12-07','16:30','18:30'],['t3','2026-12-08','15:00','17:00']]);
  assert.deepEqual(r.pendientes,[]);
  const s = interpretar(t.replace(' también',''),evidencia);
  assert.equal(s.clases[1].inicio,null);
  assert.equal(s.clases[1].fin,null);
  assert.equal(s.pendientes[0].campo,'ampm');
});

test('un rango que cruza el mediodía no fija el período del siguiente', () => {
  const r = interpretar('Julia del Río el lunes de 11:00 a 13:00 y el martes de dos a tres también',[
    fecha('lunes','2026-12-07'),rango('de 11:00 a 13:00','11:00','13:00'),
    fecha('martes','2026-12-08'),rango('de dos a tres',undefined,undefined,{
      relojInicio:{hora:2,minuto:0},relojFin:{hora:3,minuto:0},pendiente:'ampm',
    }),
  ]);
  assert.deepEqual(resumir(r),[['t3','2026-12-07','11:00','13:00'],['t3','2026-12-08',null,null]]);
  assert.equal(r.pendientes[0].campo,'ampm');
});

test('un horario compartido entre fechas y alumnos pide el reparto en ausencia de una instrucción explícita', () => {
  const texto = 'el lunes miércoles y viernes para Nerea Montiel, para Gael Prado y para Julia del Río de 15:00 a 16:00';
  const evidencia = [
    fecha('lunes','2026-12-07'),fecha('miércoles','2026-12-09'),fecha('viernes','2026-12-11'),
    rango('de 15:00 a 16:00','15:00','16:00'),
  ];
  const r = interpretar(texto,evidencia);
  assert.deepEqual(r.clases,[]);
  assert.equal(r.pendientes[0].motivo,'¿Cada uno los tres días o uno por día?');
  const uno = interpretar(texto + ' uno por día',evidencia);
  assert.deepEqual(resumir(uno),[
    ['t1','2026-12-07','15:00','16:00'],['t2','2026-12-09','15:00','16:00'],['t3','2026-12-11','15:00','16:00'],
  ]);
  const todos = interpretar(texto + ' cada uno los tres días',evidencia);
  assert.equal(todos.clases.length,9);
  assert.equal(todos.pendientes[0].campo,'grupo');
});

test('los horarios locales de varias reglas se asocian con sus fechas y fuentes consumidas', () => {
  const {identidadTiempo} = require('./asociacion.cjs');
  const texto = 'Julia del Río los martes de 15:00 a 16:00 y los jueves de 17:00 a 18:00';
  const pMartes = [texto.indexOf('de 15:00'),texto.indexOf('16:00') + 5];
  const pJueves = [texto.indexOf('de 17:00'),texto.indexOf('18:00') + 5];
  const r = interpretar(texto,[
    {tipo:'recurrencia',texto:'los martes',posicionHorario:pMartes,
      idEvidencia:'matutina',expansion:[{fecha:'2026-12-08'},{fecha:'2026-12-15'}]},
    rango('de 15:00 a 16:00','15:00','16:00'),
    {tipo:'recurrencia',texto:'los jueves',posicionHorario:pJueves,
      expansion:[{fecha:'2026-12-10'},{fecha:'2026-12-17'}]},
    rango('de 17:00 a 18:00','17:00','18:00'),
  ]);
  assert.deepEqual(resumir(r),[
    ['t3','2026-12-08','15:00','16:00'],['t3','2026-12-10','17:00','18:00'],
    ['t3','2026-12-15','15:00','16:00'],['t3','2026-12-17','17:00','18:00'],
  ]);
  assert.deepEqual(r.clases[0].fuentesTiempo,['matutina']);
  const inicio = texto.indexOf('los jueves');
  assert.deepEqual(r.clases[1].fuentesTiempo,[identidadTiempo({tipo:'recurrencia',posicion:[inicio,inicio+'los jueves'.length]})]);
});

test('conserva como evidencia la fecha conflictiva sin sustituirla por una fecha posterior', () => {
  const r = interpretar('viernes un día después del feriado para Julia del Río y el lunes a las 14:00 por una hora',[
    fecha('viernes un día después del feriado',undefined,{
      conflictoFecha:true,problema:'¿Quieres el día después del feriado o el viernes?',fechaOpciones:['2026-12-10','2026-12-11'],
    }),
    fecha('lunes','2026-12-14'),reloj('a las 14:00','14:00'),duracion('una hora',60),
  ]);
  assert.deepEqual(resumir(r),[['t3',null,'14:00','15:00'],['t3','2026-12-14','14:00','15:00']]);
  assert.equal(r.clases[0].problemaFecha,'¿Quieres el día después del feriado o el viernes?');
  assert.equal(r.pendientes[0].campo,'fecha');
});

test('también después del día siguiente no separa el día de su nuevo horario', () => {
  const r = interpretar('Julia del Río el lunes de 16:30 a 18:30 y el martes también de tres a cinco',[
    fecha('lunes','2026-12-07'),rango('de 16:30 a 18:30','16:30','18:30'),
    fecha('martes','2026-12-08'),rango('de tres a cinco',undefined,undefined,{
      relojInicio:{hora:3,minuto:0},relojFin:{hora:5,minuto:0},pendiente:'ampm',
    }),
  ]);
  assert.deepEqual(resumir(r),[['t3','2026-12-07','16:30','18:30'],['t3','2026-12-08','15:00','17:00']]);
});
