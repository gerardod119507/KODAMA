'use strict';
// Núcleo v2: no importa voz.js, gramatica.cjs ni lenguaje.cjs.
const T=require('./temporal.cjs');
const N=require('./nlu.cjs');
const ZONA=T.ZONA,MAX=100;
const copy=x=>JSON.parse(JSON.stringify(x));
const control={confirmar:['confirma','confirmar','confirma todas','confirma todo','confirmar simulacion','acepta todas','acepta todo','confirmar todas'],cancelar:['cancela todo','cancela','cancelar','reinicia','reiniciar','nueva conversacion','nueva prueba','olvida todo','empezar de nuevo']};
const palabra=s=>T.normal(s).replace(/[^\p{L}\p{N}\s:]/gu,' ').replace(/\s+/g,' ').trim();
function alumnosEn(t,catalogo){
  const aliases=new Map();
  for(const a of catalogo){
    const full=palabra(a.nombre);if(!full)continue;
    for(const alias of new Set([full,full.split(' ')[0]])){
      if(alias.length<3)continue;
      if(!aliases.has(alias))aliases.set(alias,[]);
      aliases.get(alias).push({id:a.id,nombre:a.nombre});
    }
  }
  const tokens=[...t.matchAll(/\b[\p{L}]+\b/gu)],out=[];
  for(let k=0;k<tokens.length;k++){
    let hit=null,stop=k;
    for(let j=Math.min(tokens.length-1,k+7);j>=k;j--){
      const i=tokens[k].index,end=tokens[j].index+tokens[j][0].length;
      const a=palabra(t.slice(i,end)),op=aliases.get(a);
      if(op){hit={i,j:end,opciones:op,alias:a};stop=j;break;}
    }
    if(hit){out.push(hit);k=stop;}
  }
  return out;
}
function identidad(n){
  return n?.opciones?.length===1?{alumnoId:n.opciones[0].id,alumno:n.opciones[0].nombre,candidatos:[]}:{alumnoId:null,alumno:null,candidatos:n?.opciones||[]};
}
function row(n,fecha,h,duracion){
  const ini=h?.inicio||null;
  let fin=h?.fin||null;
  if(!fin&&ini&&duracion&&T.min(ini)+duracion<1440)fin=T.hhmm(T.min(ini)+duracion);
  return {...identidad(n),fecha:fecha||null,inicio:ini,fin,duracionMin:ini&&fin&&fin>ini?T.min(fin)-T.min(ini):duracion||null,problema:h?.problema||null};
}
function deDuplicar(a){const keys=new Set();return a.filter(r=>{const k=JSON.stringify([r.alumnoId,r.candidatos,r.fecha,r.inicio,r.fin,r.duracionMin]);if(keys.has(k))return false;keys.add(k);return true;});}
function asignar(clausula,catalogo,ref,globalScope,heredada=null,globalDur=null){
  const t=T.normalizar(clausula);
  const nombres=alumnosEn(t,catalogo);
  const scope={...globalScope,...T.alcance(t,ref)};
  // El límite declarado en toda la instrucción también aplica a los segmentos.
  for(const k of ['hasta','semanas'])if(scope[k]===null)scope[k]=globalScope[k];
  if(globalScope.semanaSiguiente&&!scope.semanaSiguiente){scope.desde=globalScope.desde;scope.semanaSiguiente=true;}
  if(globalScope.hasta&&scope.desde<globalScope.desde)scope.desde=globalScope.desde;
  const dur=T.duraciones(t,ref).map(x=>x.min),duration=dur.length?dur[0]:globalDur;
  const issues=[],tr=T.tramos(t,ref);
  if(T.uniq(dur).length>1&&tr.length<=1)issues.push('Indica cuál duración corresponde a esta clase.');
  const wd=[...t.matchAll(T.dayRe)].map(m=>({i:m.index,j:m.index+m[0].length,d:T.dias.indexOf(m[0].replace(/^(sabado|domingo)s$/,'$1'))}));
  const uniqueDays=T.uniq(wd.map(x=>x.d));
  const fd=T.fechasDe(t,ref).filter(x=>!wd.some(d=>d.i<x.j&&d.j>x.i)&&!scope.hasta);
  const fechas=T.uniq(fd.map(x=>x.fecha));
  let slots=[];
  if(uniqueDays.length){
    if(tr.length>1){
      const marked=tr.map(h=>({h,d:wd.filter(d=>d.i<h.i).at(-1)?.d}));
      const represented=T.uniq(marked.map(x=>x.d));
      if(marked.every(x=>x.d!==undefined)&&uniqueDays.every(x=>represented.includes(x))&&represented.length===marked.length){
        for(const {h,d} of marked)for(const f of T.fechasSemana(d,scope,ref))slots.push({f,h});
      }else if(marked.every(x=>x.d===undefined)&&tr.length===uniqueDays.length){
        for(const [i,d] of uniqueDays.entries())for(const f of T.fechasSemana(d,scope,ref))slots.push({f,h:tr[i]});
      }else{
        issues.push('Mencionaste días y horarios que no se corresponden uno a uno. ¿Qué horario va con cada día?');
        slots=uniqueDays.map(d=>({f:T.fechasSemana(d,{...scope,semanas:null,hasta:null},ref)[0]||null,h:null}));
      }
    }else{
      for(const d of uniqueDays)for(const f of T.fechasSemana(d,scope,ref))slots.push({f,h:tr[0]||null});
    }
    if(scope.recurrencia&&!scope.hasta&&!scope.semanas&&!scope.semanaSiguiente&&/\b(?:cada|todos los|los dias)\s+(?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?)\b/.test(t))issues.push('¿Hasta qué fecha o por cuántas semanas se repiten las clases?');
  }else if(fechas.length){
    if(tr.length===fechas.length)slots=fechas.map((f,i)=>({f,h:tr[i]}));
    else if(tr.length<=1)slots=fechas.map(f=>({f,h:tr[0]||null}));
    else if(fechas.length===1)slots=tr.map(h=>({f:fechas[0],h}));
    else{issues.push('¿Qué horario corresponde a cada fecha?');slots=fechas.map(f=>({f,h:null}));}
  }else{
    slots=tr.length?tr.map(h=>({f:heredada,h})):[{f:heredada,h:null}];
  }
  if(!slots.length){issues.push('El período de repetición no es válido o supera el límite de un año.');slots=[{f:null,h:tr[0]||null}];}
  if(slots.length>MAX){issues.push('La propuesta supera 100 clases; reduce el período.');slots=slots.slice(0,MAX);}
  const ids=nombres.length?nombres:[null];
  let rows=[];
  if(ids.length===1)rows=slots.map(s=>row(ids[0],s.f,s.h,duration));
  else if(slots.length===1){
    rows=ids.map(n=>row(n,slots[0].f,slots[0].h,duration));
    issues.push('Hay varios alumnos para un mismo horario. ¿Es una clase grupal o clases individuales? El laboratorio aún no confirma grupos.');
  }else if(ids.length===slots.length&&!issues.length&&!scope.semanas&&!scope.hasta){
    rows=ids.map((n,i)=>row(n,slots[i].f,slots[i].h,duration));
  }else{
    issues.push('No pude asociar los alumnos con los días y horarios sin inventar datos. Indica qué fecha y hora corresponde a cada alumno.');
    rows=ids.map(n=>row(n,null,null,duration));
  }
  if(/\b(?:alumno|estudiante)\s+nuevo\b/.test(t)&&!nombres.length)issues.push('¿Cómo se llama el alumno nuevo? En esta prueba solo podemos simular con alumnos registrados.');
  if(scope.semanas&&scope.semanas>52)issues.push('El máximo de repetición es 52 semanas.');
  if(duration&&rows.some(r=>r.inicio&&r.fin&&r.duracionMin!==duration))issues.push('La duración indicada no coincide con el horario de inicio y fin.');
  return {rows,issues,fecha:fechas.length===1?fechas[0]:T.uniq(slots.map(x=>x.f).filter(Boolean)).length===1?slots[0].f:null};
}
function analizar(texto,catalogo,ref){
  const t=T.normalizar(texto),scope=T.alcance(t,ref);
  const globalDur=T.duraciones(t,ref);let gd=globalDur.length===1?globalDur[0].min:null;
  const parts=t.split(/\b(?:luego|despues|a continuacion|por ultimo|finalmente|ademas)(?:\s+tenemos)?\s+(?=(?:una|otra|la|un|otro|el|clase|sesion|agenda|programa|crea|con|para)\b)/).filter(Boolean);
  let filas=[],issues=[],fecha=null;
  for(const p of parts){
    const r=asignar(p,catalogo,ref,scope,fecha,gd);
    filas.push(...r.rows);issues.push(...r.issues);fecha=r.fecha||fecha;
  }
  filas=deDuplicar(filas);
  const cantidades=T.cantidades(t).filter(n=>n!==1||filas.length===1);
  if(cantidades.length>1)issues.push('Mencionaste cantidades distintas ('+cantidades.join(' y ')+'). ¿Cuántas clases quieres en total?');
  else if(cantidades.length===1&&cantidades[0]!==filas.length)issues.push('Pediste '+cantidades[0]+' clases y hay '+filas.length+' propuestas. ¿Cómo quieres distribuirlas?');
  if(filas.length>MAX){issues.push('La propuesta supera 100 clases. Reduce el período.');filas=filas.slice(0,MAX);}
  return {filas,issues:T.uniq(issues)};
}
function proyectar(r){
  const {problema,...c}=r;
  return {...c,procedencia:{alumnoId:c.alumnoId?'entidad_catalogo':'pendiente',fecha:c.fecha?'biblioteca_temporal':'pendiente',inicio:c.inicio?'biblioteca_temporal':'pendiente',fin:c.fin?'biblioteca_temporal_o_duracion':'pendiente',duracionMin:c.duracionMin?'derivada':'pendiente'},detalle:{horaPendiente:!c.inicio,rangoPendiente:!c.fin,problema:problema||null}};
}
function pendientes(estado,ref){
  if(!estado)return [{campo:'entrada',motivo:'¿Qué clase quieres preparar?'}];
  const p=estado.issues.map(motivo=>({campo:'asociacion',motivo}));
  const add=(campo,motivo,c)=>p.push({campo,motivo,claseId:c.idLocal});
  if(!estado.filas.length)p.push({campo:'entrada',motivo:'No hay clases en el borrador.'});
  for(const c of estado.filas){
    if(!c.alumnoId)add('alumnoId',c.candidatos.length?'¿Cuál de los alumnos sugeridos quieres?':'¿Para qué alumno es la clase?',c);
    if(!T.validDate(c.fecha)||c.fecha<ref.hoy)add('fecha','¿En qué fecha será la clase?',c);
    if(!T.validTime(c.inicio))add('inicio','¿A qué hora empieza? Indica mañana o tarde si corresponde.',c);
    if(c.fecha===ref.hoy&&c.inicio&&c.inicio<=ref.hora)add('inicio','Ese horario ya pasó hoy. ¿Qué horario futuro quieres?',c);
    if(!T.validTime(c.fin)||c.inicio&&c.fin<=c.inicio)add('fin','¿A qué hora termina o cuánto dura?',c);
    if(c.problema)add('rango',c.problema,c);
  }
  return p;
}
function respuesta(estado,p){
  if(!estado||!estado.filas.length)return p[0]?.motivo||'No hay clases todavía.';
  const rows=estado.filas.map((c,i)=>(i+1)+'. '+(c.alumno||'Alumno pendiente')+' | '+(c.fecha||'Fecha pendiente')+' | '+(c.inicio||'?')+' – '+(c.fin||'?'));
  return estado.filas.length+' clase(s) propuestas:\n'+rows.join('\n')+(p.length?'\n'+p[0].motivo:'');
}
function crearLenguaje({catalogo}){
  if(!Array.isArray(catalogo))throw Error('catalogo_invalido');
  async function interpretar(entrada,previo=null){
    const texto=String(entrada?.texto||'').trim(),ref=T.referencia(entrada.ahora);
    const anterior=previo?.version===2?copy(previo):null;
    const state=anterior||{version:2,filas:[],issues:[],secuencia:0};
    const finish=(intencion,estado=state,mensaje=null,extra=[])=>{
      const p=extra.concat(pendientes(estado,ref));
      return {version:2,intencion,estado,clases:(estado?.filas||[]).map(proyectar),pendientes:p,avisos:[],listoParaValidar:Boolean(estado?.filas.length&&!p.length),respuestaOrientativa:mensaje||respuesta(estado,p)};
    };
    const reject=(msg,intencion='desconocida')=>finish(intencion,anterior,msg,[{campo:'entrada',motivo:msg}]);
    if(!texto||texto.length>12000)return reject('Escribe una instrucción válida.','entrada_invalida');
    const t=T.normalizar(texto),simple=palabra(t);
    if(control.cancelar.includes(simple))return finish('cancelar',null,'Borrador descartado. ¿Qué quieres preparar?');
    if(control.confirmar.includes(simple))return finish('confirmar',anterior);
    // Las operaciones de escritura permanecen fuera de alcance independientemente del modelo.
    if(/\b(?:pagar|pago|pagos|cobrar|cobro|cobros|sql|contrasena|credenciales|transferencia)\b/.test(t)||/^\s*(?:guarda|guardar|ejecuta|ejecutar|borra|elimina|crea|registra)\s+(?:un |una |el |la |todos los )?(?:alumnos?|estudiantes?|datos|registros|base de datos)\b/.test(t))return reject('En el laboratorio solo preparo clases simuladas. No puedo ejecutar esa operación.','fuera_de_alcance');
    if(/\b(?:no (?:agendes|programes|crees|quiero|reserves)|no quiero que)\b/.test(t))return reject('No prepararé una clase sin una instrucción afirmativa.');
    const matches=alumnosEn(t,catalogo);
    let masked=t;
    for(const m of matches.slice().reverse())masked=masked.slice(0,m.i)+' alumno '+masked.slice(m.j);
    const pred=await N.clasificar(masked);
    const temporal=T.tramos(t,ref),duration=T.duraciones(t,ref),dates=T.fechasDe(t,ref),hasDay=T.dayRe.test(t);T.dayRe.lastIndex=0;
    const hasEntity=matches.length||temporal.length||duration.length||dates.length||hasDay;
    const hasClass=/\b(?:clases?|sesiones?)\b/.test(t);
    let intent=pred.intencion;
    // La evidencia semántica permite al modelo abstenerse sin exigir un
    // verbo inicial exacto. No basta para autorizar escrituras.
    if((intent==='None'||pred.confianza<0.55||intent==='aclarar')&&hasClass&&hasEntity&&!/^\s*(?:cambia|corrige|quita|mueve|retira|elimina|borra)\b/.test(t))intent='agenda';
    if((intent==='None'||pred.confianza<0.55)&&anterior&&hasEntity&&!hasClass)intent='aclarar';
    if(['saludo','ayuda','consultar','despedida'].includes(intent)&&pred.confianza>=0.55&&!hasClass)return finish(intent,anterior);
    if(intent==='fuera_de_alcance'&&!hasClass)return reject('Todavía no puedo realizar esa operación.','fuera_de_alcance');
    if(intent==='agenda'||intent==='agregar'){
      const a=analizar(t,catalogo,ref);
      if(!a.filas.length||!hasClass&&!hasEntity)return reject('¿Qué clase quieres preparar?');
      const filas=a.filas.map(r=>({...r,idLocal:'clase-'+(++state.secuencia)}));
      if(intent==='agregar'&&anterior){state.filas=state.filas.concat(filas);state.issues=T.uniq(state.issues.concat(a.issues));}
      else {state.filas=filas;state.issues=a.issues;}
      if(state.filas.length>MAX){state.issues.push('No se pueden revisar más de 100 clases.');state.filas=state.filas.slice(0,MAX);}
      return finish(intent);
    }
    if(!anterior)return reject('¿Quieres preparar una clase? Dime para quién, cuándo y a qué hora.');
    if(!['corregir','retirar','aclarar'].includes(intent)&&hasEntity)intent='aclarar';
    const nums=T.numeros(t),indice=nums.find(n=>/\b(?:clase|sesion|numero|opcion)\s*$/.test(t.slice(0,n.i)))?.n;
    let selected=[];
    if(/\b(?:todas|todos|cada una|cada clase)\b/.test(t))selected=state.filas;
    else if(Number.isInteger(indice)&&indice>=1&&indice<=state.filas.length&&!/^\s*opcion\b/.test(t))selected=[state.filas[indice-1]];
    else if(matches.length===1&&matches[0].opciones.length===1){
      selected=state.filas.filter(r=>r.alumnoId===matches[0].opciones[0].id);
    }
    if(!selected.length&&state.filas.length===1)selected=state.filas;
    if(intent==='retirar'){
      if(selected.length!==1)return reject('¿Qué número de clase quieres quitar?','asociacion_ambigua');
      state.filas=state.filas.filter(r=>r!==selected[0]);return finish('retirar');
    }
    if(intent!=='corregir'&&intent!=='aclarar')return reject('No pude determinar qué deseas cambiar. El borrador permanece igual.');
    // Selección inequívoca de candidato de identidad.
    if(/^\s*opcion\b/.test(t)&&Number.isInteger(indice)){
      const pending=state.filas.filter(r=>!r.alumnoId&&r.candidatos.length);
      if(pending.length!==1||!pending[0].candidatos[indice-1])return reject('¿Para qué clase y qué opción de alumno?','asociacion_ambigua');
      const a=pending[0].candidatos[indice-1];Object.assign(pending[0],{alumnoId:a.id,alumno:a.nombre,candidatos:[]});return finish('aclarar');
    }
    if(!selected.length&&duration.length===1&&state.filas.every(r=>!r.fin))selected=state.filas;
    if(!selected.length&&matches.length===1&&state.filas.filter(r=>!r.alumnoId).length===1)selected=state.filas.filter(r=>!r.alumnoId);
    if(!selected.length&&dates.length===1&&state.filas.filter(r=>!r.fecha).length===1)selected=state.filas.filter(r=>!r.fecha);
    if(!selected.length)return reject('¿A cuál clase te refieres? Puedes indicar el número o decir todas.','asociacion_ambigua');
    let changed=false;
    const wd=[...t.matchAll(T.dayRe)];
    const newDate=dates.length===1?dates[0].fecha:wd.length===1?T.fechasSemana(T.dias.indexOf(wd[0][0].replace(/^(sabado|domingo)s$/,'$1')),T.alcance(t,ref),ref)[0]:null;
    for(const r of selected){
      if(newDate){r.fecha=newDate;changed=true;}
      if(matches.length===1&&(!r.alumnoId||intent==='corregir')&&matches[0].opciones.length===1){Object.assign(r,identidad(matches[0]));changed=true;}
      if(temporal.length===1){const h=temporal[0];if(h.inicio){r.inicio=h.inicio;r.fin=h.fin||null;changed=true;}else if(h.fin){r.fin=h.fin;changed=true;}r.problema=h.problema||null;}
      if(duration.length===1){r.duracionMin=duration[0].min;r.fin=r.inicio&&T.min(r.inicio)+r.duracionMin<1440?T.hhmm(T.min(r.inicio)+r.duracionMin):null;changed=true;}
      else if(r.inicio&&r.fin&&r.fin>r.inicio)r.duracionMin=T.min(r.fin)-T.min(r.inicio);
      else if(r.inicio&&r.duracionMin&&T.min(r.inicio)+r.duracionMin<1440)r.fin=T.hhmm(T.min(r.inicio)+r.duracionMin);
    }
    if(!changed)return reject('Necesito un dato concreto de la clase que quieres modificar.');
    // Las ambigüedades globales nunca desaparecen al rellenar otro campo.
    return finish(intent);
  }
  return {interpretar};
}
module.exports={ZONA,crearLenguaje,analizar,alumnosEn,preparar:N.preparar};
