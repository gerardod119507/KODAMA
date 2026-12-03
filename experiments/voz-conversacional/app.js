'use strict';
(function(){
  const $=id=>document.getElementById(id);
  const {api}=window.KodamaDatosDemo.crear();
  function hablar(texto,signal){
    return new Promise((resolve,reject)=>{
      if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){reject(new Error('sin_voz'));return;}
      const voz=speechSynthesis.getVoices().find(v=>v.localService&&/^es(?:[-_]|$)/i.test(v.lang));
      if(!voz){reject(new Error('sin_voz_local'));return;}
      const u=new SpeechSynthesisUtterance(texto.slice(0,3500));u.voice=voz;u.lang=voz.lang;
      const cancelar=()=>{speechSynthesis.cancel();reject(new Error('cancelado'));};
      const terminar=fn=>()=>{signal.removeEventListener('abort',cancelar);fn();};
      if(signal.aborted){cancelar();return;}
      signal.addEventListener('abort',cancelar,{once:true});
      u.onend=terminar(resolve);u.onerror=terminar(()=>reject(new Error('error_voz')));
      speechSynthesis.speak(u);
    });
  }
  const actor=window.KodamaMotorDemo.crearMotor({api,parser:window.KodamaVoz,dictar:()=>window.KodamaVoz.dictar(),detener:()=>{window.KodamaVoz.cancelar();if(window.speechSynthesis)speechSynthesis.cancel();},hablar});
  function pintar(s){
    $('estado').textContent=String(s.value);
    $('respuesta').textContent=s.context.respuesta;
    const ocupado=['procesando','escuchando','hablando'].includes(s.value);
    $('interpretar').disabled=ocupado;$('micro').disabled=ocupado||!window.KodamaVoz.disponible();$('leer').disabled=ocupado;
    $('opciones').replaceChildren();
    for(const [i,a] of s.context.candidatos.entries()){
      const b=document.createElement('button');b.textContent=(i+1)+'. '+a.nombre;b.disabled=ocupado;b.addEventListener('click',()=>actor.send({type:'TEXTO',texto:'opción '+(i+1)}));$('opciones').append(b);
    }
  }
  actor.subscribe(pintar);pintar(actor.getSnapshot());
  $('form').addEventListener('submit',e=>{e.preventDefault();actor.send({type:'TEXTO',texto:$('entrada').value});$('entrada').value='';});
  $('micro').addEventListener('click',()=>actor.send({type:'MICROFONO'}));
  $('leer').addEventListener('click',()=>actor.send({type:'LEER'}));
  $('reset').addEventListener('click',()=>{$('entrada').value='';actor.send({type:'REINICIAR'});});
  window.addEventListener('pagehide',()=>{actor.send({type:'REINICIAR'});actor.stop();});
})();
