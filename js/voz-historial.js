/* Historial privado y opcional de pruebas de voz. Sin audio ni envíos de red. */
(function(root,factory){
  'use strict';
  if(typeof module==='object'&&module.exports)module.exports=factory;
  else root.KodamaVozHistorial=factory({storage:()=>root.localStorage,scope:()=>{
    try{
      if(typeof KodamaApi!=='undefined'&&KodamaApi.haySesion()){
        const cuenta=String(KodamaSupabase.correo()||'').trim().toLowerCase();
        return cuenta?'cuenta:'+cuenta:null;
      }
      return 'dispositivo';
    }catch(_){return null;}
  },notify:()=>queueMicrotask(()=>root.dispatchEvent(new Event('kodama:voz-historial')))});
})(typeof window!=='undefined'?window:globalThis,function(opts){
  'use strict';
  const {storage,scope,notify=()=>{},now=()=>new Date(),id=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)}=opts;
  const PREFIJO='kodama.voz.historial.v1.',MAX=500,MAX_CHARS=1500000;
  const inicial=()=>({version:1,activo:false,registros:[]});
  const key=()=>{const s=scope();if(typeof s!=='string'||!s)throw Error('sin_ambito');return PREFIJO+encodeURIComponent(s);};
  let aviso='';
  function avisar(t=''){aviso=t;try{notify();}catch(_){}}
  function read(k){
    const raw=storage().getItem(k);
    if(raw===null)return inicial();
    const d=JSON.parse(raw);
    if(d?.version!==1||typeof d.activo!=='boolean'||!Array.isArray(d.registros))throw Error('historial_invalido');
    return d;
  }
  function write(k,d){
    const raw=JSON.stringify(d);
    if(raw.length>MAX_CHARS)throw Error('limite_historial');
    storage().setItem(k,raw);
  }
  const error=e=>avisar(e?.message==='limite_historial'?'Historial lleno. Exporta y borra el historial para continuar.':'No se pudo guardar el historial local. Revisa el espacio o los permisos.');
  const texto=(v,n)=>typeof v==='string'?v.slice(0,n):'';
  const fecha=()=>now().toISOString();
  function estado(){
    try{
      const d=read(key());
      return {activo:d.activo,registros:d.registros.slice(),aviso:aviso||(d.registros.length>=MAX?'Historial lleno. Exporta y borra el historial para continuar.':''),limite:MAX,disponible:true};
    }catch(_){return {activo:false,registros:[],aviso:'Historial local no disponible.',limite:MAX,disponible:false};}
  }
  function activar(activo){
    try{
      const k=key(),d=read(k);d.activo=activo===true;
      if(!d.activo)for(const r of d.registros)if(r.estado==='en_curso'){r.estado='interrumpido';r.fin=fecha();}
      write(k,d);avisar();return true;
    }catch(e){error(e);return false;}
  }
  function iniciar(tipo,{motor,modo,origen,entrada,continuacion,combinacion}={}){
    try{
      const k=key(),d=read(k);
      if(!d.activo||!['dictado','interpretacion'].includes(tipo))return null;
      if(d.registros.length>=MAX||JSON.stringify(d).length>MAX_CHARS-100000)throw Error('limite_historial');
      const r={id:id(),inicio:fecha(),tipo,motor:texto(motor,40),modo:texto(modo,40),origen:texto(origen,20),estado:'en_curso',entrada:texto(entrada,12000)};
      if(typeof entrada==='string'&&entrada.length>12000)r.recortado=true;
      if(continuacion===true)r.continuacion=true;
      if(typeof combinacion==='string')r.combinacion=texto(combinacion,40);
      d.registros.push(r);write(k,d);avisar();return Object.freeze({k,id:r.id});
    }catch(e){error(e);return null;}
  }
  function terminar(token,datos={}){
    if(!token)return false;
    try{
      const k=key();if(k!==token.k)return false;
      const d=read(k),r=d.registros.find(x=>x.id===token.id);
      if(!d.activo||!r||r.estado!=='en_curso')return false;
      r.estado=['completo','aclaracion','conflicto','no_verificado','confirmado','error','cancelado','interrumpido','rechazado'].includes(datos.estado)?datos.estado:'completo';
      r.fin=fecha();r.duracionMs=Math.max(0,Date.parse(r.fin)-Date.parse(r.inicio));
      for(const [campo,n] of [['reconocido',12000],['respuesta',24000],['pregunta',4000],['decision',12000],['comparacion',24000],['detalle',1200]]){
        const v=datos[campo];if(typeof v==='string'){r[campo]=texto(v,n);if(v.length>n)r.recortado=true;}
      }
      if(Array.isArray(datos.clases))r.clases=datos.clases.slice(0,100).map(c=>({alumno:texto(c?.alumno,240),fecha:texto(c?.fecha,16),inicio:texto(c?.inicio||c?.hora,16),fin:texto(c?.fin,16)}));
      write(k,d);avisar();return true;
    }catch(e){error(e);return false;}
  }
  function anotar(registroId,esperado){
    try{
      const k=key(),d=read(k),r=d.registros.find(x=>x.id===registroId);
      if(!r)return false;r.esperado=texto(esperado,12000);write(k,d);avisar();return true;
    }catch(e){error(e);return false;}
  }
  function borrar(){
    try{const k=key(),d=read(k);write(k,{...inicial(),activo:d.activo});avisar();return true;}catch(e){error(e);return false;}
  }
  function exportar(){
    const s=estado();if(!s.disponible)throw Error('historial_no_disponible');
    return JSON.stringify({formato:'kodama-voz-pruebas-v1',exportado:fecha(),zonaHoraria:'America/La_Paz',registros:s.registros},null,2);
  }
  return Object.freeze({estado,activar,iniciar,terminar,anotar,borrar,exportar});
});
