'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const window={};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/voz.js'),'utf8'),{window});
function registrarPruebas(test,assert,turno){
  const hoy=new Date("2026-12-02T09:00:00-04:00");
  const t=(s,p=null)=>turno(s,p?.borrador||null,hoy);
  test("nombre completo, fecha relativa y hora oral",()=>{const r=t("Agenda una clase con Lucía Fernández Rojas mañana a las diez de la mañana");assert.equal(r.borrador.alumno,"Lucía Fernández Rojas");assert.equal(r.borrador.fecha,"2026-12-03");assert.equal(r.borrador.hora,"10:00");assert.equal(r.completo,true);});
  test("nombre antes de la orden o sin con",()=>{const r=t("Valentina Mamani Choque tengo una clase mañana a las 16:30");assert.equal(r.borrador.alumno,"Valentina Mamani Choque");assert.equal(r.borrador.hora,"16:30");});
  test("acentos y mayúsculas",()=>{assert.equal(t("CLASE CON CAMILA PENA SALAZAR MAÑANA A LAS 09:15").borrador.alumno,"Camila Peña Salazar");});
  test("nombre después de la hora",()=>{assert.equal(t("agenda una clase mañana a las 4 pm con Diego Condori Flores").borrador.alumno,"Diego Condori Flores");});
  test("dos alumnos homónimos parciales",()=>{const r=t("Agenda una clase con Mateo Quispe mañana a las cuatro de la tarde");assert.equal(r.borrador.alumno,null);assert.equal(r.candidatos.length,2);assert.equal(t("opción 2",r).borrador.alumno,"Mateo Quispe Rojas");});
  test("selección por apellido",()=>{const r=t("Agenda una clase con Mateo Quispe mañana a las cuatro de la tarde");assert.equal(t("Rojas",r).borrador.alumno,"Mateo Quispe Rojas");});
  test("sí no elige entre dos alumnos",()=>{const r=t("Agenda una clase con Mateo mañana a las 16:00");assert.equal(t("sí",r).borrador.alumno,null);});
  test("error fonético requiere confirmar",()=>{const r=t("Agenda una clase con Sofia Bilca Mendes mañana a las 17:00");assert.equal(r.borrador.alumno,null);assert.equal(r.candidatos.length,1);assert.equal(t("sí",r).borrador.alumno,"Sofía Villca Méndez");});
  test("error leve en apellido",()=>{const r=t("Agenda una clase con Valentina Mamanny Choque mañana a las 17:00");assert.equal(r.candidatos[0].nombre,"Valentina Mamani Choque");assert.equal(r.borrador.alumno,null);});
  test("nombre desconocido no inventado",()=>{const r=t("Agenda una clase con Pedro Ximénez mañana a las 17:00");assert.equal(r.borrador.alumno,null);assert.equal(r.candidatos.length,0);assert.match(r.respuesta,/No encontré/);});
  test("nombre corto requiere confirmación",()=>{const r=t("Agenda una clase con Diego mañana a las 17:00");assert.equal(r.candidatos.length,1);assert.equal(t("opción uno",r).borrador.alumno,"Diego Condori Flores");});
  test("fecha y hora primero, alumno después",()=>{const r=t("agenda una clase mañana a las diez");const a=t("Lucía Fernández Rojas",r);assert.equal(a.borrador.alumno,"Lucía Fernández Rojas");assert.equal(a.borrador.hora,null);assert.equal(t("de la mañana",a).borrador.hora,"10:00");});
  test("aclarar hora antes del nombre no borra la fecha",()=>{const r=t("agenda una clase pasado mañana a las diez");const a=t("de la tarde",r);assert.equal(a.borrador.fecha,"2026-12-04");assert.equal(a.borrador.hora,"22:00");assert.equal(a.borrador.alumno,null);});
  test("AM y PM se aclaran en otro turno",()=>{const r=t("agenda una clase con Camila Peña Salazar mañana a las seis");assert.equal(t("pm",r).borrador.hora,"18:00");});
  test("día de mes hablado",()=>{const r=t("Agenda una clase con Nicolás Rivas Paredes el cinco de diciembre a las cuatro y media de la tarde");assert.equal(r.borrador.fecha,"2026-12-05");assert.equal(r.borrador.hora,"16:30");});
  test("día y año hablados",()=>{const r=t("Agenda una clase con Diego Condori Flores el diez de diciembre de dos mil veintiséis a las 18:00");assert.equal(r.borrador.fecha,"2026-12-10");});
  test("fecha numérica y formato 24 horas",()=>{const r=t("agenda una clase con Diego Condori Flores el 04/12/2026 a las 18:45");assert.equal(r.borrador.fecha,"2026-12-04");assert.equal(r.borrador.hora,"18:45");});
  test("fecha ISO",()=>{assert.equal(t("agenda una clase con Diego Condori Flores el 2026-12-05 a las 14:00").borrador.fecha,"2026-12-05");});
  test("día de semana",()=>{assert.equal(t("agenda una clase con Diego Condori Flores el viernes a las 15:30").borrador.fecha,"2026-12-04");});
  test("día de semana con fecha compatible",()=>{assert.equal(t("agenda una clase con Diego Condori Flores viernes 4 de diciembre a las 15:30").borrador.fecha,"2026-12-04");});
  test("fecha contradictoria no seleccionada",()=>{assert.equal(t("agenda una clase con Diego Condori Flores viernes 5 de diciembre a las 15:30").borrador.fecha,null);});
  test("fecha relativa dentro de tres días",()=>{assert.equal(t("agenda una clase con Diego Condori Flores dentro de tres días a las 15:30").borrador.fecha,"2026-12-05");});
  test("fecha imposible",()=>{assert.equal(t("agenda una clase con Diego Condori Flores el 31/02/2027 a las 15:30").borrador.fecha,null);});
  test("fecha pasada",()=>{assert.equal(t("agenda una clase con Diego Condori Flores ayer a las 15:30").borrador.fecha,null);});
  test("minutos hablados",()=>{assert.equal(t("agenda una clase con Diego Condori Flores mañana a las diez y cuarenta y cinco de la mañana").borrador.hora,"10:45");});
  test("menos cuarto",()=>{assert.equal(t("agenda una clase con Diego Condori Flores mañana a las cinco menos cuarto de la tarde").borrador.hora,"16:45");});
  test("menos cuarto ambiguo se aclara",()=>{const r=t("agenda una clase con Diego Condori Flores mañana a las cinco menos cuarto");assert.equal(t("de la tarde",r).borrador.hora,"16:45");});
  test("mediodía y medianoche",()=>{assert.equal(t("agenda una clase con Diego Condori Flores mañana al mediodía").borrador.hora,"12:00");assert.equal(t("agenda una clase con Diego Condori Flores mañana a las doce de la noche").borrador.hora,"00:00");});
  test("hora inválida",()=>{assert.equal(t("agenda una clase con Diego Condori Flores mañana a las 25:00").borrador.hora,null);assert.equal(t("agenda una clase con Diego Condori Flores mañana a las 10:78").borrador.hora,null);});
  test("dos horas distintas",()=>{assert.equal(t("agenda una clase con Diego Condori Flores mañana a las 10 am o a las 16:00").borrador.hora,null);});
  test("corregir alumno por su nombre completo",()=>{const r=t("agenda una clase con Diego Condori Flores mañana a las 16:00");assert.equal(t("no, es Camila Peña Salazar",r).borrador.alumno,"Camila Peña Salazar");});
  test("cancelación",()=>{assert.equal(t("cancela",t("agenda una clase mañana")).borrador,null);});
  test("acciones fuera de alcance",()=>{assert.equal(t("registra un pago con Diego Condori Flores").borrador,null);});
  test("zona horaria Bolivia",()=>{const r=turno("agenda una clase con Diego Condori Flores mañana a las 16:00",null,new Date("2026-12-03T02:30:00Z"));assert.equal(r.borrador.fecha,"2026-12-03");});
}
const ficticios=[
    {id:"demo-01",nombre:"Mateo Quispe Vargas"},
    {id:"demo-02",nombre:"Mateo Quispe Rojas"},
    {id:"demo-03",nombre:"Lucía Fernández Rojas"},
    {id:"demo-04",nombre:"Valentina Mamani Choque"},
    {id:"demo-05",nombre:"Diego Condori Flores"},
    {id:"demo-06",nombre:"Sofía Villca Méndez"},
    {id:"demo-07",nombre:"Camila Peña Salazar"},
    {id:"demo-08",nombre:"Nicolás Rivas Paredes"}
  ];
registrarPruebas(test,assert,window.KodamaVoz.crearInterprete(ficticios).turno);

test("catálogo real simulado: activos, identificadores reales, sin datos extra ni escrituras",async()=>{
  const acciones=[], w={};
  const api={haySesion:()=>true,llamar:async accion=>{acciones.push(accion);return {ok:true,data:{alumnos:[
    {id:"db-17",nombre:"Ana",apellido:"Pérez",archivado:"FALSE",notas:"privado"},
    {id:"db-18",nombre:"Ana",apellido:"Paredes",archivado:false},
    {id:"db-19",nombre:"Luis",apellido:"Mora",archivado:"TRUE"},
    {id:"db-20",nombre:"Eva",apellido:"Díaz",archivado:true}
  ]}};}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/voz.js'),'utf8'),{window:w,KodamaApi:api,KodamaSupabase:{correo:()=>"prueba@example.invalid"}});
  const alumnos=await w.KodamaVoz.cargarCatalogoReal();
  assert.equal(JSON.stringify(alumnos),JSON.stringify([{id:"db-17",nombre:"Ana Pérez"},{id:"db-18",nombre:"Ana Paredes"}]));
  const turno=w.KodamaVoz.crearInterprete(alumnos).turno,hoy=new Date("2026-12-02T09:00:00-04:00");
  assert.equal(turno("agenda una clase con Ana Pérez mañana a las 16:00",null,hoy).borrador.alumnoId,"db-17");
  assert.equal(turno("agenda una clase con Ana mañana a las 16:00",null,hoy).candidatos.length,2);
  assert.equal(turno("agenda una clase con Luis Mora mañana a las 16:00",null,hoy).candidatos.length,0);
  assert.equal(turno("agenda una clase con Mateo Quispe Vargas mañana a las 16:00",null,hoy).candidatos.length,0);
  assert.deepEqual(acciones,["listarAlumnos"]);
});
test("sin sesión, lectura fallida y cambio de cuenta no exponen un catálogo",async()=>{
  let correo="", llamadas=0, ok=false, cambio=false;const w={};
  const api={haySesion:()=>!!correo,llamar:async()=>{llamadas++;if(cambio)correo="otra@example.invalid";return ok?{ok:true,data:{alumnos:[]}}:{ok:false};}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/voz.js'),'utf8'),{window:w,KodamaApi:api,KodamaSupabase:{correo:()=>correo}});
  await assert.rejects(w.KodamaVoz.cargarCatalogoReal(),/sin_sesion/);assert.equal(llamadas,0);
  correo="prueba@example.invalid";await assert.rejects(w.KodamaVoz.cargarCatalogoReal(),/catalogo_no_disponible/);
  ok=true;assert.equal((await w.KodamaVoz.cargarCatalogoReal()).length,0);
  cambio=true;await assert.rejects(w.KodamaVoz.cargarCatalogoReal(),/sin_sesion/);
});
test("el intérprete no usa alumnos de demostración por defecto",()=>{
  const r=window.KodamaVoz.interpretar("agenda una clase con Mateo Quispe Vargas mañana a las 16:00",null,new Date("2026-12-02T09:00:00-04:00"));
  assert.equal(r.candidatos.length,0);assert.equal(r.borrador.alumno,null);
});
