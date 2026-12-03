/* Se inyecta solo en la copia de CI, nunca se publica. */
(async function(){
  const $=s=>document.getElementById(s),id=s=>$('lab-voz-'+s);
  const assert=(v,m)=>{if(!v)throw Error(m);};
  const until=async(fn,msg)=>{for(let i=0;i<200;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error(msg);};
  const send=async(text,state)=>{
    id('texto').value=text;id('enviar').click();
    await until(()=>id('estado').textContent===state,'estado '+state+' tras '+text);
  };
  try{
    assert($('voz-probar')&&$('voz-texto'),'intérprete original no encontrado');
    assert(!$('lab-voz-seccion').hidden,'laboratorio oculto en web');
    const h=$('hist-voz-activo');assert(h&&!h.checked,'registro debe iniciar desactivado');h.click();
    id('abrir').click();
    await until(()=>!id('panel').hidden&&id('estado').textContent==='En espera','carga de módulos');
    id('comparar').click();
    await send('agenda una clase con Mateo Campos mañana de 15:00 a 16:00','Revisión');
    assert(id('clases').textContent.includes('Mateo Campos'),'clase no reconocida');
    assert(!id('comparacion').hidden&&id('comparacion').textContent.includes('Intérprete actual'),'comparación');
    id('confirmar').click();
    await until(()=>id('estado').textContent==='Simulación confirmada','confirmación');
    assert(id('respuesta').textContent.includes('No se escribió'),'confirmación insegura');
    id('reinicio').click();
    assert(!id('clases').children.length,'reinicio');
    await send('agenda una clase con Mateo Campos y Elena Rojas mañana de 15:00 a 16:00','Faltan datos o hay conflictos');
    assert(id('confirmar').disabled,'solapamiento confirmado');
    id('reinicio').click();
    // Dictado simulado con dos segmentos finales. No usa micrófono físico.
    window.SpeechRecognition=class{
      start(){setTimeout(()=>{const a={isFinal:true,0:{transcript:'agenda una clase con Mateo Campos'}};this.onresult?.({resultIndex:0,results:[a]});},10);}
      stop(){const a={isFinal:true,0:{transcript:'mañana de 15:00 a 16:00'}};this.onresult?.({resultIndex:1,results:[{},a]});this.onend?.();}
      abort(){}
    };
    id('reinicio').click();
    assert(!id('microfono').disabled,'dictado simulado no disponible');
    id('microfono').click();
    await until(()=>id('estado').textContent==='Escuchando','escucha');
    await new Promise(r=>setTimeout(r,40));id('finalizar').click();
    await until(()=>id('texto').value.includes('15:00'),'texto reconocido');
    assert(id('texto').value.includes('Mateo Campos'),'segmento perdido');
    id('enviar').click();await until(()=>id('estado').textContent==='Revisión','voz a propuesta');
    const historial=JSON.parse(KodamaVozHistorial.exportar());
    assert(historial.registros.some(r=>r.tipo==='dictado'&&r.reconocido?.includes('Mateo Campos')),'registro de dictado');
    assert(historial.registros.some(r=>r.tipo==='interpretacion'&&r.estado==='confirmado'),'registro de confirmación');
    assert(historial.registros.some(r=>r.tipo==='interpretacion'&&r.estado==='aclaracion'),'registro de dudas');
    $('hist-voz-exportar').click();assert(!$('hist-voz-texto').hidden&&$('hist-voz-texto').value.includes('kodama-voz-pruebas-v1'),'exportación');
    // Simular contrato real de lectura, sin acceder a Supabase.
    const calls=[];let cuenta='ficticio@example.invalid';
    KodamaApi.haySesion=()=>Boolean(cuenta);KodamaSupabase.correo=()=>cuenta;
    KodamaApi.llamar=async(action)=>{
      calls.push(action);
      if(action==='listarAlumnos')return {ok:true,data:{alumnos:[{id:'a1',nombre:'Mateo',apellido:'Campos',archivado:''}]}};
      if(action==='listarBloquesRango')return {ok:true,data:[]};
      throw Error('acción no permitida');
    };
    id('modo').value='real';id('modo').dispatchEvent(new Event('change'));
    await send('agenda una clase con Mateo Campos mañana de 15:00 a 16:00','Revisión');
    id('confirmar').click();await until(()=>id('estado').textContent==='Simulación confirmada','confirmación real simulada');
    assert(calls.filter(x=>x==='listarBloquesRango').length===2,'revalidación');
    assert(calls.every(x=>['listarAlumnos','listarBloquesRango'].includes(x)),'acción inesperada');
    cuenta='';window.dispatchEvent(new StorageEvent('storage',{key:'kodama.sesion'}));
    assert(id('modo').value==='demo'&&!id('clases').children.length,'aislamiento sesión');
    id('cerrar').click();assert(id('panel').hidden&&!$('voz-probar').hidden,'cierre');
    document.documentElement.dataset.labTest='ok';
  }catch(err){document.documentElement.dataset.labTest='fail';document.documentElement.dataset.labError=String(err.message);}
})();
