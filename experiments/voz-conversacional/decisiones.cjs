'use strict';
// Fase 3: validación independiente, sin mutaciones ni credenciales.
// La agenda se consulta de nuevo en cada validación y al confirmar.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.KodamaDecisiones=factory();
})(globalThis,function(){
  const ZONA='America/La_Paz',MAX=100,MAX_RANGO=31;
  const formato=new Intl.DateTimeFormat('en-CA',{timeZone:ZONA,year:'numeric',month:'2-digit',day:'2-digit'});
  const fechaValida=f=>typeof f==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(f)&&Number.isFinite(Date.parse(f+'T00:00:00Z'))&&new Date(f+'T00:00:00Z').toISOString().slice(0,10)===f;
  const horaValida=h=>typeof h==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(h);
  const min=h=>Number(h.slice(0,2))*60+Number(h.slice(3));
  const texto=x=>typeof x==='string'&&x.trim().length>0;
  const fechaHoy=ahora=>{const p=Object.fromEntries(formato.formatToParts(ahora).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
  const dia=f=>Date.parse(f+'T00:00:00Z')/86400000;
  const abortar=signal=>{if(signal?.aborted)throw Error('cancelado');};
  const noVerificado=()=>({estado:'no_verificado',conflictos:[],avisos:['No se pudo comprobar completamente el catálogo o la agenda. No se confirmó nada.']});
  const resultado=(estado,conflictos=[],avisos=[])=>({estado,conflictos:[...new Set(conflictos)],avisos:[...new Set(avisos)]});
  function archivado(x){
    if(x===true||x==='TRUE')return true;
    if(x===false||x===''||x==='FALSE')return false;
    throw Error('estado_archivo_invalido');
  }
  function catalogoActivo(filas){
    if(!Array.isArray(filas))throw Error('catalogo_invalido');
    const ids=new Set(),activos=[];
    for(const a of filas){
      if(!a||!texto(a.id)||ids.has(a.id))throw Error('catalogo_incompleto');
      ids.add(a.id);
      if(archivado(a.archivado))continue;
      if(!texto(a.nombre)||typeof a.apellido!=='string')throw Error('nombre_invalido');
      activos.push({id:a.id,nombre:(a.nombre+' '+a.apellido).replace(/\s+/g,' ').trim()});
    }
    return activos;
  }
  function bloquesValidos(filas,desde,hasta){
    if(!Array.isArray(filas))throw Error('agenda_invalida');
    const ids=new Set(),bloques=[];
    for(const b of filas){
      if(!b||!texto(b.id)||ids.has(b.id)||!fechaValida(b.fecha)||b.fecha<desde||b.fecha>hasta)throw Error('agenda_incompleta');
      ids.add(b.id);
      if(archivado(b.archivado))continue;
      const estado=String(b.estado??'').trim().toLowerCase()||'programada';
      if(estado==='cancelada'||estado==='cancelado')continue;
      if(!['programada','dictada','movida'].includes(estado))throw Error('estado_bloque_invalido');
      if(!horaValida(b.inicio)||!horaValida(b.fin)||b.inicio>=b.fin)throw Error('hora_bloque_invalida');
      bloques.push({id:b.id,fecha:b.fecha,inicio:b.inicio,fin:b.fin});
    }
    return bloques;
  }
  // Ronda 4: bloques para responder preguntas («¿qué clases tengo mañana?»). Solo lectura.
  // Devuelve lo que se muestra: horario, título, área y nombres de alumnos (sin otros datos).
  function bloquesAgenda(filas,desde,hasta,nombres){
    if(!Array.isArray(filas))throw Error('agenda_invalida');
    const salida=[];
    for(const b of filas){
      if(!b||!texto(b.id)||!fechaValida(b.fecha)||b.fecha<desde||b.fecha>hasta)throw Error('agenda_incompleta');
      if(archivado(b.archivado))continue;
      const estado=String(b.estado??'').trim().toLowerCase()||'programada';
      if(estado==='cancelada'||estado==='cancelado')continue;
      if(!horaValida(b.inicio)||!horaValida(b.fin)||b.inicio>=b.fin)throw Error('hora_bloque_invalida');
      const ids=String(b.alumno_id??'').split(',').map(x=>x.trim()).filter(Boolean);
      salida.push({id:b.id,fecha:b.fecha,inicio:b.inicio,fin:b.fin,titulo:typeof b.titulo==='string'?b.titulo:'',area:typeof b.area==='string'?b.area:'',
        alumnos:ids.map(id=>nombres.get(id)).filter(Boolean)});
    }
    return salida;
  }
  function nombresDe(filas){
    const m=new Map();
    for(const a of Array.isArray(filas)?filas:[])if(a&&texto(a.id)&&texto(a.nombre))m.set(a.id,(a.nombre+' '+(a.apellido||'')).replace(/\s+/g,' ').trim());
    return m;
  }
  function comprobarRango(desde,hasta){
    if(!fechaValida(desde)||!fechaValida(hasta)||desde>hasta||dia(hasta)-dia(desde)>=MAX_RANGO)throw Error('rango_invalido');
  }
  // Solo estos dos nombres de acción salen de este adaptador. No acepta
  // acciones arbitrarias, SQL, sesiones ni tokens enviados por el parser.
  function crearAdaptadorReal({api,identidad}={}){
    if(typeof api?.llamar!=='function'||typeof identidad!=='function')throw Error('adaptador_invalido');
    const cuenta=identidad();
    if(!texto(cuenta))throw Error('sin_sesion');
    function verificarSesion(){if(identidad()!==cuenta)throw Error('sesion_cambio');}
    async function leer(accion,parametros,signal){
      abortar(signal);verificarSesion();
      const r=await api.llamar(accion,parametros);
      abortar(signal);verificarSesion();
      if(r?.ok!==true||!r.data)throw Error('lectura_no_verificada');
      return r.data;
    }
    return Object.freeze({
      verificarSesion,
      async listarAlumnos({signal}={}){
        const r=await leer('listarAlumnos',undefined,signal);
        return catalogoActivo(r.alumnos);
      },
      async listarBloquesRango({desde,hasta,signal}={}){
        comprobarRango(desde,hasta);
        // KodamaBackend.listarBloquesRango usa KodamaDB.leer, que recorre
        // las páginas de 1000 registros hasta completar el rango.
        const r=await leer('listarBloquesRango',{desde,hasta},signal);
        return {desde,hasta,completo:true,bloques:bloquesValidos(r,desde,hasta)};
      },
      async listarAgenda({desde,hasta,signal}={}){
        comprobarRango(desde,hasta);
        const [filas,alumnos]=await Promise.all([leer('listarBloquesRango',{desde,hasta},signal),leer('listarAlumnos',undefined,signal)]);
        return bloquesAgenda(filas,desde,hasta,nombresDe(alumnos.alumnos));
      }
    });
  }
  // Datos completamente ficticios; ninguna conexión ni persistencia.
  // agendaDemo (Date): agrega unos bloques ficticios desde pasado mañana (mañana queda libre para
  // la prueba de Chromium), para probar las preguntas.
  function bloquesDemo(ahora){
    const hoy=fechaHoy(ahora),mas=n=>new Date(Date.parse(hoy+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
    return [
      {id:'demo-b1',fecha:mas(2),inicio:'09:00',fin:'10:00',titulo:'Cálculo II',area:'Universidad',archivado:'',estado:'programada'},
      {id:'demo-b2',fecha:mas(2),inicio:'11:00',fin:'12:00',titulo:'',area:'Academia Fractal',alumno_id:'demo-2',archivado:'',estado:'programada'},
      {id:'demo-b3',fecha:mas(2),inicio:'18:00',fin:'19:30',titulo:'',area:'Academia Fractal',alumno_id:'demo-3',archivado:'',estado:'programada'},
      {id:'demo-b4',fecha:mas(3),inicio:'10:00',fin:'11:00',titulo:'',area:'Academia Fractal',alumno_id:'demo-4',archivado:'',estado:'programada'}
    ];
  }
  function crearAdaptadorSintetico({alumnos,bloques,agendaDemo}={}){
    const a=alumnos||[
      {id:'demo-1',nombre:'Mateo',apellido:'Campos',archivado:''},
      {id:'demo-2',nombre:'Elena',apellido:'Rojas',archivado:''},
      {id:'demo-3',nombre:'Nicolás',apellido:'Flores',archivado:''},
      {id:'demo-4',nombre:'Ana',apellido:'Pérez',archivado:''},
      {id:'demo-5',nombre:'Ana',apellido:'Paredes',archivado:''},
      {id:'demo-6',nombre:'María del Carmen',apellido:'Salazar',archivado:''}
    ];
    const b=bloques||(agendaDemo?bloquesDemo(agendaDemo):[]);
    // Validar primero los campos de fecha de todos los fixtures; no ocultar
    // registros defectuosos mediante el filtro de rango.
    if(!Array.isArray(b)||b.some(x=>!x||!fechaValida(x.fecha)))throw Error('agenda_sintetica_invalida');
    return Object.freeze({
      verificarSesion(){},
      async listarAlumnos({signal}={}){abortar(signal);return catalogoActivo(a);},
      async listarBloquesRango({desde,hasta,signal}={}){
        abortar(signal);comprobarRango(desde,hasta);
        return {desde,hasta,completo:true,bloques:bloquesValidos(b.filter(x=>x.fecha>=desde&&x.fecha<=hasta),desde,hasta)};
      },
      async listarAgenda({desde,hasta,signal}={}){
        abortar(signal);comprobarRango(desde,hasta);
        return bloquesAgenda(b.filter(x=>x.fecha>=desde&&x.fecha<=hasta),desde,hasta,nombresDe(a));
      }
    });
  }
  const cruza=(a,b)=>a.fecha===b.fecha&&a.inicio<b.fin&&b.inicio<a.fin;
  function rangos(fechas){
    const orden=[...new Set(fechas)].sort(),r=[];
    for(const f of orden){
      const anterior=r.at(-1);
      // Agrupar fechas próximas (hasta 7 días de separación) sin consultar
      // más de 31 días seguidos. No expandir una consulta a años completos.
      if(anterior&&dia(f)-dia(anterior.hasta)<=7&&dia(f)-dia(anterior.desde)<MAX_RANGO)anterior.hasta=f;
      else r.push({desde:f,hasta:f});
    }
    return r;
  }
  async function validar({clases,pendientes,ahora,adaptador,catalogo,signal}={}){
    const avisos=[],conflictos=[];
    try{
      abortar(signal);
      if(!adaptador||typeof adaptador.verificarSesion!=='function'||typeof adaptador.listarAlumnos!=='function'||typeof adaptador.listarBloquesRango!=='function')return noVerificado();
      adaptador.verificarSesion();
      if(!ahora||typeof ahora.getTime!=='function'||!Number.isFinite(ahora.getTime()))return noVerificado();
      if(!Array.isArray(pendientes)||pendientes.length)return resultado('pendiente',[],['Resuelve los datos pendientes antes de revisar.']);
      if(!Array.isArray(clases)||!clases.length||clases.length>MAX)return resultado('pendiente',[],['La propuesta debe contener entre 1 y 100 clases.']);
      const hoy=fechaHoy(ahora),ids=new Set();
      for(const [i,c] of clases.entries()){
        if(!c||!texto(c.idLocal)||ids.has(c.idLocal)||!texto(c.alumnoId)||!texto(c.alumno)||!fechaValida(c.fecha)||c.fecha<hoy||!horaValida(c.inicio)||!horaValida(c.fin)||c.inicio>=c.fin||!Number.isInteger(c.duracionMin)||c.duracionMin!==min(c.fin)-min(c.inicio)||!Array.isArray(c.candidatos)||c.candidatos.length){
          avisos.push('Clase '+(i+1)+': revisa identidad, fecha y horario.');
        }
        if(c?.idLocal)ids.add(c.idLocal);
      }
      if(avisos.length)return resultado('pendiente',[],avisos);
      // El actor suministra el catálogo obtenido por lectura en ESTE turno.
      // Si se llama fuera del actor, se obtiene uno nuevo aquí.
      const activos=catalogo===undefined?await adaptador.listarAlumnos({signal}):catalogo;
      abortar(signal);adaptador.verificarSesion();
      if(!Array.isArray(activos)||!activos.every(a=>a&&texto(a.id)&&texto(a.nombre))||new Set(activos.map(a=>a.id)).size!==activos.length)return noVerificado();
      const mapa=new Map(activos.map(a=>[a.id,a.nombre]));
      for(const [i,c] of clases.entries())if(mapa.get(c.alumnoId)!==c.alumno)avisos.push('Clase '+(i+1)+': el alumno no está activo o cambió su identidad.');
      if(avisos.length)return resultado('pendiente',[],avisos);
      for(let i=0;i<clases.length;i++)for(let j=i+1;j<clases.length;j++)if(cruza(clases[i],clases[j])){
        conflictos.push('Clases '+(i+1)+' y '+(j+1)+': horarios superpuestos; aclara si es una clase grupal. El laboratorio no confirma grupos.');
      }
      if(conflictos.length)return resultado('conflicto',conflictos);
      const grupos=rangos(clases.map(c=>c.fecha)),agenda=[],vistos=new Set();
      // Concurrencia limitada para no saturar la conexión.
      for(let i=0;i<grupos.length;i+=4){
        abortar(signal);adaptador.verificarSesion();
        const lote=grupos.slice(i,i+4);
        const lecturas=await Promise.all(lote.map(r=>adaptador.listarBloquesRango({...r,signal})));
        abortar(signal);adaptador.verificarSesion();
        for(let j=0;j<lecturas.length;j++){
          const r=lecturas[j],g=lote[j];
          if(!r||r.completo!==true||r.desde!==g.desde||r.hasta!==g.hasta||!Array.isArray(r.bloques))return noVerificado();
          for(const b of r.bloques){
            if(!b||!texto(b.id)||vistos.has(b.id)||!fechaValida(b.fecha)||b.fecha<g.desde||b.fecha>g.hasta||!horaValida(b.inicio)||!horaValida(b.fin)||b.inicio>=b.fin)return noVerificado();
            vistos.add(b.id);agenda.push(b);
          }
        }
      }
      const fechas=new Map();
      for(const b of agenda){if(!fechas.has(b.fecha))fechas.set(b.fecha,[]);fechas.get(b.fecha).push(b);}
      for(const [i,c] of clases.entries())for(const b of fechas.get(c.fecha)||[])if(cruza(c,b))conflictos.push('Clase '+(i+1)+': ya existe un bloque de '+b.inicio+' a '+b.fin+' el '+c.fecha+'.');
      abortar(signal);adaptador.verificarSesion();
      return resultado(conflictos.length?'conflicto':'valido',conflictos);
    }catch(e){if(signal?.aborted)throw Error('cancelado');return noVerificado();}
  }
  return Object.freeze({crearAdaptadorReal,crearAdaptadorSintetico,validar,rangos,fechaHoy});
});
