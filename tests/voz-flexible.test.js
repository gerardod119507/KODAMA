'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const window={};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/voz.js'),'utf8'),{window});
function pruebasFlexibles(test,assert,api){
  const alumnos=[{id:"demo-1",nombre:"Adrián Quispe Vargas"},{id:"demo-2",nombre:"Elena Rojas Paredes"},{id:"demo-3",nombre:"Nicolás Flores Condori"},{id:"demo-4",nombre:"María del Carmen Salazar"},{id:"demo-5",nombre:"Jhon David Choque"},{id:"demo-6",nombre:"Sofía Villca Méndez"},{id:"demo-7",nombre:"Ana Pérez"},{id:"demo-8",nombre:"Ana Paredes"}];
  const hoy=new Date("2026-12-03T09:00:00-04:00"),motor=api.crearInterprete(alumnos),t=(s,p)=>motor.turno(s,p?.borrador||null,hoy);
  const nombres="para Adrián Quispe Vargas para Elena Rojas Paredes para Nicolás Flores Condori",fechas="para mañana para el sábado para el viernes",horas="a las tres a las cuatro y a las cinco";
  const esperado="demo-1:2026-12-04:15:00:16:00|demo-2:2026-12-05:16:00:17:00|demo-3:2026-12-04:17:00:18:00";
  const resumen=r=>r.clases.map(c=>[c.alumnoId,c.fecha,c.hora,c.fin].join(":")).join("|");
  for(const [i,partes] of [[nombres,fechas,horas],[nombres,horas,fechas],[fechas,nombres,horas],[fechas,horas,nombres],[horas,fechas,nombres],[horas,nombres,fechas]].entries()){
    test("orden libre "+(i+1),()=>{let r=t("necesito que programes tres clases "+partes.join(" "));assert.equal(r.clases.length,3);assert.equal(r.clases.map(c=>c.alumnoId).join(","),"demo-1,demo-2,demo-3");assert.equal(r.clases.map(c=>c.fecha).join(","),"2026-12-04,2026-12-05,2026-12-04");assert.equal(r.clases.every(c=>!c.hora),true);r=t("todas de una hora",r);r=t("todas de la tarde",r);assert.equal(resumen(r),esperado);assert.equal(r.completo,true);});
  }
  test("nombres cortos con confirmación",()=>{let r=t("agenda tres clases mañana sábado viernes para Adrián para Elena para Nicolás a las 3 a las 4 a las 5");assert.equal(r.clases.length,3);assert.equal(r.candidatos[0].id,"demo-1");r=t("de la tarde",r);r=t("todas de una hora",r);for(let i=0;i<3;i++)r=t("sí",r);assert.equal(resumen(r),esperado);assert.equal(r.completo,true);});
  test("horas enumeradas sin repetir a las",()=>{const r=t("agenda tres clases "+fechas+" "+nombres+" a las 3 4 y 5 de la tarde todas de una hora");assert.equal(resumen(r),esperado);assert.equal(r.completo,true);});
  test("comas y conjunciones",()=>{const r=t("agenda tres clases para mañana, sábado y viernes con Adrián Quispe Vargas, Elena Rojas Paredes y Nicolás Flores Condori a las 15:00, 16:00 y 17:00 durante una hora");assert.equal(resumen(r),esperado);});
  test("rangos por posición no cartesiano",()=>{const r=t("agenda tres clases "+nombres+" "+fechas+" de 15:00 a 16:00 de 16:00 a 17:00 y de 17:00 a 18:00 respectivamente");assert.equal(resumen(r),esperado);assert.equal(r.completo,true);});
  test("cantidad desigual no hace asociaciones parciales",()=>{let r=t("agenda tres clases "+nombres+" para mañana y sábado a las 15:00 16:00 y 17:00");assert.equal(r.completo,false);assert.equal(r.clases.length,0);assert.match(r.respuesta,/cantidades no coinciden/);r=t("fechas mañana sábado viernes",r);assert.equal(r.clases.length,3);r=t("todas de una hora",r);assert.equal(resumen(r),esperado);});
  test("hora compartida y cruces",()=>{const r=t("agenda tres clases "+nombres+" "+fechas+" de 15:00 a 16:00");assert.equal(r.clases.length,3);assert.equal(r.completo,false);assert.match(r.respuesta,/superponen/);});
  test("cuarto no es segunda hora",()=>{const r=t("agenda dos clases para Adrián Quispe Vargas y Elena Rojas Paredes mañana y sábado a las tres y cuarto y a las cuatro de la tarde todas de una hora");assert.equal(r.clases.length,2);assert.equal(r.clases[0].horaPendiente.min,15);assert.equal(t("de la tarde",r).clases[0].hora,"15:15");});
  test("transposición",()=>{const r=t("agenda una clase con John David Choque mañana a las 16:00");assert.equal(r.borrador.alumno,null);assert.equal(r.candidatos[0].id,"demo-5");assert.equal(t("sí",r).borrador.alumnoId,"demo-5");});
  test("apellido muy mal dictado requiere confirmar",()=>{const r=t("agenda una clase con Adrián Quispe Zamorano mañana a las 16:00");assert.equal(r.borrador.alumno,null);assert.equal(r.candidatos[0].id,"demo-1");assert.equal(t("sí",r).borrador.alumnoId,"demo-1");});
  test("nombre compuesto",()=>{const r=t("agenda una clase con María del Carmen Salazar mañana a las 16:00");assert.equal(r.borrador.alumnoId,"demo-4");});
  test("una coincidencia casual no basta",()=>{assert.equal(t("agenda una clase con Carlos Quispe Zamorano mañana a las 16:00").candidatos.length,0);});
  test("corregir una hora incompleta",()=>{let r=t("agenda tres clases "+nombres+" "+fechas+" "+horas);r=t("cambia la clase 2 a las siete de la tarde",r);assert.equal(r.clases[1].hora,"19:00");r=t("todas de una hora",r);r=t("de la tarde",r);assert.equal(r.clases[1].fin,"20:00");assert.equal(r.clases[0].hora,"15:00");});
  test("fuera de alcance",()=>{assert.equal(t("agenda tres clases y registra un pago "+nombres+" "+fechas+" "+horas).borrador,null);});
  test("sí no elige entre dos",()=>{const r=t("agenda una clase con Ana mañana a las 16:00");assert.equal(r.candidatos.length,2);assert.equal(t("sí",r).borrador.alumno,null);});
}
pruebasFlexibles(test,assert,window.KodamaVoz);
