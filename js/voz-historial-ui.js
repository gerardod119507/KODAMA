/* Controles del historial privado. No envía datos a la red. */
(function(global){
  'use strict';
  const doc=global.document,H=global.KodamaVozHistorial;
  if(!H)return;
  const ids=['activo','estado','lista','esperado','anotar','exportar','copiar','descargar','borrar','texto','aviso'];
  const e=Object.fromEntries(ids.map(x=>[x,doc.getElementById('hist-voz-'+x)]));
  if(ids.some(x=>!e[x]))return;
  let selected=null,signature='',account='';
  function scope(){try{return typeof KodamaApi!=='undefined'&&KodamaApi.haySesion()?String(KodamaSupabase.correo()||''):'dispositivo';}catch(_){return '';}}
  function vaciar(){e.texto.value='';e.texto.hidden=true;e.copiar.hidden=true;e.descargar.hidden=true;}
  function render(){
    const s=H.estado(),next=scope();
    if(next!==account){account=next;signature='';selected=null;e.esperado.value='';vaciar();}
    e.activo.checked=s.activo;e.activo.disabled=!s.disponible;
    e.estado.textContent=(s.activo?'Registro activo. ':'Registro desactivado. ')+s.registros.length+' de '+s.limite+' eventos guardados.';
    e.aviso.textContent=s.aviso;
    e.exportar.disabled=e.borrar.disabled=!s.disponible||!s.registros.length;
    const rows=s.registros.slice().reverse(),sig=JSON.stringify(rows.map(r=>[r.id,r.estado,r.reconocido,r.entrada,r.esperado]));
    if(sig!==signature){
      signature=sig;const prev=selected;
      e.lista.replaceChildren(...rows.map(r=>{
        const o=doc.createElement('option');o.value=r.id;
        o.textContent=new Date(r.inicio).toLocaleString('es-BO',{timeZone:'America/La_Paz'})+' · '+r.motor+' · '+r.tipo+' · '+r.estado+' · '+String(r.reconocido||r.entrada||r.detalle||'').slice(0,100);return o;
      }));
      selected=rows.some(r=>r.id===prev)?prev:rows[0]?.id||null;e.lista.value=selected||'';
      if(selected!==prev)e.esperado.value=rows.find(r=>r.id===selected)?.esperado||'';
    }
    e.lista.disabled=e.esperado.disabled=e.anotar.disabled=!rows.length;
  }
  e.lista.addEventListener('change',()=>{selected=e.lista.value;e.esperado.value=H.estado().registros.find(r=>r.id===selected)?.esperado||'';});
  e.activo.addEventListener('change',()=>{if(scope()!==account){render();return;}H.activar(e.activo.checked);render();});
  e.anotar.addEventListener('click',()=>{if(scope()!==account){render();return;}if(H.anotar(e.lista.value,e.esperado.value))e.aviso.textContent='Anotación guardada.';vaciar();});
  function preparar(){
    if(scope()!==account){render();return null;}
    try{
      e.texto.value=H.exportar();e.texto.hidden=false;e.copiar.hidden=false;e.descargar.hidden=false;
      e.aviso.textContent='Revisa el archivo antes de compartirlo: puede contener palabras o nombres privados.';return e.texto.value;
    }catch(_){e.aviso.textContent='No se pudo exportar el historial.';return null;}
  }
  e.exportar.addEventListener('click',preparar);
  e.copiar.addEventListener('click',async()=>{
    const text=preparar();if(text===null)return;
    try{await global.navigator.clipboard.writeText(text);e.aviso.textContent='Historial copiado. Puedes pegarlo en el chat.';}
    catch(_){e.texto.focus();e.texto.select();e.aviso.textContent='Texto seleccionado. Usa Copiar en tu dispositivo.';}
  });
  e.descargar.addEventListener('click',()=>{
    const text=preparar();if(text===null)return;
    try{
      const url=URL.createObjectURL(new Blob([text],{type:'application/json'})),a=doc.createElement('a');
      a.href=url;a.download='kodama-pruebas-voz-'+new Date().toISOString().slice(0,10)+'.json';doc.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
      e.aviso.textContent='Descarga solicitada. Si tu dispositivo no descarga el archivo, usa Copiar JSON.';
    }catch(_){e.aviso.textContent='No se pudo descargar. Usa Copiar JSON.';}
  });
  e.borrar.addEventListener('click',()=>{if(scope()!==account){render();return;}if(global.confirm('¿Borrar este historial local? Exporta antes si quieres conservarlo.')&&H.borrar()){vaciar();e.esperado.value='';selected=null;render();}});
  global.addEventListener('kodama:voz-historial',render);
  global.addEventListener('storage',ev=>{if(ev.key===null||ev.key==='kodama.sesion'||ev.key?.startsWith('kodama.voz.historial.'))render();});
  doc.getElementById('lab-voz-modo')?.addEventListener('change',render);
  global.addEventListener('focus',render);global.addEventListener('pagehide',vaciar);
  const cuenta=doc.getElementById('sesion-correo');
  if(cuenta&&typeof MutationObserver!=='undefined')new MutationObserver(render).observe(cuenta,{childList:true,characterData:true,subtree:true});
  render();
})(window);
