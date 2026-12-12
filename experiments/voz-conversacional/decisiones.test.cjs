'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {crearAdaptadorReal,crearAdaptadorSintetico,validar,rangos,fechaHoy}=require('./decisiones.cjs');
const ahora=new Date('2026-12-03T01:00:00Z');
const clase=(x={})=>({idLocal:'c1',alumnoId:'demo-1',alumno:'Mateo Campos',fecha:'2026-12-03',inicio:'15:00',fin:'16:00',duracionMin:60,candidatos:[],...x});
const bloque=(x={})=>({id:'b1',fecha:'2026-12-03',inicio:'14:30',fin:'15:30',estado:'programada',archivado:'',...x});
const ejecutar=(adaptador,clases=[clase()],pendientes=[])=>validar({adaptador,clases,pendientes,ahora});
test('zona boliviana, rangos agrupados y consulta de cobertura limitada',()=>{
  assert.equal(fechaHoy(ahora),'2026-12-02');
  assert.deepEqual(rangos(['2026-12-10','2026-12-03','2027-01-04','2026-12-10']),[{desde:'2026-12-03',hasta:'2026-12-10'},{desde:'2027-01-04',hasta:'2027-01-04'}]);
});
test('agenda libre, adyacencia y duración correcta',async()=>{
  const a=crearAdaptadorSintetico({bloques:[bloque({fin:'15:00'}),bloque({id:'b2',inicio:'16:00',fin:'17:00'})]});
  assert.equal((await ejecutar(a)).estado,'valido');
});
test('solape con bloque real, dictado, movido y otras áreas; cancelados y archivados no bloquean',async()=>{
  for(const estado of ['programada','dictada','movida'])assert.equal((await ejecutar(crearAdaptadorSintetico({bloques:[bloque({estado})]}))).estado,'conflicto');
  assert.equal((await ejecutar(crearAdaptadorSintetico({bloques:[bloque({estado:'cancelada'}),bloque({id:'b2',archivado:'TRUE'})]}))).estado,'valido');
});
test('colisión interna y grupos no confirmables',async()=>{
  const a=crearAdaptadorSintetico();
  const r=await ejecutar(a,[clase(),clase({idLocal:'c2',alumnoId:'demo-2',alumno:'Elena Rojas'})]);assert.equal(r.estado,'conflicto');assert.match(r.conflictos[0],/grupal/);
});
test('identidad ausente, archivada, renombrada y duración falsa no pasan',async()=>{
  const a=crearAdaptadorSintetico({alumnos:[{id:'demo-1',nombre:'Mateo',apellido:'Campos',archivado:'TRUE'}]});
  assert.equal((await ejecutar(a)).estado,'pendiente');
  const b=crearAdaptadorSintetico();
  for(const c of [clase({alumnoId:'inexistente'}),clase({alumno:'Otro'}),clase({duracionMin:20}),clase({fecha:'2026-02-30'}),clase({fecha:'2026-12-01'}),clase({fin:'25:00'}),clase({candidatos:[{}]})])assert.equal((await ejecutar(b,[c])).estado,'pendiente');
  assert.equal((await ejecutar(b,[clase()], [{campo:'inicio'}])).estado,'pendiente');
  assert.equal((await ejecutar(b,[clase(),clase()])).estado,'pendiente');
  assert.equal((await ejecutar(b,Array.from({length:101},(_,i)=>clase({idLocal:'c'+i})))).estado,'pendiente');
});
test('agenda incompleta, duplicada, sin cobertura y errores cierran la confirmación',async()=>{
  const a=crearAdaptadorSintetico();
  for(const listado of [
    async()=>{throw Error('sin red');},
    async()=>({completo:false,bloques:[]}),
    async()=>({desde:'2026-12-01',hasta:'2026-12-01',completo:true,bloques:[]}),
    async r=>({...r,completo:true,bloques:[{id:'b',fecha:r.desde,inicio:'15:00',fin:'16:00'},{id:'b',fecha:r.desde,inicio:'15:00',fin:'16:00'}]}),
    async r=>({...r,completo:true,bloques:[{id:'b',fecha:'2026-12-30',inicio:'15:00',fin:'16:00'}]})
  ])assert.equal((await ejecutar({...a,listarBloquesRango:listado})).estado,'no_verificado');
  for(const b of [bloque({inicio:'99:00'}),bloque({estado:'desconocido'}),bloque({archivado:null})])assert.equal((await ejecutar(crearAdaptadorSintetico({bloques:[b]}))).estado,'no_verificado');
});
test('adaptador real: lista blanca de lecturas, datos mínimos, catálogo fresco y sesión',async()=>{
  let cuenta='demo',ocupado=false;const acciones=[];
  const api={llamar:async(accion,p)=>{
    acciones.push(accion);
    if(accion==='listarAlumnos')return {ok:true,data:{alumnos:[{id:'demo-1',nombre:'Mateo',apellido:'Campos',archivado:'',tutor_telefono:'no copiar'}]}};
    assert.equal(accion,'listarBloquesRango');assert.deepEqual(p,{desde:'2026-12-03',hasta:'2026-12-03'});
    return {ok:true,data:ocupado?[bloque({notas:'no copiar'})]:[]};
  }};
  const a=crearAdaptadorReal({api,identidad:()=>cuenta});
  const c=await a.listarAlumnos();assert.deepEqual(c,[{id:'demo-1',nombre:'Mateo Campos'}]);
  assert.deepEqual(Object.keys(a).sort(),['listarAgenda','listarAlumnos','listarBloquesRango','verificarSesion']);
  assert.equal((await validar({clases:[clase()],pendientes:[],ahora,adaptador:a,catalogo:c})).estado,'valido');
  ocupado=true;assert.equal((await ejecutar(a)).estado,'conflicto');
  cuenta='otra';assert.equal((await ejecutar(a)).estado,'no_verificado');
  assert.ok(acciones.every(x=>['listarAlumnos','listarBloquesRango'].includes(x)));
});
test('no confirma si cambia la sesión durante una lectura ni si falta un catálogo completo',async()=>{
  let cuenta='demo';const a=crearAdaptadorReal({identidad:()=>cuenta,api:{llamar:async()=>{cuenta=null;return {ok:true,data:{alumnos:[]}};}}});
  assert.equal((await ejecutar(a)).estado,'no_verificado');
  const b=crearAdaptadorReal({identidad:()=> 'demo',api:{llamar:async()=>({ok:true,data:{}})}});
  assert.equal((await ejecutar(b)).estado,'no_verificado');
});
test('cancelación asíncrona invalida respuesta tardía',async()=>{
  const controller=new AbortController();const a=crearAdaptadorSintetico();let resolve;
  const r=validar({adaptador:{...a,listarBloquesRango:()=>new Promise(r=>{resolve=r;})},ahora,clases:[clase()],pendientes:[],signal:controller.signal});
  while(!resolve)await new Promise(r=>setTimeout(r,1));controller.abort();resolve({desde:'2026-12-03',hasta:'2026-12-03',completo:true,bloques:[]});
  await assert.rejects(r,/cancelado/);
});

test('ronda 4: listarAgenda solo lee las dos acciones permitidas y copia lo que se muestra',async()=>{
  const acciones=[];
  const api={llamar:async(accion,p)=>{
    acciones.push(accion);
    if(accion==='listarAlumnos')return {ok:true,data:{alumnos:[{id:'demo-1',nombre:'Mateo',apellido:'Campos',archivado:'',tutor_telefono:'no copiar'}]}};
    assert.equal(accion,'listarBloquesRango');
    return {ok:true,data:[bloque({alumno_id:'demo-1',titulo:'',area:'Academia Fractal',notas:'no copiar',lugar:'no copiar'}),bloque({id:'b9',estado:'cancelada'})]};
  }};
  const a=crearAdaptadorReal({api,identidad:()=>'demo'});
  const r=await a.listarAgenda({desde:'2026-12-03',hasta:'2026-12-03'});
  assert.deepEqual(r,[{id:'b1',fecha:'2026-12-03',inicio:'14:30',fin:'15:30',titulo:'',area:'Academia Fractal',alumnos:['Mateo Campos']}]);
  assert.deepEqual([...new Set(acciones)].sort(),['listarAlumnos','listarBloquesRango']);
  await assert.rejects(()=>a.listarAgenda({desde:'2026-12-01',hasta:'2027-02-01'}));
});
