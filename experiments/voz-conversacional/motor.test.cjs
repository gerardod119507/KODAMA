'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {waitFor}=require('xstate'),{crearMotor}=require('./motor.cjs');
const ahora=()=>new Date('2026-12-03T09:00:00-04:00');
const catalogo=[{id:'d1',nombre:'Mateo Campos'},{id:'d2',nombre:'Elena Rojas'},{id:'d3',nombre:'Ana Pérez'},{id:'d4',nombre:'Ana Paredes'}];
const valido=()=>({estado:'valido',conflictos:[],avisos:[]});
const orden='agenda clases con Mateo Campos el lunes de 15:00 a 16:00 y el martes de 17:00 a 19:00 y el miércoles de 13:00 a 14:00';
const estable=s=>!['procesando','clasificar','escuchando','hablando'].includes(s.value);
function setup(opts={}){
  const api={listarAlumnos:async()=>catalogo.map(x=>({...x}))};
  const actor=crearMotor({api,ahora,validar:async()=>valido(),...opts});
  const enviar=async texto=>{actor.send({type:'TEXTO',texto});return waitFor(actor,estable,{timeout:4000});};
  return {actor,enviar};
}
test('XState conserva identificadores, corrige una sola clase y vuelve a validar al confirmar',async()=>{
  let n=0;const {actor,enviar}=setup({validar:async()=>{n++;return valido();}});
  try{let s=await enviar(orden);assert.equal(s.value,'revision');const ids=s.context.clases.map(c=>c.idLocal);
    s=await enviar('cambia la segunda a las seis de la tarde');assert.equal(s.context.clases[1].inicio,'18:00');assert.equal(s.context.clases[1].fin,'20:00');
    assert.deepEqual(s.context.clases.map(c=>c.idLocal),ids);assert.equal(n,2);
    s=await enviar('confirma todas');assert.equal(n,3);assert.equal(s.value,'confirmado');assert.equal(s.context.confirmado,true);assert.match(s.context.respuesta,/No se escribió/);
  }finally{actor.stop();}
});
test('la ausencia de validador independiente bloquea confirmación',async()=>{
  const {actor,enviar}=setup({validar:undefined});try{let s=await enviar(orden);assert.equal(s.value,'aclaracion');assert.equal(s.context.decision.estado,'no_verificado');
    s=await enviar('confirma todas');assert.equal(s.context.confirmado,false);
  }finally{actor.stop();}
});
test('conflicto nuevo al confirmar bloquea aunque la revisión anterior era válida',async()=>{
  let n=0;const {actor,enviar}=setup({validar:async()=>++n===1?valido():{estado:'conflicto',conflictos:['Ocupado'],avisos:[]}});
  try{assert.equal((await enviar(orden)).value,'revision');const s=await enviar('confirma todas');assert.equal(s.value,'aclaracion');assert.equal(s.context.confirmado,false);assert.match(s.context.respuesta,/Ocupado/);}finally{actor.stop();}
});
test('pregunta y contexto de alumnos ambiguos; sí no selecciona entre dos',async()=>{
  const {actor,enviar}=setup();try{let s=await enviar('agenda una clase con Ana mañana de 15:00 a 16:00');assert.equal(s.value,'aclaracion');assert.equal(s.context.candidatos.length,2);assert.ok(s.context.pregunta);
    s=await enviar('sí');assert.equal(s.context.clases[0].alumnoId,null);
    s=await enviar('la segunda');assert.ok(['d3','d4'].includes(s.context.clases[0].alumnoId));assert.equal(s.value,'revision');
  }finally{actor.stop();}
});
test('consultas, ayuda y frase desconocida no destruyen el borrador',async()=>{
  const {actor,enviar}=setup();try{const r=await enviar(orden),ids=r.context.clases.map(c=>c.idLocal);
    let s=await enviar('cuántos alumnos hay');assert.match(s.context.respuesta,/4 alumnos/);assert.equal(s.value,'revision');
    s=await enviar('qué puedes hacer');assert.deepEqual(s.context.clases.map(c=>c.idLocal),ids);
    s=await enviar('cuentame un chiste');assert.deepEqual(s.context.lenguaje,r.context.lenguaje);assert.equal(s.context.confirmado,false);
    s=await enviar('cancela todo');assert.equal(s.value,'esperando');assert.equal(s.context.lenguaje,null);
  }finally{actor.stop();}
});
test('fallos del catálogo y validador, y validador contradictorio, no confirman',async()=>{
  const casos=[
    {api:{listarAlumnos:async()=>{throw Error('sin red');}}},
    {validar:async()=>{throw Error('sin red');}},
    {validar:async()=>({estado:'valido',conflictos:['choque'],avisos:[]})},
    {validar:async()=>null}
  ];
  for(const opts of casos){const {actor,enviar}=setup(opts);try{let s=await enviar(orden);assert.equal(s.context.confirmado,false);assert.notEqual(s.value,'revision');s=await enviar('confirma todas');assert.equal(s.context.confirmado,false);}finally{actor.stop();}}
});
test('cambio de catálogo invalida el borrador antes de confirmar',async()=>{
  let a=catalogo;const {actor,enviar}=setup({api:{listarAlumnos:async()=>a}});
  try{assert.equal((await enviar(orden)).value,'revision');a=catalogo.slice(1);const s=await enviar('confirma todas');assert.equal(s.value,'esperando');assert.equal(s.context.lenguaje,null);assert.equal(s.context.confirmado,false);}finally{actor.stop();}
});
test('reinicio y cambio de sesión descartan resultados asíncronos tardíos',async()=>{
  let resolver;const {actor}=setup({validar:()=>new Promise(r=>{resolver=r;})});
  try{actor.send({type:'TEXTO',texto:orden});await waitFor(actor,s=>s.value==='procesando',{timeout:4000});
    for(let i=0;i<30&&!resolver;i++)await new Promise(r=>setTimeout(r,5));
    assert.equal(typeof resolver,'function');actor.send({type:'CAMBIO_SESION'});resolver(valido());await new Promise(r=>setTimeout(r,20));
    assert.equal(actor.getSnapshot().value,'esperando');assert.equal(actor.getSnapshot().context.lenguaje,null);
  }finally{actor.stop();}
});
test('no se abre el micrófono durante voz hablada y reinicio invalida dictado tardío',async()=>{
  let resolverDictado,resolverVoz,dictados=0;const {actor,enviar}=setup({dictar:()=>{dictados++;return new Promise(r=>{resolverDictado=r;});},hablar:()=>new Promise(r=>{resolverVoz=r;})});
  try{await enviar(orden);actor.send({type:'LEER'});assert.equal(actor.getSnapshot().value,'hablando');actor.send({type:'MICROFONO'});assert.equal(dictados,0);
    resolverVoz();await waitFor(actor,estable,{timeout:4000});
    actor.send({type:'MICROFONO'});assert.equal(actor.getSnapshot().value,'escuchando');actor.send({type:'REINICIAR'});resolverDictado(orden);await new Promise(r=>setTimeout(r,20));assert.equal(actor.getSnapshot().value,'esperando');assert.equal(actor.getSnapshot().context.lenguaje,null);
  }finally{actor.stop();}
});
test('ronda 4: una pregunta sobre el borrador se responde con el borrador y no lo cambia',async()=>{
  const {actor,enviar}=setup();try{const r=await enviar('agenda una clase con Elena Rojas el lunes de 15:00 a 16:00');const antes=r.context.clases;
    const s=await enviar('¿Qué tengo preparado?');assert.match(s.context.respuesta,/Elena Rojas, lunes 7, de 15:00 a 16:00/);assert.deepEqual(s.context.clases,antes);
    const d=await enviar('cámbiala a las 17:00');assert.equal(d.context.clases[0].inicio,'17:00');
    const u=await enviar('deshaz');assert.equal(u.context.clases[0].inicio,'15:00');
  }finally{actor.stop();}
});
test('ronda 4: las preguntas sobre la agenda leen la agenda y «agenda ahí» usa ese día',async()=>{
  const D=require('./decisiones.cjs');
  const api=D.crearAdaptadorSintetico({bloques:[{id:'x1',fecha:'2026-12-04',inicio:'11:00',fin:'12:00',titulo:'',area:'Academia Fractal',alumno_id:'demo-2',archivado:'',estado:'programada'}]});
  const actor=crearMotor({api,ahora,validar:D.validar});
  const enviar=async texto=>{actor.send({type:'TEXTO',texto});return waitFor(actor,estable,{timeout:4000});};
  try{let s=await enviar('¿Qué clases tengo mañana?');assert.match(s.context.respuesta,/clase con Elena Rojas de 11:00 a 12:00/);assert.equal(s.context.fechaContexto,'2026-12-04');
    s=await enviar('Agenda ahí a Mateo Campos de 15:00 a 16:00');assert.deepEqual(s.context.clases.map(c=>[c.fecha,c.inicio,c.fin]),[['2026-12-04','15:00','16:00']]);
    assert.equal(s.context.fechaContexto,null);
  }finally{actor.stop();}
});
test('ronda 4: sin lectura de agenda, la pregunta no inventa respuesta',async()=>{
  const {actor,enviar}=setup();try{const s=await enviar('¿Qué clases tengo mañana?');assert.match(s.context.respuesta,/no puede leer la agenda/);}finally{actor.stop();}
});
