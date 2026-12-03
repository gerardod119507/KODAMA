'use strict';
// Adaptador de lenguaje puro: el parser de producción sigue siendo único.
// No tiene API, micrófono, persistencia ni autoridad para confirmar.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./gramatica.cjs'));
  else root.KodamaLenguaje=factory(root.KodamaGramatica);
})(globalThis,function(G){
  const VERSION=1, ZONA='America/La_Paz', MAX_CLASES=100;
  const copia=x=>JSON.parse(JSON.stringify(x));
  const horaValida=h=>typeof h==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(h);
  const fechaValida=f=>typeof f==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(f)&&!Number.isNaN(Date.parse(f+'T00:00:00Z'))&&new Date(f+'T00:00:00Z').toISOString().slice(0,10)===f;
  const minutos=h=>Number(h.slice(0,2))*60+Number(h.slice(3));
  const textoSeguro=s=>typeof s==='string'?s:'';
  const lista=x=>Array.isArray(x)?x:[];
  const candidato=c=>({id:c.id,nombre:c.nombre});
  function filas(b){
    if(!b)return [];
    if(Array.isArray(b.clases))return b.clases.map(c=>({...c,alumno:b.grupos?.[c.grupo]?.alumno||null,alumnoId:b.grupos?.[c.grupo]?.alumnoId||null,candidatos:lista(b.grupos?.[c.grupo]?.candidatos)}));
    return [{...b,fin:null,candidatos:lista(b.candidatos)}];
  }
  function proyeccion(b,ids){
    return filas(b).map((c,i)=>{
      const inicio=horaValida(c.hora)?c.hora:null,fin=horaValida(c.fin)?c.fin:null;
      return {idLocal:ids[i],alumnoId:c.alumnoId||null,alumno:c.alumno||null,fecha:fechaValida(c.fecha)?c.fecha:null,inicio,fin,
        duracionMin:inicio&&fin&&fin>inicio?minutos(fin)-minutos(inicio):Number.isInteger(c.duracion)&&c.duracion>0&&c.duracion<1440?c.duracion:null,
        candidatos:c.alumnoId?[]:c.candidatos.map(candidato),
        // No atribuir al usuario una inferencia de un parser que no expone
        // posiciones ni procedencia de sus entidades.
        procedencia:{alumnoId:c.alumnoId?'no_expuesta':'pendiente',fecha:c.fecha?'no_expuesta':'pendiente',inicio:inicio?'no_expuesta':'pendiente',fin:fin?'no_expuesta':'pendiente',duracionMin:inicio&&fin&&fin>inicio?'derivada':c.duracion?'no_expuesta':'pendiente'},
        detalle:{horaPendiente:Boolean(c.horaPendiente||c.pendiente),rangoPendiente:Boolean(c.rangoOriginal&&(!inicio||!fin)),problema:c.problema||c.errorFecha||c.errorHora||null}};
    });
  }
  const huella=c=>JSON.stringify([c.alumnoId,c.alumno,c.fecha,c.hora,c.fin,c.horaOriginal,c.rangoOriginal,c.duracion,c.problema]);
  function idsNuevos(b,prev,tipo,comando){
    const actuales=filas(b),anteriores=filas(prev?.borrador),antIds=prev?.ids||[];
    let secuencia=prev?.secuencia||0,ids=[];
    const nuevo=()=> 'clase-'+(++secuencia);
    if(tipo==='agenda'||!anteriores.length)return {ids:actuales.map(nuevo),secuencia};
    if(antIds.length!==anteriores.length||new Set(antIds).size!==antIds.length)return null;
    if(tipo==='retirar'&&actuales.length===anteriores.length-1){
      const m=/\b(?:clase|sesion|numero)\s+(\d+)\b/.exec(comando);
      const indices=m?[Number(m[1])-1]:anteriores.map((_,i)=>i);
      const posibles=indices.filter(i=>i>=0&&i<anteriores.length&&anteriores.filter((_,j)=>i!==j).every((c,j)=>huella(c)===huella(actuales[j])));
      if(posibles.length!==1)return null;
      ids=antIds.filter((_,i)=>i!==posibles[0]);
    }else if(actuales.length===anteriores.length){
      ids=antIds.slice();
    }else if(tipo==='agregar'&&actuales.length>anteriores.length&&anteriores.every((c,i)=>huella(c)===huella(actuales[i]))){
      ids=antIds.concat(actuales.slice(anteriores.length).map(nuevo));
    }else return null;
    return {ids,secuencia};
  }
  function pendientesDe(b,clases,completo){
    const p=[],poner=(campo,motivo,claseId)=>p.push(claseId?{campo,motivo,claseId}:{campo,motivo});
    for(const c of clases){
      if(!c.alumnoId)poner('alumnoId',c.candidatos.length?'Selecciona el alumno correcto.':'Indica el alumno.',c.idLocal);
      if(!c.fecha)poner('fecha','Indica una fecha válida.',c.idLocal);
      if(!c.inicio)poner('inicio',c.detalle.horaPendiente||c.detalle.rangoPendiente?'Aclara AM/PM o el rango.':'Indica la hora de inicio.',c.idLocal);
      if(!c.fin||c.inicio&&c.fin<=c.inicio)poner('fin','Indica una duración o fin válido.',c.idLocal);
      if(c.detalle.problema)poner('interpretacion',c.detalle.problema,c.idLocal);
    }
    if(b?.listaPendiente)poner('asociacion','Las cantidades de alumnos, fechas y horarios no coinciden.');
    if(b?.pendienteOrden)poner('recurrencia','Indica cuántas semanas.');
    if(b?.correccion)poner('correccion','Aclara la corrección pendiente.');
    if(b?.cantidad!=null&&b.cantidad!==clases.length)poner('cantidad','La cantidad solicitada no coincide con las propuestas.');
    for(const a of lista(b?.avisos))poner('interpretacion',textoSeguro(a));
    if(!clases.length&&b&&!p.length)poner('clases','Indica los días y horarios.');
    if(b&&!completo&&!p.length)poner('interpretacion','El intérprete vigente detectó dudas o conflictos; revisa su respuesta orientativa.');
    return p;
  }
  function salida(intencion,estado,extra={}){
    const b=estado?.borrador||null,clases=proyeccion(b,estado?.ids||[]);
    const pendientes=pendientesDe(b,clases,estado?.completo===true);
    if(extra.pendiente)pendientes.unshift(extra.pendiente);
    const listoParaValidar=Boolean(b&&clases.length&&estado.completo&&pendientes.length===0&&!extra.bloquear);
    return {version:VERSION,intencion,clases,pendientes,avisos:extra.avisos||lista(b?.avisos).slice(),
      listoParaValidar,respuestaOrientativa:extra.respuesta||estado?.respuesta||'',estado:estado?copia(estado):null};
  }
  function crearLenguaje({parser,catalogo}={}){
    if(typeof parser?.crearInterprete!=='function'||!Array.isArray(catalogo))throw new TypeError('adaptadores_lenguaje_invalidos');
    // Catálogo inyectado por las capas posteriores. Nunca conservar campos
    // adicionales de las respuestas del backend.
    const alumnos=catalogo.filter(a=>a&&typeof a.id==='string'&&a.id&&typeof a.nombre==='string'&&a.nombre).map(candidato);
    const motor=parser.crearInterprete(alumnos);
    const nombres=new Set(alumnos.flatMap(a=>G.normal(a.nombre).split(' ')));
    function interpretar(entrada,previo=null){
      const estado=previo&&previo.version===VERSION?previo:null;
      const bloquear=(intencion,motivo,campo='entrada')=>salida(intencion,estado,{pendiente:{campo,motivo},respuesta:motivo,bloquear:true});
      if(!entrada||!['voz','texto'].includes(entrada.origen)||entrada.zonaHoraria!==ZONA||!entrada.ahora||typeof entrada.ahora.getTime!=='function'||!Number.isFinite(entrada.ahora.getTime()))return bloquear('entrada_invalida','Indica una entrada válida con fecha y zona de Bolivia.');
      const b=estado?.borrador||null,anteriores=filas(b);
      const identidadPendiente=Boolean(b&&(Array.isArray(b.grupos)?b.grupos.some(g=>!g.alumnoId):!b.alumnoId));
      const p=G.preparar(entrada.texto,{hayBorrador:Boolean(b),cantidad:anteriores.length,identidadPendiente,listaPendiente:Boolean(b?.listaPendiente)});
      const tipo=p.intencion;
      if(tipo==='entrada_invalida')return bloquear(tipo,'Escribe o dicta una instrucción.');
      if(tipo==='limite')return bloquear(tipo,'Divide el texto en instrucciones de hasta 12.000 caracteres.');
      if(tipo==='alternativa')return bloquear(tipo,'Elige una alternativa y repite la instrucción; no crearé varias clases por una «o».','alternativa');
      if(tipo==='fuera_de_alcance')return bloquear(tipo,'El laboratorio solo prepara clases simuladas y consultas autorizadas.');
      if(tipo==='desconocida')return bloquear(tipo,'No reconocí esa instrucción. El borrador no cambió.');
      if(tipo==='cancelar')return salida(tipo,null,{respuesta:'Borrador descartado. No se guardó nada.'});
      if(tipo==='confirmar')return b?salida(tipo,estado,{respuesta:'Solicitud de revisión de la simulación. Falta la validación independiente.'}):bloquear(tipo,'No hay borrador para revisar.','clases');
      if(['saludo','ayuda','consultar','despedida'].includes(tipo))return salida(tipo,estado,{respuesta:'Intención de conversación; no se modificó el borrador.',bloquear:true});
      let comando=p.texto;
      if(tipo==='nombre'){
        // El motor de entidades existente puntúa coincidencias fonéticas.
        // Se comprueba primero con una consulta de prueba aislada, sin aplicar
        // texto desconocido al grupo pendiente. No se acepta un candidato aquí.
        const consulta=motor.turno('agenda una clase con '+comando,null,entrada.ahora);
        if(!lista(consulta.candidatos).length&&!consulta.borrador?.alumnoId&&!comando.split(' ').some(n=>nombres.has(n)))return bloquear('desconocida','No identifiqué ese nombre en el catálogo; prueba otro nombre o apellido.','alumnoId');
      }
      // Todas las operaciones se delegan con una copia; si hay error o una
      // reasociación no demostrable, se conserva exactamente el borrador previo.
      let r;
      try{r=motor.turno(comando,tipo==='agenda'?null:copia(b),entrada.ahora);}
      catch(_){return bloquear('error','No pude interpretar esa instrucción. El borrador no cambió.');}
      if(!r?.borrador)return bloquear('desconocida','No pude preparar esa propuesta. El borrador no cambió.');
      const borrador=copia(r.borrador);
      if(filas(borrador).length>MAX_CLASES)return bloquear('limite','Divide el borrador en lotes de hasta 100 clases.');
      if(Object.prototype.hasOwnProperty.call(borrador,'confirmado'))borrador.confirmado=false;
      const id=idsNuevos(borrador,estado,tipo,comando);
      if(!id)return bloquear('asociacion_ambigua','No puedo conservar la identidad de las clases en ese cambio; indica el número exacto.','asociacion');
      const respuesta=textoSeguro(r.respuesta).split('\n').filter(l=>!/^Vista previa (?:completa|confirmada)\b/.test(l)&&l!=='No se guardó ninguna clase.').join('\n');
      const siguiente={version:VERSION,borrador,ids:id.ids,secuencia:id.secuencia,completo:r.completo===true,respuesta};
      return salida(tipo==='nombre'?'aclarar':tipo,siguiente);
    }
    return Object.freeze({interpretar});
  }
  return Object.freeze({VERSION,ZONA,MAX_CLASES,crearLenguaje});
});
