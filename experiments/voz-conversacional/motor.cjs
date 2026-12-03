'use strict';
// Prototipo: XState v5 real; parser de producción reutilizado sin alteraciones.
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('xstate'),require('./gramatica.cjs'));else root.KodamaMotorDemo=factory(root.XState,root.KodamaGramatica);})(globalThis,function(X,G){
  const {createMachine,createActor,assign,fromPromise}=X;
  const inicial=()=>({entrada:'',borrador:null,respuesta:'Hola. Puedo preparar clases de prueba y consultar el catálogo ficticio. No guardo nada.',clases:[],candidatos:[],completo:false,confirmado:false,estado:'esperando'});
  const sinCambio=(ctx,respuesta)=>({...ctx,respuesta,estado:ctx.confirmado?'confirmado':ctx.completo?'revision':ctx.borrador?'aclaracion':'esperando'});
  const fechaValida=f=>typeof f==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(f)&&!Number.isNaN(Date.parse(f+'T00:00:00Z'))&&new Date(f+'T00:00:00Z').toISOString().slice(0,10)===f;
  const horaValida=h=>typeof h==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(h);
  const copiar=x=>JSON.parse(JSON.stringify(x));
  function filas(r){
    if(Array.isArray(r.clases))return r.clases;
    const b=r.borrador;
    return b?[{alumno:b.alumno,alumnoId:b.alumnoId,fecha:b.fecha,hora:b.hora,fin:null}]:[];
  }
  // Motor de decisión independiente de la gramática y el diálogo.
  async function validar(r,api,parser,catalogo){
    const clases=filas(r);
    if(!r.completo||!clases.length)return {clases,completo:false,avisos:[]};
    const avisos=[];
    const ids=new Set(catalogo.map(a=>a.id));
    if(clases.some(c=>!ids.has(c.alumnoId)||!fechaValida(c.fecha)||!horaValida(c.hora)||!horaValida(c.fin)||c.hora>=c.fin)){
      avisos.push('Para confirmar, indica un alumno, fecha y rango completo para cada clase. Si solo diste la hora inicial, reformula la orden con inicio y fin.');
      return {clases,completo:false,avisos};
    }
    const fechas=[...new Set(clases.map(c=>c.fecha))];
    for(const f of fechas){
      const bloques=await api.listarBloquesDia(f);
      if(!Array.isArray(bloques))throw new Error('agenda_no_verificada');
      avisos.push(...parser.crucesAgenda(clases,bloques));
    }
    return {clases,completo:avisos.length===0,avisos};
  }
  // Controlador de acciones: la interfaz no posee ninguna función de escritura.
  async function procesar({entrada,contexto,api,parser,ahora}){
    const ctx=contexto,intencion=G.identificar(entrada,ctx.borrador);
    if(intencion==='cancelar')return {...inicial(),respuesta:'Borrador descartado. No se guardó ninguna clase.'};
    if(intencion==='saludo')return sinCambio(ctx,'¡Hola! Puedes pedirme una clase o varias. ¿Qué quieres preparar?');
    if(intencion==='ayuda')return sinCambio(ctx,'Puedes dictar varias clases, elegir un alumno, corregir horarios o confirmar la simulación. También puedes preguntar cuántos alumnos ficticios hay.');
    if(intencion==='despedida')return sinCambio(ctx,'De acuerdo. Puedes continuar o iniciar una prueba nueva.');
    if(intencion==='fuera_de_alcance')return sinCambio(ctx,'Esta prueba no registra pagos ni ejecuta cambios reales.');
    if(intencion==='desconocida')return sinCambio(ctx,'No entendí esa instrucción. Prueba: agenda clases con Lucía Fernández Rojas mañana de 15:00 a 16:00.');
    const catalogo=await api.listarAlumnos();
    if(!Array.isArray(catalogo))throw new Error('catalogo_no_disponible');
    if(intencion==='consultar')return sinCambio(ctx,'Hay '+catalogo.length+' alumnos activos ficticios.');
    const interprete=parser.crearInterprete(catalogo);
    if(intencion==='confirmar'&&!ctx.borrador)return sinCambio(ctx,'No hay ninguna clase pendiente de revisar.');
    const confirmacion=intencion==='confirmar';
    // El analizador previo es la autoridad sobre las referencias y las aclaraciones.
    let r;
    if(confirmacion){
      if(!ctx.completo||!ctx.borrador)return sinCambio(ctx,'Antes de confirmar, completa los datos y resuelve los cruces de horario.');
      r=interprete.turno('confirma todas',copiar(ctx.borrador),ahora());
    }else r=interprete.turno(entrada,ctx.borrador?copiar(ctx.borrador):null,ahora());
    const revision=await validar(r,api,parser,catalogo);
    const confirmado=Boolean(confirmacion&&revision.completo&&r.borrador?.confirmado);
    const b=r.borrador;
    if(b&&Object.prototype.hasOwnProperty.call(b,'confirmado'))b.confirmado=confirmado;
    let respuesta=r.respuesta;
    if(!revision.completo)respuesta=respuesta.replace('Vista previa confirmada.','Vista previa pendiente.').replace('Vista previa completa. Di «confirma todas» para aceptar la simulación.','Vista previa pendiente de validación.');
    if(revision.avisos.length)respuesta+='\n'+revision.avisos.join('\n');
    if(confirmado)respuesta='Simulación confirmada. No se escribió ningún dato.\n'+respuesta;
    return {...ctx,entrada,borrador:b,respuesta,clases:revision.clases,candidatos:r.candidatos||[],completo:revision.completo,confirmado,estado:confirmado?'confirmado':revision.completo?'revision':b?'aclaracion':'esperando'};
  }
  function crearMotor({api,parser,dictar,detener=()=>{},hablar,ahora=()=>new Date()}){
    if(!api||typeof api.listarAlumnos!=='function'||typeof api.listarBloquesDia!=='function'||!parser)throw new Error('adaptadores_incompletos');
    const guardarEntrada=assign({entrada:({event})=>String(event.texto||'').trim()});
    const comunes={
      TEXTO:{guard:({event})=>typeof event.texto==='string'&&event.texto.trim().length>0&&event.texto.length<=4000,target:'procesando',actions:guardarEntrada},
      MICROFONO:{target:'escuchando'},
      LEER:{guard:({context})=>typeof hablar==='function'&&Boolean(context.respuesta),target:'hablando'}
    };
    const maquina=createMachine({
      id:'kodama-voz-demo',initial:'esperando',context:inicial(),
      on:{REINICIAR:{target:'.esperando',actions:[()=>detener(),assign(()=>inicial())]}},
      states:{
        esperando:{on:comunes},aclaracion:{on:comunes},revision:{on:comunes},confirmado:{on:comunes},error:{on:comunes},
        escuchando:{invoke:{
          src:fromPromise(async()=>{if(typeof dictar!=='function')throw new Error('microfono_no_disponible');const t=await dictar();if(typeof t!=='string'||!t.trim()||t.length>4000)throw new Error('dictado_invalido');return t.trim();}),
          onDone:{target:'procesando',actions:assign({entrada:({event})=>event.output})},
          onError:{target:'error',actions:assign({respuesta:()=> 'No se pudo dictar. Puedes escribir la instrucción.'})}
        }},
        procesando:{invoke:{
          src:fromPromise(({input})=>procesar({...input,api,parser,ahora})),
          input:({context})=>({entrada:context.entrada,contexto:context}),
          onDone:{target:'clasificar',actions:assign(({event})=>event.output)},
          onError:{target:'error',actions:assign(({context})=>({...context,confirmado:false,completo:false,estado:'aclaracion',respuesta:'No pude verificar los datos. No se confirmó ni guardó nada.'}))}
        }},
        clasificar:{always:[
          {guard:({context})=>context.estado==='confirmado',target:'confirmado'},
          {guard:({context})=>context.estado==='revision',target:'revision'},
          {guard:({context})=>context.estado==='aclaracion',target:'aclaracion'},
          {target:'esperando'}
        ]},
        hablando:{invoke:{
          src:fromPromise(({input,signal})=>hablar(input,signal)),
          input:({context})=>context.respuesta,
          onDone:{target:'clasificar'},
          onError:{target:'clasificar',actions:assign({respuesta:({context})=>context.respuesta+'\nNo se encontró una voz española local disponible.'})}
        }}
      }
    });
    const actor=createActor(maquina);
    actor.start();
    return actor;
  }
  return {crearMotor,procesar,validar};
});
