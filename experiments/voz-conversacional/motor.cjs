'use strict';
// Actor XState v5 sobre el contrato de interpretación compartido.
// El validador de decisiones es inyectado y falla de forma cerrada por defecto.
// No contiene API de escritura ni persiste el contexto.
(function(root,factory){
  if(typeof module==='object'&&module.exports){
    module.exports=factory(require('xstate'),()=>require('./v2/lenguaje.cjs'));
  }else root.KodamaMotorDemo=factory(root.XState,()=>root.KodamaLenguajeV2);
})(globalThis,function(X,lenguajeV2){
  const {createMachine,createActor,assign,fromPromise}=X;
  const copy=x=>JSON.parse(JSON.stringify(x));
  const decisionPendiente=()=>({estado:'pendiente',conflictos:[],avisos:[]});
  const sinVerificar=()=>({estado:'no_verificado',conflictos:[],avisos:['Todavía no se verificó la agenda.']});
  const inicial=()=>({entrada:'',origen:'texto',lenguaje:null,clases:[],pendientes:[],candidatos:[],
    decision:decisionPendiente(),pregunta:'',respuesta:'Hola. Puedo preparar clases de prueba. No guardo nada.',
    confirmado:false,completo:false,catalogoHuella:null,estado:'esperando',fechaContexto:null,horaContexto:null,consultaAnterior:null});
  const errorSeguro=()=> 'No pude verificar los datos. No se confirmó ni guardó nada.';
  const esActivo=a=>a&&typeof a.id==='string'&&a.id&&typeof a.nombre==='string'&&a.nombre;
  const normalCatalogo=a=>{
    if(!Array.isArray(a)||!a.every(esActivo)||new Set(a.map(x=>x.id)).size!==a.length)throw Error('catalogo_no_verificado');
    return a.map(({id,nombre})=>({id,nombre}));
  };
  const huella=a=>JSON.stringify(a.map(x=>[x.id,x.nombre]).sort((x,y)=>x[0].localeCompare(y[0])));
  const estadoReposo=c=>c.confirmado?'confirmado':c.completo?'revision':c.lenguaje?'aclaracion':'esperando';
  const mensajes={
    saludo:'¡Hola! ¿Qué clase quieres preparar?',
    ayuda:'Puedo preparar clases, aclarar nombres y horarios, corregir el borrador y confirmar una simulación.',
    despedida:'Puedes continuar cuando quieras.'
  };
  const informativas=new Set(['saludo','ayuda','consultar','despedida']);
  const rechazadas=new Set(['desconocida','fuera_de_alcance','alternativa','limite','entrada_invalida','error','asociacion_ambigua']);
  const aborto=signal=>{if(signal?.aborted)throw Error('cancelado');};
  const primeraPregunta=r=>r.pendientes?.[0]?.motivo||'';
  const normalDecision=d=>{
    if(!d||!['pendiente','valido','conflicto','no_verificado'].includes(d.estado)||!Array.isArray(d.conflictos)||!Array.isArray(d.avisos)||!d.conflictos.every(x=>typeof x==='string')||!d.avisos.every(x=>typeof x==='string'))return sinVerificar();
    if(d.estado==='valido'&&d.conflictos.length)return {...copy(d),estado:'conflicto'};
    return copy(d);
  };
  async function procesar({entrada,origen,contexto:c,api,validar,ahora,signal,combinacion}){
    aborto(signal);
    const catalogo=normalCatalogo(await api.listarAlumnos({signal}));
    aborto(signal);
    const firma=huella(catalogo);
    const L=lenguajeV2();
    const interprete=L.crearLenguaje({catalogo,combinacion:typeof combinacion==='function'?combinacion():combinacion});
    const fecha=ahora();
    // Si cambió el catálogo, no reutilizar identidades antiguas en el borrador.
    if(c.lenguaje&&c.catalogoHuella!==firma){
      return {...inicial(),catalogoHuella:firma,respuesta:'El catálogo cambió. Vuelve a preparar tu propuesta para verificar las identidades.'};
    }
    const r=await interprete.interpretar({texto:entrada,origen,ahora:fecha,zonaHoraria:L.ZONA,
      fechaContexto:c.fechaContexto,horaContexto:c.horaContexto,consultaAnterior:c.consultaAnterior},c.lenguaje);
    aborto(signal);
    // Ronda 4: las preguntas sobre la agenda se responden leyendo la agenda (solo lectura).
    const sinContexto={fechaContexto:null,horaContexto:null,consultaAnterior:null};
    if(r.intencion==='consultar'&&r.consulta&&r.consulta.tipo!=='borrador'){
      let respuesta='No pude leer tu agenda. No cambié nada.',fechaDe=r.consulta.fecha;
      if(typeof api.listarAgenda==='function'){
        try{
          const k=r.consulta,hasta=k.tipo==='hora_de'&&!k.fechaDicha?new Date(Date.parse(k.fecha+'T00:00:00Z')+13*86400000).toISOString().slice(0,10):k.fecha;
          const bloques=await api.listarAgenda({desde:k.fecha,hasta,signal});
          aborto(signal);
          const res=L.responderConsulta(k,bloques,{ahora:fecha});
          respuesta=res.texto;fechaDe=res.fecha;
        }catch(e){aborto(signal);}
      }else respuesta='Este modo no puede leer la agenda.';
      return {...c,catalogoHuella:firma,respuesta,fechaContexto:fechaDe,horaContexto:r.consulta.hora||null,
        consultaAnterior:{tipo:r.consulta.tipo,alumno:r.consulta.alumno||null},estado:estadoReposo(c)};
    }
    if(r.intencion==='cancelar')return {...inicial(),catalogoHuella:firma,respuesta:r.respuestaOrientativa};
    if(informativas.has(r.intencion)){
      return {...c,...sinContexto,catalogoHuella:firma,respuesta:r.intencion==='consultar'?(r.consulta?.texto||'Hay '+catalogo.length+' alumnos en el catálogo autorizado.'):mensajes[r.intencion],estado:estadoReposo(c)};
    }
    if(rechazadas.has(r.intencion)){
      return {...c,...sinContexto,catalogoHuella:firma,respuesta:r.respuestaOrientativa,pregunta:primeraPregunta(r),confirmado:false,completo:false,decision:decisionPendiente(),estado:c.lenguaje?'aclaracion':'esperando'};
    }
    let d=decisionPendiente();
    if(r.listoParaValidar){
      // Siempre se vuelve a verificar al confirmar: no se reutiliza un resultado anterior.
      try{
        d=normalDecision(await validar({clases:copy(r.clases),pendientes:copy(r.pendientes),ahora:fecha,adaptador:api,catalogo,signal}));
      }catch(e){aborto(signal);d=sinVerificar();}
      aborto(signal);
    }
    const completo=r.listoParaValidar&&d.estado==='valido';
    const confirmado=Boolean(r.intencion==='confirmar'&&completo);
    const pregunta=primeraPregunta(r)||(d.estado==='conflicto'?'Hay cruces. ¿Qué horario quieres corregir?':d.estado==='no_verificado'?'No se verificó la agenda. Puedes volver a revisar la propuesta.':'');
    let respuesta=r.respuestaOrientativa;
    if(r.intencion==='confirmar'&&!completo)respuesta='No puedo confirmar la simulación todavía.';
    if(confirmado)respuesta='Simulación confirmada. No se escribió ningún dato.';
    const avisos=[...new Set([...(r.avisos||[]),...d.conflictos,...d.avisos])];
    if(avisos.length)respuesta+='\n'+avisos.join('\n');
    if(completo&&!confirmado)respuesta+='\nLa propuesta está verificada. Puedes confirmar la simulación.';
    const candidatoFila=r.clases.find(x=>!x.alumnoId&&x.candidatos.length);
    return {...c,...sinContexto,catalogoHuella:firma,lenguaje:r.estado,clases:r.clases,pendientes:r.pendientes,
      candidatos:candidatoFila?.candidatos||[],decision:d,pregunta,respuesta,
      confirmado,completo,estado:confirmado?'confirmado':completo?'revision':r.estado?'aclaracion':'esperando'};
  }
  function crearMotor({api,validar=async()=>sinVerificar(),dictar,detener=()=>{},hablar,ahora=()=>new Date(),combinacion}={}){
    if(!api||typeof api.listarAlumnos!=='function'||typeof validar!=='function')throw Error('adaptadores_incompletos');
    const parar=()=>{try{detener();}catch(_){}};
    const reset={target:'.esperando',actions:[parar,assign(()=>inicial())]};
    const comunes={
      TEXTO:{guard:({event})=>typeof event.texto==='string'&&event.texto.trim().length>0&&event.texto.length<=12000,
        target:'procesando',actions:assign({entrada:({event})=>event.texto.trim(),origen:({event})=>event.origen==='voz'?'voz':'texto'})},
      MICROFONO:{guard:()=>typeof dictar==='function',target:'escuchando'},
      LEER:{guard:({context})=>typeof hablar==='function'&&Boolean(context.respuesta),target:'hablando'}
    };
    const maquina=createMachine({
      id:'kodama-voz-lab-v2',initial:'esperando',context:inicial(),
      on:{REINICIAR:reset,CAMBIO_SESION:reset,CANCELAR:reset},
      states:{
        esperando:{on:comunes},aclaracion:{on:comunes},revision:{on:comunes},confirmado:{on:comunes},error:{on:comunes},
        escuchando:{invoke:{
          src:fromPromise(async({signal})=>{
            const t=await dictar(signal);aborto(signal);
            if(typeof t!=='string'||!t.trim()||t.length>12000)throw Error('dictado_invalido');
            return t.trim();
          }),
          onDone:{target:'procesando',actions:assign({entrada:({event})=>event.output,origen:()=> 'voz'})},
          onError:{target:'error',actions:assign({respuesta:()=> 'No se pudo dictar. Puedes escribir la instrucción.'})}
        }},
        procesando:{invoke:{
          src:fromPromise(({input,signal})=>procesar({...input,api,validar,ahora,signal,combinacion})),
          input:({context})=>({entrada:context.entrada,origen:context.origen,contexto:context}),
          onDone:{target:'clasificar',actions:assign(({event})=>event.output)},
          onError:{target:'error',actions:assign(({context})=>({...context,confirmado:false,completo:false,decision:sinVerificar(),estado:context.lenguaje?'aclaracion':'esperando',respuesta:errorSeguro()}))}
        }},
        clasificar:{always:[
          {guard:({context})=>context.estado==='confirmado',target:'confirmado'},
          {guard:({context})=>context.estado==='revision',target:'revision'},
          {guard:({context})=>context.estado==='aclaracion',target:'aclaracion'},
          {target:'esperando'}
        ]},
        hablando:{invoke:{
          src:fromPromise(({input,signal})=>hablar(input,signal)),
          input:({context})=>[context.respuesta, context.respuesta.includes(context.pregunta)?'':context.pregunta].filter(Boolean).join('\n'),
          onDone:{target:'clasificar'},
          onError:{target:'clasificar',actions:assign({respuesta:({context})=>context.respuesta+'\nNo se pudo reproducir la voz local.'})}
        }}
      }
    });
    const actor=createActor(maquina);actor.start();return actor;
  }
  return Object.freeze({crearMotor,procesar});
});
