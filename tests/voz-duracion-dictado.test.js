'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const window={};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/voz.js'),'utf8'),{window});
function pruebasNuevas(test,assert,api){
  const alumnos=[{id:"demo-1",nombre:"Mateo Campos"},{id:"demo-2",nombre:"Elías Ponce"},{id:"demo-3",nombre:"Julián Campos"},{id:"demo-4",nombre:"Luciana"},{id:"demo-5",nombre:"Bruno Espejo"},{id:"demo-6",nombre:"Daniel Cejas"}];
  const hoy=new Date("2026-12-03T09:00:00-04:00"),turno=api.crearInterprete(alumnos).turno,t=(s,p)=>turno(s,p?.borrador||null,hoy);
  test("separa dos nombres completos y un fragmento erróneo",()=>{
    let r=t("crea una clase para Mateo Ponce Julián Campos y Mateo Campos para el día lunes martes y miércoles de la siguiente semana a todos de 3 a 4");
    assert.equal(r.clases.length,3);assert.equal(r.clases.map(c=>c.alumnoId||"?").join(","),"?,demo-3,demo-1");assert.equal(r.borrador.grupos[0].consulta,"mateo ponce");
    assert.equal(r.clases.map(c=>c.fecha).join(","),"2026-12-07,2026-12-08,2026-12-09");
    r=t("todas de la tarde",r);assert.equal(r.clases.map(c=>c.hora+"-"+c.fin).join(","),"15:00-16:00,15:00-16:00,15:00-16:00");
    r=t("Elías Ponce",r);assert.equal(r.clases[0].alumnoId,"demo-2");assert.equal(r.completo,true);
  });
  test("siguiente semana no significa el próximo día de esta semana",()=>{const r=t("crea una clase para Daniel Cejas el viernes de la siguiente semana de 15:00 a 16:00");assert.equal(r.clases[0].fecha,"2026-12-11");});
  test("alumnos simultáneos no se confirman como grupo automáticamente",()=>{
    let r=t("crea una clase para Luciana Elías y también para Bruno el día viernes a las 3 de la tarde");
    assert.equal(r.clases.length,3);assert.equal(r.clases[0].alumnoId,"demo-4");assert.match(r.respuesta,/clase grupal/);
    r=t("sí",r);r=t("sí",r);r=t("todas de una hora",r);assert.equal(r.completo,false);assert.match(r.respuesta,/superponen/);
  });
  test("dos horas es duración, incluso si la frase se corta en y",()=>{
    let r=t("programa una clase para Daniel Cejas el día miércoles a las 3 de la tarde 2 horas y");
    assert.equal(r.clases.length,1);assert.equal(r.clases[0].hora,"15:00");assert.equal(r.clases[0].fin,"17:00");assert.equal(r.clases[0].alumnoId,"demo-6");assert.equal(r.completo,false);assert.match(r.respuesta,/parece incompleta/);
    r=t("programa una clase para Daniel Cejas el día miércoles a las 3 de la tarde 2 horas",r);assert.equal(r.clases.length,1);assert.equal(r.clases[0].fin,"17:00");assert.equal(r.completo,true);
  });
  test("duración de una clase no crea una segunda",()=>{const r=t("programa una clase para Daniel Cejas mañana a las 15:00 45 minutos");assert.equal(r.clases.length,1);assert.equal(r.clases[0].fin,"15:45");});
  test("duraciones locales distintas",()=>{const r=t("agenda una clase para Daniel Cejas el viernes a las 3 de la tarde 2 horas y para Mateo Campos el sábado a las 4 de la tarde 30 minutos");assert.equal(r.clases.length,2);assert.equal(r.clases.map(c=>c.fin).join(","),"17:00,16:30");});
  test("un nombre compuesto válido se conserva",()=>{const r=t("crea una clase para Julián Campos el lunes martes y miércoles de la siguiente semana a todos de 3 a 4 de la tarde");assert.equal(r.clases.length,3);assert.equal(r.clases.every(c=>c.alumnoId==="demo-3"),true);});
  test("aclarar rangos colectivos antes de identificar alumnos",()=>{const r=t("crea una clase para Elías y Bruno el lunes y martes de 3 a 4");const a=t("de la tarde",r);assert.equal(a.clases.length,2);assert.equal(a.clases.every(c=>c.hora==="15:00"&&c.fin==="16:00"),true);assert.equal(a.candidatos.length,1);});
}
pruebasNuevas(test,assert,window.KodamaVoz);
