'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const crear=require('../js/voz-historial.js');
function entorno(){
  const db=new Map();let cuenta='cuenta:prueba@example.invalid',n=0,t=0;
  const storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
  const h=crear({storage:()=>storage,scope:()=>cuenta,now:()=>new Date(1000*t++),id:()=>String(++n)});
  return {h,cambiar:v=>cuenta=v,recargar:()=>crear({storage:()=>storage,scope:()=>cuenta}),db};
}
test('no registra sin activar',()=>{const {h,db}=entorno();assert.equal(h.iniciar('dictado'),null);assert.equal(db.size,0);});
test('persistencia, exportación, error parcial, respuesta y nota sin IDs de alumnos',()=>{
  const {h,recargar}=entorno();h.activar(true);
  const a=h.iniciar('dictado',{motor:'actual',modo:'web',origen:'voz'});
  assert.ok(h.terminar(a,{estado:'error',reconocido:'Mateo ma',detalle:'network'}));
  const b=h.iniciar('interpretacion',{motor:'laboratorio',modo:'demo',origen:'voz',entrada:'agenda con Mateo mañana'});
  h.terminar(b,{estado:'aclaracion',respuesta:'Falta hora',pregunta:'¿A qué hora?',clases:[{alumno:'Mateo',alumnoId:'privado',fecha:'2026-12-04'}]});
  h.anotar(a.id,'Mateo mañana');const x=JSON.parse(recargar().exportar());
  assert.equal(x.registros.length,2);assert.equal(x.registros[0].reconocido,'Mateo ma');assert.equal(x.registros[0].esperado,'Mateo mañana');
  assert.equal(x.registros[1].pregunta,'¿A qué hora?');assert.ok(!JSON.stringify(x).includes('privado'));assert.ok(!JSON.stringify(x).includes('example.invalid'));
});
test('separación por cuenta y rechazo de resultados tardíos',()=>{
  const {h,cambiar}=entorno();h.activar(true);const a=h.iniciar('dictado');
  cambiar('cuenta:otra@example.invalid');assert.equal(h.estado().activo,false);assert.equal(h.estado().registros.length,0);
  assert.equal(h.terminar(a,{reconocido:'privado'}),false);
  h.activar(true);h.iniciar('dictado');cambiar('cuenta:prueba@example.invalid');assert.equal(h.estado().registros.length,1);assert.equal(h.estado().registros[0].reconocido,undefined);
});
test('desactivar y borrar invalidan intentos pendientes',()=>{
  const {h}=entorno();h.activar(true);const a=h.iniciar('dictado');
  h.activar(false);h.activar(true);assert.equal(h.terminar(a,{reconocido:'tarde'}),false);assert.equal(h.estado().registros[0].estado,'interrumpido');
  const b=h.iniciar('dictado');h.borrar();assert.equal(h.terminar(b,{reconocido:'tarde'}),false);assert.equal(h.estado().registros.length,0);assert.equal(h.estado().activo,true);
});
test('límite no elimina registros antiguos',()=>{const {h}=entorno();h.activar(true);for(let i=0;i<500;i++)assert.ok(h.iniciar('dictado'));assert.equal(h.iniciar('dictado'),null);assert.equal(h.estado().registros.length,500);assert.match(h.estado().aviso,/lleno/);});
test('fallo de almacenamiento no impide pruebas',()=>{const h=crear({storage:()=>{throw Error('bloqueado')},scope:()=> 'demo'});assert.equal(h.activar(true),false);assert.equal(h.iniciar('dictado'),null);assert.equal(h.estado().disponible,false);});
test('dictado registra resultado exitoso y parcial de error',async()=>{
  const {h}=entorno();h.activar(true);const window={KodamaVozHistorial:h,isSecureContext:true};
  let rec;window.SpeechRecognition=class{constructor(){rec=this;}start(){}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/voz.js'),'utf8'),{window});
  const a=window.KodamaVoz.dictar({motor:'laboratorio',modo:'demo'});
  rec.onresult({resultIndex:0,results:[{isFinal:true,0:{transcript:'primera prueba'}}]});rec.onend();assert.equal(await a,'primera prueba');
  const b=window.KodamaVoz.dictar({motor:'actual',continuacion:true});
  rec.onresult({resultIndex:0,results:[{isFinal:true,0:{transcript:'frase cortada'}}]});rec.onerror({error:'network'});await assert.rejects(b,/network/);
  const rows=h.estado().registros;assert.equal(rows[0].reconocido,'primera prueba');assert.equal(rows[0].motor,'laboratorio');assert.equal(rows[1].reconocido,'frase cortada');assert.equal(rows[1].estado,'error');assert.equal(rows[1].continuacion,true);
});
