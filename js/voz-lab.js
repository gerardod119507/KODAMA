/* Laboratorio opcional web. Solo el historial optativo conserva pruebas; no modifica datos. */
(function (global) {
  'use strict';
  const doc=global.document;
  const by=id=>doc.getElementById(id);
  const seccion=by('lab-voz-seccion');
  const cap=global.Capacitor;
  if(!seccion||(cap&&typeof cap.getPlatform==='function'&&cap.getPlatform()!=='web'))return;
  const ids=['abrir','carga','panel','modo','ejemplo','texto','microfono','continuar','finalizar','cancelar','enviar','dictado','comparar','estado','respuesta','pregunta','clases','candidatos','decision','comparacion','confirmar','leer','reinicio','cerrar'];
  const e=Object.fromEntries(ids.map(id=>[id,by('lab-voz-'+id)]));
  if(ids.some(id=>!e[id]))return;
  const estados={esperando:'En espera',escuchando:'Escuchando',procesando:'Procesando',aclaracion:'Faltan datos o hay conflictos',revision:'Revisión',confirmado:'Simulación confirmada',hablando:'Leyendo respuesta',error:'Error de verificación'};
  const H=global.KodamaVozHistorial;
  let registroTurno=null;
  function empezarRegistro(datos){try{return H?.iniciar('interpretacion',datos)||null;}catch(_){return null;}}
  function terminarRegistro(token,datos){try{H?.terminar(token,datos);}catch(_){/* el historial no debe bloquear el motor */}}
  let actor=null,subscription=null,capture=false,speaking=false,version=0,sessionVersion=0,loading=null,assetsReady=false,legacy=null,legacyCatalog='',catalog=[],compareTurn=null,dictated=false,oldLocks=[];
  const isBusy=s=>['procesando','escuchando','hablando'].includes(s?.value);
  const session=()=>typeof KodamaApi!=='undefined'&&KodamaApi.haySesion()&&typeof KodamaSupabase!=='undefined'?KodamaSupabase.correo()+':'+sessionVersion:null;
  const oldActive=()=>['voz-finalizar','voz-cancelar'].some(id=>by(id)&&!by(id).hidden);
  function lockOld(){
    oldLocks=['voz-probar','voz-continuar'].map(id=>by(id)).filter(Boolean).map(b=>[b,b.disabled]);
    oldLocks.forEach(([b])=>{b.disabled=true;});
  }
  function unlockOld(){oldLocks.forEach(([b,v])=>{b.disabled=v;});oldLocks=[];}
  const localVoice=()=>global.speechSynthesis?.getVoices().find(v=>v.localService&&/^es(?:[-_]|$)/i.test(v.lang));
  function stopAudio(){
    if(capture)global.KodamaVoz.cancelar();
    if(speaking)global.speechSynthesis?.cancel();
    capture=false;speaking=false;unlockOld();
  }
  function readLocal(text,signal){
    return new Promise((resolve,reject)=>{
      const voice=localVoice();
      if(!voice||!global.SpeechSynthesisUtterance||signal?.aborted){reject(Error('sin_voz_local'));return;}
      speaking=true;lockOld();
      let settled=false;
      const finish=err=>{
        if(settled)return;
        settled=true;signal?.removeEventListener('abort',abort);
        speaking=false;unlockOld();
        err?reject(err):resolve();
      };
      const abort=()=>{global.speechSynthesis.cancel();finish(Error('cancelado'));};
      const u=new global.SpeechSynthesisUtterance(text);
      u.voice=voice;u.lang=voice.lang;
      u.onend=()=>finish();u.onerror=()=>finish(Error('voz'));
      signal?.addEventListener('abort',abort,{once:true});
      try{global.speechSynthesis.speak(u);}catch(err){finish(err);}
    });
  }
  function list(node,rows){
    node.replaceChildren(...rows.map(s=>{const li=doc.createElement('li');li.textContent=s;return li;}));
  }
  function render(s=actor?.getSnapshot()){
    const c=s?.context;
    if(!c)return;
    const busy=capture||speaking||isBusy(s);
    e.estado.textContent=capture?'Escuchando':estados[s.value]||'En espera';
    e.respuesta.textContent=c.respuesta||'';
    e.pregunta.textContent=c.pregunta||'';
    list(e.clases,(c.clases||[]).map((r,i)=>(i+1)+'. '+(r.alumno||'Alumno pendiente')+' — '+(r.fecha||'Fecha pendiente')+' · '+(r.inicio||'?')+' a '+(r.fin||'?')));
    list(e.candidatos,(c.candidatos||[]).map((r,i)=>(i+1)+'. '+r.nombre));
    const d=c.decision||{};
    const labels={pendiente:'Pendiente de datos',valido:'Agenda verificada (simulación)',conflicto:'Conflicto de horarios',no_verificado:'Agenda no verificada'};
    e.decision.textContent=[labels[d.estado]||'',...(d.conflictos||[]),...(d.avisos||[])].filter(Boolean).join('\n');
    e.texto.readOnly=busy;e.enviar.disabled=busy;e.modo.disabled=busy;
    e.microfono.disabled=busy||!global.KodamaVoz.disponible();e.continuar.disabled=e.microfono.disabled;
    e.continuar.hidden=capture||!e.texto.value.trim()||!dictated;
    e.finalizar.hidden=!capture;e.cancelar.hidden=!capture;
    e.confirmar.disabled=busy||!c.completo||c.confirmado||d.estado!=='valido';
    e.leer.disabled=busy||!c.respuesta||!localVoice();
    if(!localVoice())e.leer.title='No hay una voz local en español disponible en este dispositivo.';
    else e.leer.title='';
    if(!busy&&compareTurn){
      const t=compareTurn;compareTurn=null;
      if(e.comparar.checked&&catalog.length){
        try{
          const signature=JSON.stringify(catalog);
          if(legacyCatalog!==signature){legacy=null;legacyCatalog=signature;}
          const r=global.KodamaVoz.crearInterprete(catalog).turno(t,legacy,new Date());
          legacy=r.borrador||null;
          e.comparacion.textContent='Intérprete actual (sin verificar agenda):\n'+String(r.respuesta||'Sin respuesta');
        }catch(_){legacy=null;e.comparacion.textContent='El intérprete actual no pudo analizar esta frase.';}
        e.comparacion.hidden=false;
      }
    }
    if(!busy&&registroTurno){
      const token=registroTurno;registroTurno=null;
      const estado=s.value==='error'?'error':d.estado==='no_verificado'?'no_verificado':d.estado==='conflicto'?'conflicto':c.confirmado?'confirmado':s.value==='aclaracion'?'aclaracion':'completo';
      terminarRegistro(token,{estado,respuesta:c.respuesta,pregunta:c.pregunta,decision:e.decision.textContent,comparacion:e.comparar.checked&&!e.comparacion.hidden?e.comparacion.textContent:undefined,clases:c.clases});
    }
  }
  function clear(){
    if(registroTurno){terminarRegistro(registroTurno,{estado:'interrumpido',detalle:'cambio_contexto'});registroTurno=null;}
    version++;compareTurn=null;legacy=null;legacyCatalog='';catalog=[];
    stopAudio();subscription?.unsubscribe();actor?.stop();subscription=null;actor=null;
    e.texto.value='';dictated=false;e.dictado.textContent='';e.pregunta.textContent='';e.respuesta.textContent='';
    e.estado.textContent='En espera';e.decision.textContent='';e.comparacion.textContent='';e.comparacion.hidden=true;
    list(e.clases,[]);list(e.candidatos,[]);
  }
  function begin(){
    clear();
    e.confirmar.disabled=true;
    e.ejemplo.textContent=e.modo.value==='demo'?'Prueba: Agenda una clase para Mateo Campos mañana de 15:00 a 16:00.':'Modo real: solo consultas autenticadas. Usa texto para nombres privados.';
    try{
      const D=global.KodamaDecisiones;
      const base=e.modo.value==='real'?D.crearAdaptadorReal({api:KodamaApi,identidad:session}):D.crearAdaptadorSintetico();
      const v=version;
      const adapter=Object.freeze({
        verificarSesion:()=>base.verificarSesion(),
        async listarAlumnos(o){
          const result=await base.listarAlumnos(o);
          if(v!==version||o?.signal?.aborted)throw Error('cancelado');
          catalog=result;return result;
        },
        listarBloquesRango:o=>base.listarBloquesRango(o)
      });
      actor=global.KodamaMotorDemo.crearMotor({api:adapter,parser:global.KodamaVoz,validar:D.validar,hablar:readLocal,detener:stopAudio});
      subscription=actor.subscribe(s=>{if(v===version)render(s);});
      render();
    }catch(_){
      e.estado.textContent='No disponible';
      e.respuesta.textContent=e.modo.value==='real'?'Inicia sesión en Configuración para consultar tu agenda, o elige datos ficticios.':'No se pudo iniciar el laboratorio.';
      [e.enviar,e.microfono,e.continuar,e.leer].forEach(b=>{b.disabled=true;});
      e.modo.disabled=false;e.texto.readOnly=false;
    }
  }
  function loadScript(name){
    return new Promise((resolve,reject)=>{
      const script=doc.createElement('script');
      script.src='voz-lab/'+name;script.async=false;
      script.onload=resolve;
      script.onerror=()=>{script.remove();reject(Error('recurso_no_disponible'));};
      doc.head.append(script);
    });
  }
  async function load(){
    if(assetsReady)return;
    if(!loading)loading=(async()=>{
      for(const [name,globalName] of [['xstate.umd.min.js','XState'],['gramatica.js','KodamaGramatica'],['lenguaje.js','KodamaLenguaje'],['decisiones.js','KodamaDecisiones'],['motor.js','KodamaMotorDemo']]){
        if(!global[globalName])await loadScript(name);
        if(!global[globalName])throw Error('modulo_no_disponible');
      }
      assetsReady=true;
    })().finally(()=>{loading=null;});
    await loading;
  }
  e.abrir.addEventListener('click',async()=>{
    e.abrir.disabled=true;e.carga.textContent='Cargando el laboratorio…';
    try{await load();e.panel.hidden=false;e.abrir.hidden=true;e.carga.textContent='';begin();}
    catch(_){e.carga.textContent='No se pudo cargar el laboratorio. Conéctate a internet y vuelve a intentar.';}
    finally{e.abrir.disabled=false;}
  });
  e.cerrar.addEventListener('click',()=>{clear();e.panel.hidden=true;e.abrir.hidden=false;});
  e.modo.addEventListener('change',begin);e.reinicio.addEventListener('click',begin);
  e.comparar.addEventListener('change',()=>{legacy=null;legacyCatalog='';compareTurn=null;e.comparacion.hidden=true;e.comparacion.textContent='';});
  e.texto.addEventListener('input',()=>{if(!e.texto.value.trim())dictated=false;render();});
  function send(text,origin){
    if(!actor||capture||speaking||isBusy(actor.getSnapshot())||!text.trim())return;
    if(text.length>12000){e.dictado.textContent='Divide la instrucción en partes de hasta 12.000 caracteres.';return;}
    compareTurn=e.comparar.checked?text:null;
    e.comparacion.hidden=true;e.comparacion.textContent='';
    registroTurno=empezarRegistro({motor:'laboratorio',modo:e.modo.value,origen:origin,entrada:text});
    actor.send({type:'TEXTO',texto:text,origen:origin});
    e.texto.value='';dictated=false;e.dictado.textContent='';render();
  }
  e.enviar.addEventListener('click',()=>send(e.texto.value,dictated?'voz':'texto'));
  e.confirmar.addEventListener('click',()=>send('confirma todas','texto'));
  e.leer.addEventListener('click',()=>{
    if(!actor||oldActive()||capture||isBusy(actor.getSnapshot())){e.dictado.textContent='Finaliza el dictado anterior antes de escuchar la respuesta.';return;}
    actor.send({type:'LEER'});
  });
  async function dictar(append){
    if(!actor||capture||speaking||isBusy(actor.getSnapshot())||oldActive())return;
    const v=version,anterior=append?e.texto.value.trim():'';
    capture=true;lockOld();e.dictado.textContent='Escuchando… Pulsa Finalizar dictado cuando termines.';e.finalizar.disabled=false;render();
    try{
      const part=await global.KodamaVoz.dictar({motor:'laboratorio',modo:e.modo.value,continuacion:append});
      if(v!==version)return;
      e.texto.value=[anterior,part].filter(Boolean).join(' ').slice(0,12000);
      dictated=true;e.dictado.textContent='Texto reconocido. Puedes editarlo, continuar el dictado o enviarlo.';
    }catch(_){if(v===version)e.dictado.textContent='Dictado interrumpido o no disponible. Conservé el texto anterior.';}
    finally{if(v===version){capture=false;unlockOld();e.finalizar.disabled=false;render();}}
  }
  e.microfono.addEventListener('click',()=>dictar(false));e.continuar.addEventListener('click',()=>dictar(true));
  e.finalizar.addEventListener('click',()=>{if(global.KodamaVoz.finalizar()){e.finalizar.disabled=true;e.dictado.textContent='Finalizando…';}});
  e.cancelar.addEventListener('click',()=>global.KodamaVoz.cancelar());
  const onSession=()=>{sessionVersion++;if(!e.panel.hidden&&e.modo.value==='real'){clear();e.modo.value='demo';begin();e.dictado.textContent='Cambió la sesión. Se descartaron los datos anteriores; selecciona de nuevo tu agenda si corresponde.';}};
  by('formulario')?.addEventListener('submit',onSession,true);by('cerrar-sesion')?.addEventListener('click',onSession,true);
  global.addEventListener('storage',ev=>{if(ev.key==='kodama.sesion'||ev.key===null)onSession();});
  global.addEventListener('pagehide',()=>{clear();e.panel.hidden=true;e.abrir.hidden=false;});
  global.speechSynthesis?.addEventListener?.('voiceschanged',()=>render());
  seccion.hidden=false;
})(window);
