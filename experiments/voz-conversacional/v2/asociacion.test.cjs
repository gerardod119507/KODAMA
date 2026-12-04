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
  assert.deepEqual(r.clases,[]);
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
