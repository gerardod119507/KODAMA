'use strict';
// Plantillas propias, inspiradas en la separación de intenciones de HassIL.
// No ejecuta ni contiene código de HassIL. Las expresiones son originales.
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.KodamaGramatica=factory();})(globalThis,function(){
  const normal=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[¿?¡!.,;]+/g,' ').replace(/\s+/g,' ').trim();
  const plantillas=Object.freeze({
    saludo:['hola','buen dia','buenos dias','buenas tardes','buenas noches','hola kodama'],
    ayuda:['ayuda','que puedes hacer','que sabes hacer','como funciona','dime que puedes hacer'],
    cancelar:['cancela todo','cancelar todo','nueva prueba','empezar de nuevo','olvida todo'],
    confirmar:['confirma todas','confirmar todas','confirma todo','acepta todas','confirmar vista previa'],
    consultar:['cuantos alumnos hay','cuantos alumnos activos hay','cuantos alumnos tienes','numero de alumnos activos'],
    despedida:['adios','hasta luego','nos vemos','gracias']
  });
  function identificar(texto,borrador){
    const t=normal(texto);
    for(const [intencion,frases] of Object.entries(plantillas))if(frases.includes(t))return intencion;
    if(/\b(?:pago|pagos|cobra|cobro|borra alumno|elimina alumno|guarda|guardar|ejecuta)\b/.test(t))return 'fuera_de_alcance';
    if(borrador||/\bclases?\b/.test(t))return 'agenda';
    return 'desconocida';
  }
  return {normal,plantillas,identificar};
});
