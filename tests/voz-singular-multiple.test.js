'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const window={};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/voz.js'),'utf8'),{window});
function pruebasSingular(test,assert,api){
  // Identidades enteramente sintéticas; reproducen la forma de dictar, no los
  // nombres de la conversación original.
  const alumnos=[{id:"demo-1",nombre:"Mateo Campos Vera"},{id:"demo-2",nombre:"Elías Ponce Díaz"},{id:"demo-3",nombre:"Julián Rivera Torres"},{id:"demo-4",nombre:"Luciana Peña Soto"}];
  const hoy=new Date("2026-12-03T01:44:00-04:00"),turno=api.crearInterprete(alumnos).turno,t=(s,p)=>turno(s,p?.borrador||null,hoy);
  const comprobar=(s,esperado)=>{
    let r=t(s);
    assert.equal(r.clases.length,esperado.length);
    assert.equal(r.completo,false);
    assert.equal(r.clases.map(c=>[c.fecha,c.hora].join(" ")).join("|"),esperado.map(x=>x.slice(1,3).join(" ")).join("|"));
    assert.equal(r.clases.every(c=>c.fin===null&&c.alumnoId===null),true);
    assert.match(r.respuesta,/por confirmar/);
    for(const e of esperado){assert.equal(r.candidatos.length,1);assert.equal(r.candidatos[0].id,e[0]);r=t("sí",r);}
    assert.equal(r.clases.map(c=>c.alumnoId).join(","),esperado.map(e=>e[0]).join(","));
    r=t("todas de una hora",r);
    assert.equal(r.completo,true);
    assert.equal(r.clases.map(c=>c.fin).join(","),esperado.map(e=>e[3]).join(","));
    r=t("confirma todas",r);assert.equal(r.borrador.confirmado,true);assert.match(r.respuesta,/No se guardó ninguna clase/);
  };
  test("singular seguido de tres listas sin comas ni repetir a las",()=>comprobar("programa una clase para Mateo Elías Julián el sábado el domingo y el lunes a las 3 de la tarde 4 de la tarde y 5 de la tarde",[["demo-1","2026-12-05","15:00","16:00"],["demo-2","2026-12-06","16:00","17:00"],["demo-3","2026-12-07","17:00","18:00"]]));
  test("singular y tres alumnos intercalados con también para",()=>comprobar("programa una clase para Mateo para mañana a las 3 de la tarde también para Julián el día domingo a las 4 de la tarde y también para Luciana el día lunes a las 10 de la mañana",[["demo-1","2026-12-04","15:00","16:00"],["demo-3","2026-12-06","16:00","17:00"],["demo-4","2026-12-07","10:00","11:00"]]));
  test("singular y dos alumnos intercalados en días no ordenados",()=>comprobar("programa una clase para Luciana el día domingo a las 3 de la tarde y para Elías el día sábado a las 8 de la mañana",[["demo-4","2026-12-06","15:00","16:00"],["demo-2","2026-12-05","08:00","09:00"]]));
  test("una sola clase mantiene el contrato anterior",()=>{const r=t("programa una clase para Mateo Campos Vera el sábado a las 3 de la tarde");assert.equal(r.borrador.alumnoId,"demo-1");assert.equal(r.borrador.hora,"15:00");assert.equal(r.clases,undefined);});
  test("no expandir alternativas de una clase",()=>{const r=t("programa una clase para Mateo Campos Vera el sábado a las 10 am o a las 16:00");assert.equal(r.borrador.hora,null);assert.equal(r.clases,undefined);});
  test("no confundir dos expresiones de la misma fecha con dos clases",()=>{const r=t("programa una clase para Mateo Campos Vera mañana viernes a las 16:00");assert.equal(r.borrador.fecha,"2026-12-04");assert.equal(r.clases,undefined);});
  test("dos horarios sin repetir a las con la misma fecha",()=>{const r=t("programa una clase para Mateo Campos Vera el sábado a las 15:00 y 17:00");assert.equal(r.clases.length,2);assert.equal(r.clases.map(c=>c.hora).join(","),"15:00,17:00");assert.equal(r.clases.every(c=>c.alumnoId==="demo-1"),true);});
  test("dos días con el mismo horario",()=>{const r=t("programa una clase para Mateo Campos Vera el sábado y el domingo a las 15:00");assert.equal(r.clases.length,2);assert.equal(r.clases.map(c=>c.fecha).join(","),"2026-12-05,2026-12-06");});
  test("nombre parcial ambiguo nunca se elige automáticamente",()=>{const m=api.crearInterprete([...alumnos,{id:"demo-5",nombre:"Mateo García Soto"}]);const r=m.turno("programa una clase para Mateo el sábado a las 3 de la tarde y para Luciana el domingo a las 4 de la tarde",null,hoy);assert.equal(r.clases.length,2);assert.equal(r.candidatos.length,2);assert.equal(r.clases[0].alumnoId,null);assert.equal(m.turno("sí",r.borrador,hoy).clases[0].alumnoId,null);});
  test("singular no salta el bloqueo de cantidades",()=>{const r=t("programa una clase para Mateo Elías Julián el sábado y el domingo a las 3 de la tarde 4 de la tarde y 5 de la tarde");assert.equal(r.completo,false);assert.equal(r.clases.length,0);assert.match(r.respuesta,/cantidades no coinciden/);});
}
pruebasSingular(test,assert,window.KodamaVoz);
