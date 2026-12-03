'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const G=require('../experiments/voz-conversacional/gramatica.cjs');
const L=require('../experiments/voz-conversacional/lenguaje.cjs');
const window={};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/voz.js'),'utf8'),{window});
const catalogo=[
  {id:'d1',nombre:'Mateo Campos'}, {id:'d2',nombre:'Elena Rojas'},
  {id:'d3',nombre:'Nicolás Flores'}, {id:'d4',nombre:'Ana Pérez'},
  {id:'d5',nombre:'Ana Paredes'}, {id:'d6',nombre:'María del Carmen Salazar'},
  {id:'d7',nombre:'Jhon David Choque'}
];
const ahora=new Date('2026-12-03T09:00:00-04:00');
const entrada=texto=>({texto,origen:'texto',ahora,zonaHoraria:L.ZONA});
const crear=()=>L.crearLenguaje({parser:window.KodamaVoz,catalogo});
const turno=(m,t,r)=>m.interpretar(entrada(t),r?.estado||null);
const resumen=r=>r.clases.map(c=>[c.alumnoId,c.fecha,c.inicio,c.fin].join(':')).join('|');
const orden='agenda clases con Mateo Campos el lunes de 15:00 a 16:00 y el martes de 17:00 a 19:00 y el miércoles de 13:00 a 14:00';
test('gramáticas: variantes originales y rechazo de coincidencias fuera del inicio',()=>{
  for(const t of ['ponme una clase con Mateo','necesito que agendes una clase con Mateo','quisiera programar clases con Mateo','por favor, programa una clase con Mateo','agenda una clase con Mateo'])assert.equal(G.preparar(t).intencion,'agenda',t);
  assert.equal(G.preparar('qué significa agenda clases').intencion,'desconocida');
  assert.equal(G.preparar('agenda clases y registra un pago').intencion,'fuera_de_alcance');
  assert.equal(G.preparar('a las diez o a las cuatro',{hayBorrador:true}).intencion,'alternativa');
});
test('una fila utiliza lote y completa duración en el turno siguiente',()=>{
  const m=crear(),r=turno(m,'ponme una clase con Mateo Campos mañana a las 15:00');
  assert.equal(r.clases.length,1);
  assert.equal(r.clases[0].alumnoId,'d1');assert.equal(r.clases[0].inicio,'15:00');
  assert.equal(r.clases[0].fin,null);assert.equal(r.listoParaValidar,false);
  const s=turno(m,'una hora cada uno',r);
  assert.equal(s.clases[0].fin,'16:00');assert.equal(s.clases[0].duracionMin,60);
  assert.equal(s.clases[0].idLocal,r.clases[0].idLocal);assert.equal(s.listoParaValidar,true);
});
const nombres='para Mateo Campos para Elena Rojas para Nicolás Flores',fechas='para mañana para el sábado para el viernes',horas='a las tres a las cuatro y a las cinco';
for(const [i,p] of [[nombres,fechas,horas],[nombres,horas,fechas],[fechas,nombres,horas],[fechas,horas,nombres],[horas,fechas,nombres],[horas,nombres,fechas]].entries())test('orden libre '+(i+1),()=>{
  const m=crear();let r=turno(m,'necesito que agendes tres clases '+p.join(' '));
  assert.equal(r.clases.length,3);assert.equal(r.clases.map(c=>c.alumnoId).join(','),'d1,d2,d3');
  assert.equal(r.clases.every(c=>!c.inicio),true);
  r=turno(m,'todas de una hora',r);r=turno(m,'todas de la tarde',r);
  assert.equal(resumen(r),'d1:2026-12-04:15:00:16:00|d2:2026-12-05:16:00:17:00|d3:2026-12-04:17:00:18:00');
  assert.equal(r.listoParaValidar,true);
});
test('nombres consecutivos, rango común y siguiente semana',()=>{
  const m=crear();let r=turno(m,'crea una clase para Mateo Campos Elena Rojas y Nicolás Flores para el día lunes martes y miércoles de la siguiente semana a todos de 3 a 4');
  assert.equal(r.clases.length,3);assert.equal(r.clases.map(c=>c.alumnoId).join(','),'d1,d2,d3');
  assert.equal(r.clases.map(c=>c.fecha).join(','),'2026-12-07,2026-12-08,2026-12-09');
  r=turno(m,'todas de la tarde',r);assert.equal(r.clases.every(c=>c.inicio==='15:00'&&c.fin==='16:00'),true);
});
test('nombre compuesto y coincidencia fonética sin aceptación automática',()=>{
  const m=crear(),r=turno(m,'agenda una clase con María del Carmen Salazar mañana de 16:00 a 17:00');
  assert.equal(r.clases[0].alumnoId,'d6');
  const f=turno(m,'agenda una clase con John David Choque mañana de 16:00 a 17:00');
  assert.equal(f.clases[0].alumnoId,null);assert.equal(f.clases[0].candidatos[0].id,'d7');
  assert.equal(turno(m,'sí',f).clases[0].alumnoId,'d7');
});
test('homónimos no se resuelven por sí, frase ajena conserva candidatos',()=>{
  const m=crear(),r=turno(m,'agenda una clase con Ana mañana de 15:00 a 16:00');
  assert.equal(r.clases[0].candidatos.length,2);
  const s=turno(m,'sí',r);assert.equal(s.clases[0].alumnoId,null);
  const x=turno(m,'cuentame un chiste',s);assert.equal(x.intencion,'desconocida');assert.deepEqual(x.estado,s.estado);
  const f=turno(m,'la segunda',s);assert.ok(['d4','d5'].includes(f.clases[0].alumnoId));
});
test('duración y frase truncada no inventan segunda clase',()=>{
  const m=crear(),r=turno(m,'programa una clase para Mateo Campos el día miércoles a las 3 de la tarde 2 horas y');
  assert.equal(r.clases.length,1);assert.equal(r.clases[0].inicio,'15:00');assert.equal(r.clases[0].fin,'17:00');
  assert.equal(r.listoParaValidar,false);assert.ok(r.pendientes.length);
});
test('cantidades incompatibles no generan asociaciones arbitrarias',()=>{
  const m=crear(),r=turno(m,'agenda tres clases '+nombres+' para mañana y sábado a las 15:00 16:00 y 17:00');
  assert.equal(r.clases.length,0);assert.equal(r.listoParaValidar,false);assert.ok(r.pendientes.some(p=>p.campo==='asociacion'));
});
test('recurrencia de 5 semanas, límite 100 y ninguna confirmación lingüística',()=>{
  const m=crear(),r=turno(m,'agenda diez clases con Mateo Campos cada lunes y miércoles de 15:00 a 16:00 durante cinco semanas');
  assert.equal(r.clases.length,10);assert.equal(r.clases[9].fecha,'2027-01-06');assert.equal(new Set(r.clases.map(c=>c.idLocal)).size,10);
  const s=turno(m,'agenda clases con Mateo Campos cada lunes martes miércoles jueves viernes de 15:00 a 16:00 durante 52 semanas');
  assert.equal(s.clases.length,100);assert.equal(s.listoParaValidar,false);
  assert.equal(turno(m,'confirma todas',s).listoParaValidar,false);
  assert.equal(turno(m,'confirma todas',r).estado.borrador.confirmado,false);
});
test('corregir la segunda y quitarla preserva identificadores restantes y entrada inmutable',()=>{
  const m=crear(),r=turno(m,orden),antes=JSON.stringify(r.estado);
  const s=turno(m,'cambia la segunda a las seis de la tarde',r);
  assert.equal(s.clases[1].inicio,'18:00');assert.equal(s.clases[1].fin,'20:00');
  assert.deepEqual(s.clases.map(c=>c.idLocal),r.clases.map(c=>c.idLocal));assert.equal(JSON.stringify(r.estado),antes);
  const x=turno(m,'quita la segunda',s);assert.equal(x.clases.length,2);
  assert.deepEqual(x.clases.map(c=>c.idLocal),[r.clases[0].idLocal,r.clases[2].idLocal]);
  const y=turno(m,'agrega otra el viernes de 15:00 a 16:00',x);assert.equal(y.clases.length,3);
  assert.deepEqual(y.clases.slice(0,2).map(c=>c.idLocal),x.clases.map(c=>c.idLocal));
  assert.notEqual(y.clases[2].idLocal,r.clases[1].idLocal);
});
test('alternativas, órdenes ajenas y consultas no modifican borrador',()=>{
  const m=crear(),r=turno(m,orden);
  for(const t of ['a las diez o a las cuatro','agenda una clase con Ana a las diez o a las cuatro','guarda todas','registra un pago','cuántos alumnos hay','cuentame un chiste']){
    const s=turno(m,t,r);assert.deepEqual(s.estado,r.estado,t);assert.equal(s.listoParaValidar,false,t);
  }
  const c=turno(m,'confirma todas',r);assert.equal(c.intencion,'confirmar');assert.equal(c.estado.borrador.confirmado,false);
  const f=turno(m,'cancela todo',r);assert.equal(f.estado,null);assert.equal(f.clases.length,0);
});
test('datos faltantes y conflictos internos bloquean la solicitud de revisión',()=>{
  const m=crear(),r=turno(m,'crea una clase para Mateo Campos y Elena Rojas el viernes a las tres de la tarde');
  assert.equal(r.clases.length,2);assert.equal(r.listoParaValidar,false);
  const s=turno(m,'todas de una hora',r);assert.equal(s.listoParaValidar,false);
});
test('límites, zona y origen; no se llama al parser para entradas inválidas',()=>{
  let llamadas=0;const m=L.crearLenguaje({parser:{crearInterprete:()=>({turno:()=>{llamadas++;throw Error('no');}})},catalogo:[]});
  assert.equal(m.interpretar(entrada('x'.repeat(12001))).intencion,'limite');
  assert.equal(m.interpretar({...entrada('agenda clases'),zonaHoraria:'UTC'}).intencion,'entrada_invalida');
  assert.equal(m.interpretar({...entrada('agenda clases'),ahora:new Date(NaN)}).intencion,'entrada_invalida');assert.equal(llamadas,0);
});
