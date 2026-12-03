'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {waitFor}=require('xstate'),{crearMotor}=require('./motor.cjs'),{crear}=require('./datos-demo.cjs');
const {identificar}=require('./gramatica.cjs');
const window={};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../js/voz.js'),'utf8'),{window});
const parser=window.KodamaVoz,hoy=()=>new Date('2026-12-03T09:00:00-04:00');
function setup(opts={}){
  const {api,llamadas}=crear(opts);
  const actor=crearMotor({api,parser,ahora:hoy,...opts.adaptadores});
  const enviar=async texto=>{actor.send({type:'TEXTO',texto});return waitFor(actor,s=>!['procesando','clasificar','escuchando','hablando'].includes(s.value),{timeout:3000});};
  return {actor,enviar,llamadas};
}
const orden='Agenda clases con Lucía Fernández Rojas el lunes de 15:00 a 16:00 y el martes de 17:00 a 19:00';
test('gramática de control separada',()=>{assert.equal(identificar('¿Qué puedes hacer?',null),'ayuda');assert.equal(identificar('registra un pago',null),'fuera_de_alcance');assert.equal(identificar('no sé',null),'desconocida');});
test('XState: saludo, agenda múltiple, corrección y confirmación sin escritura',async()=>{
  const {actor,enviar,llamadas}=setup();try{
    assert.equal((await enviar('Hola Kodama')).value,'esperando');
    let s=await enviar(orden);assert.equal(s.value,'revision');assert.equal(s.context.clases.length,2);
    s=await enviar('mejor cambia la del martes para las seis de la tarde');assert.equal(s.context.clases[1].hora,'18:00');assert.equal(s.context.clases[1].fin,'20:00');
    s=await enviar('confirma todas');assert.equal(s.value,'confirmado');assert.equal(s.context.confirmado,true);
    assert.equal(llamadas.every(x=>['listarAlumnos','listarBloquesDia'].includes(x)),true);
  }finally{actor.stop();}
});
test('ambigüedad y selección de alumno con contexto',async()=>{
  const {actor,enviar}=setup();try{let s=await enviar('Agenda clases con Mateo Quispe el lunes de 15:00 a 16:00');assert.equal(s.value,'aclaracion');assert.equal(s.context.candidatos.length,2);s=await enviar('opción 2');assert.equal(s.value,'revision');assert.equal(s.context.clases[0].alumnoId,'demo-2');}finally{actor.stop();}
});
test('no permite confirmar con cruces',async()=>{
  const {actor,enviar}=setup({bloques:[{fecha:'2026-12-07',inicio:'15:30',fin:'16:30',estado:'programada'}]});try{let s=await enviar(orden);assert.equal(s.value,'aclaracion');assert.match(s.context.respuesta,/ya existe un bloque/);s=await enviar('confirma todas');assert.equal(s.context.confirmado,false);}finally{actor.stop();}
});
test('consulta y ayuda preservan borrador',async()=>{
  const {actor,enviar}=setup();try{await enviar(orden);const s=await enviar('cuántos alumnos hay');assert.match(s.context.respuesta,/4 alumnos/);assert.equal(s.context.clases.length,2);assert.equal(s.value,'revision');}finally{actor.stop();}
});
test('cancelar reinicia sin mutación',async()=>{
  const {actor,enviar}=setup();try{await enviar(orden);const s=await enviar('cancela todo');assert.equal(s.context.borrador,null);assert.equal(s.value,'esperando');}finally{actor.stop();}
});
test('micrófono simulado y respuesta hablada no se solapan',async()=>{
  const leido=[];const {actor}=setup({adaptadores:{dictar:async()=>orden,hablar:async texto=>{leido.push(texto);}}});try{actor.send({type:'MICROFONO'});await waitFor(actor,s=>s.value==='revision',{timeout:3000});actor.send({type:'LEER'});await waitFor(actor,s=>s.value==='revision',{timeout:3000});assert.equal(leido.length,1);assert.match(leido[0],/2 clase/);}finally{actor.stop();}
});
test('reiniciar invalida el resultado asíncrono anterior',async()=>{
  let resolver;const {actor}=setup({adaptadores:{dictar:()=>new Promise(r=>{resolver=r;})}});try{actor.send({type:'MICROFONO'});await waitFor(actor,s=>s.value==='escuchando',{timeout:3000});actor.send({type:'REINICIAR'});resolver(orden);await new Promise(r=>setTimeout(r,30));assert.equal(actor.getSnapshot().value,'esperando');assert.equal(actor.getSnapshot().context.borrador,null);}finally{actor.stop();}
});
test('fallo de catálogo no confirma ni ejecuta',async()=>{
  const {actor,enviar}=setup({adaptadores:{api:{listarAlumnos:async()=>{throw new Error('sin red')},listarBloquesDia:async()=>[]}}});try{const s=await enviar(orden);assert.equal(s.value,'error');assert.equal(s.context.confirmado,false);}finally{actor.stop();}
});
