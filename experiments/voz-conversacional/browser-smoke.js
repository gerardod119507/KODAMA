/* Se inyecta solo en la copia de CI, nunca se publica. */
(async function(){
  const $=s=>document.getElementById(s),id=s=>$('lab-voz-'+s);
  const assert=(v,m)=>{if(!v)throw Error(m);};
  let etapa='inicio';
  const errores=[];
  window.addEventListener('error',e=>errores.push(String(e.message||'error').slice(0,160)));
  const until=async(fn,msg)=>{for(let i=0;i<400;i++){if(fn())return;await new Promise(r=>setTimeout(r,50));}throw Error(etapa+': '+msg+'; estado actual: '+id('estado').textContent+'; respuesta: '+id('respuesta').textContent.slice(0,240)+'; errores: '+errores.join('; ').slice(0,220));};
  const send=async(text,state)=>{
    assert(!id('enviar').disabled,etapa+': botón enviar deshabilitado');id('texto').value=text;id('enviar').click();
    await until(()=>id('estado').textContent===state,'estado '+state+' tras '+text);
  };
  try{
    assert(!$('voz-probar')&&!$('voz-texto')&&!$('lab-voz-combinacion'),'la sección vieja o el selector de combinaciones siguen en la página');
    assert(!$('lab-voz-seccion').hidden,'laboratorio oculto en web');
    const h=$('hist-voz-activo');assert(h&&!h.checked,'registro debe iniciar desactivado');h.click();assert(KodamaVozHistorial.estado().activo,'no se activó registro');
    etapa='propuesta ficticia';id('abrir').click();
    await until(()=>!id('panel').hidden&&id('estado').textContent==='En espera','carga de módulos');
    const vozAnterior=window.KodamaVoz;
    let llamadasLegadas=0;
    window.KodamaVoz=new Proxy(vozAnterior,{get(objeto,clave){
      if(clave==='crearInterprete'){llamadasLegadas++;throw Error('El laboratorio invocó el intérprete anterior');}
      return Reflect.get(objeto,clave);
    }});
    await send('Mateo Campos tiene clase mañana de 5 a 7 de la noche','Revisión');
    assert(id('clases').textContent.includes('Mateo Campos'),'clase sin verbo inicial no reconocida');
    assert(id('clases').textContent.includes('17:00 a 19:00'),'período omitido en el rango');
    id('confirmar').click();
    await until(()=>id('estado').textContent==='Simulación confirmada','confirmación');
    assert(id('respuesta').textContent.includes('No se escribió'),'confirmación insegura');
    id('reinicio').click();
    assert(!id('clases').children.length,'reinicio');
    etapa='horarios mensuales por día';
    const hoy=new Date();
    const mes=new Date(Date.UTC(hoy.getUTCFullYear(),hoy.getUTCMonth()+1,1));
    const nombreMes=new Intl.DateTimeFormat('es-BO',{month:'long',timeZone:'UTC'}).format(mes);
    const esperadas={2:0,4:0};
    for(const dia=new Date(mes);dia.getUTCMonth()===mes.getUTCMonth();dia.setUTCDate(dia.getUTCDate()+1)){
      const semana=dia.getUTCDay();
      if(semana===2||semana===4)esperadas[semana]++;
    }
    await send('Programa para Mateo Campos los martes de 3 a 4 de la tarde y los jueves de 4 a 5 de la tarde todo el mes de '+nombreMes+' de '+mes.getUTCFullYear(),'Revisión');
    const horarios=[...id('clases').children].map(fila=>fila.textContent);
    assert(horarios.length===esperadas[2]+esperadas[4],'faltan ocurrencias del mes');
    assert(horarios.filter(fila=>fila.includes('15:00 a 16:00')).length===esperadas[2],'horario incorrecto de los martes');
    assert(horarios.filter(fila=>fila.includes('16:00 a 17:00')).length===esperadas[4],'horario incorrecto de los jueves');
    id('reinicio').click();
    etapa='corrección de una clase';
    await send('Agenda dos clases con Mateo Campos mañana de 14:00 a 15:00 y de 16:00 a 17:30','Revisión');
    await send('cambia la segunda a las cinco','Revisión');
    assert(id('clases').children.length===2,'cambió la cantidad de clases');
    assert(id('clases').children[0].textContent.includes('14:00 a 15:00'),'se movió la primera clase');
    assert(id('clases').children[1].textContent.includes('17:00 a 18:30'),'se perdió el período o la duración');
    id('reinicio').click();
    etapa='confirmación de duración larga';
    await send('Agenda una clase con Mateo Campos mañana de 08:00 a 14:00','Faltan datos o hay conflictos');
    assert(id('confirmar').disabled,'se habilitó la simulación con una duración pendiente');
    assert(id('pregunta').textContent.includes('¿Confirmas esa duración?'),'falta la pregunta de duración larga');
    await send('sí confirmo','Revisión');
    assert(id('clases').textContent.includes('08:00 a 14:00'),'duración larga no aceptada');
    id('reinicio').click();
    etapa='aclaraciones de horario';
    await send('Tenemos clase con Elena Rojas mañana a las tres','Faltan datos o hay conflictos');
    assert(/mañana|tarde/.test(id('pregunta').textContent),'falta pregunta de período');
    await send('de la tarde','Faltan datos o hay conflictos');
    assert(/dura|termina/.test(id('pregunta').textContent),'falta pregunta de duración');
    await send('durará una hora','Revisión');
    assert(id('clases').textContent.includes('15:00 a 16:00'),'aclaración no aplicada');
    id('reinicio').click();
    await send('agenda una clase con Mateo Campos y Elena Rojas mañana de 15:00 a 16:00','Faltan datos o hay conflictos');
    assert(id('confirmar').disabled,'solapamiento confirmado');
    id('reinicio').click();
    etapa='dictado simulado';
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
    assert(historial.registros.some(r=>r.tipo==='interpretacion'&&['aclaracion','conflicto'].includes(r.estado)),'registro de dudas');
    $('hist-voz-exportar').click();assert(!$('hist-voz-texto').hidden&&$('hist-voz-texto').value.includes('kodama-voz-pruebas-v1'),'exportación');
    etapa='lecturas autenticadas simuladas';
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
    assert(!KodamaVozHistorial.estado().activo,'la cuenta nueva no debe heredar el consentimiento');
    assert(!$('hist-voz-activo').checked,'consentimiento visible actualizado al cambiar de cuenta');
    assert($('hist-voz-texto').hidden&&!$('hist-voz-texto').value,'exportación anterior descartada al cambiar de cuenta');
    $('hist-voz-activo').click();assert(KodamaVozHistorial.estado().activo,'activación en cuenta simulada');
    await send('agenda una clase con Mateo Campos mañana de 15:00 a 16:00','Revisión');
    id('confirmar').click();await until(()=>id('estado').textContent==='Simulación confirmada','confirmación real simulada');
    assert(calls.filter(x=>x==='listarBloquesRango').length===2,'revalidación');
    assert(calls.every(x=>['listarAlumnos','listarBloquesRango'].includes(x)),'acción inesperada');
    const real=JSON.parse(KodamaVozHistorial.exportar());assert(real.registros.some(r=>r.tipo==='interpretacion'&&r.estado==='confirmado'&&r.modo==='real'),'registro real de confirmación');
    cuenta='';window.dispatchEvent(new StorageEvent('storage',{key:'kodama.sesion'}));
    assert(id('modo').value==='demo'&&!id('clases').children.length,'aislamiento sesión');
    id('cerrar').click();assert(id('panel').hidden&&!id('abrir').hidden,'cierre');
    assert(llamadasLegadas===0,'se usó interpretación legada');
    etapa='caché de módulos';
    await navigator.serviceWorker.ready;
    const modulos=['xstate.umd.min.js','lenguaje-v2.js','decisiones.js','motor.js'];
    const recursos=await Promise.all(modulos.map(nombre=>caches.match('voz-lab/'+nombre)));
    assert(recursos.every(r=>r?.ok),'faltan módulos v2 en caché');
    document.documentElement.dataset.labTest='ok';
  }catch(err){document.documentElement.dataset.labTest='fail';document.documentElement.dataset.labError=String(err.message);}
})();
