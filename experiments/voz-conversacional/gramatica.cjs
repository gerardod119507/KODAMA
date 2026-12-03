'use strict';
// Plantillas propias de control, inspiradas en el enfoque de HassIL.
// No importa HassIL, NLP.js ni servicios externos.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.KodamaGramatica=factory();
})(globalThis,function(){
  const LIMITE_TEXTO=12000;
  const plegar=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[¿?¡!]/g,' ').replace(/\s+/g,' ').trim();
  const normal=s=>plegar(s).replace(/[.,;]+/g,' ').replace(/\s+/g,' ').trim();
  const plantillas=Object.freeze({
    saludo:Object.freeze(['hola','buen dia','buenos dias','buenas tardes','buenas noches','hola kodama']),
    ayuda:Object.freeze(['ayuda','que puedes hacer','que sabes hacer','como funciona','dime que puedes hacer']),
    cancelar:Object.freeze(['cancela','cancelar','cancela todo','cancelar todo','nueva prueba','empezar de nuevo','olvida todo','reinicia','reiniciar']),
    confirmar:Object.freeze(['confirma','confirmar','confirma todas','confirmar todas','confirma todo','acepta todas','acepta todo','confirmar vista previa','confirma la lista','confirma las clases']),
    consultar:Object.freeze(['cuantos alumnos hay','cuantos alumnos activos hay','cuantos alumnos tienes','numero de alumnos activos']),
    despedida:Object.freeze(['adios','hasta luego','nos vemos','gracias'])
  });
  // Las variantes se consumen solo al inicio. Se conserva la puntuación de
  // listas y horas en el texto enviado al analizador de entidades.
  const orden=/^(?:por favor\s*,?\s*)?(?:(?:necesito|quiero|quisiera|podrias|puedes|me puedes|te pido)\s+(?:que\s+)?)?(?:(?:agenda|agendar|agendame|agendemos|agendes|agende|programa|programar|programame|programes|programe|programen|programo|programemos|crea|crear|creame|crees|anota|anotar|anotame|anotes|pon|ponme|poner|pongas|reserva|reservar|planifica|planificar|organiza|organizar|registra|registrar)\s+)?(?:(una|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieciseis|diecisiete|dieciocho|diecinueve|veinte|varias|\d{1,3})\s+)?(clases?|sesiones?)\b/;
  const ordinales=Object.freeze({primera:1,primero:1,segunda:2,segundo:2,tercera:3,tercero:3,cuarta:4,cuarto:4,quinta:5,quinto:5,sexta:6,sexto:6,septima:7,septimo:7,octava:8,octavo:8,novena:9,noveno:9,decima:10,decimo:10});
  const accionAjena=/\b(?:pagos?|cobros?|cobra|cobrar|guarda|guardar|ejecuta|ejecutar|sql|credenciales|contrasena|exporta|exportar|descarga|descargar|elimina alumno|borra alumno|crea alumno|registra alumno)\b/;
  const correccion=/^(?:cambia|cambiar|corrige|corregir|mueve|modifica|reprograma|reagenda|quita|elimina|borra|cancela|mejor)\b/;
  const agregar=/^(?:agrega|agregar|anade|suma|tambien|y otra|y otro)\b/;
  const borrar=/^(?:quita|elimina|borra|cancela)\b/;
  const fecha=/^(?:el |este |la )?(?:hoy|manana|pasado manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|proximo|siguiente|\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/-]\d{1,2})\b/;
  const hora=/^(?:a|para|sobre|de|desde)\s+(?:las?\s+)?(?:\d|una\b|uno\b|dos\b|tres\b|cuatro\b|cinco\b|seis\b|siete\b|ocho\b|nueve\b|diez\b|once\b|doce\b|trece\b|catorce\b|quince\b|dieciseis\b|diecisiete\b|dieciocho\b|diecinueve\b|veinte\b|veinti\w+\b|mediodia\b|medianoche\b)/;
  const periodo=/^(?:(?:todas?|todos|son|las horas|los horarios)\s+)*(?:am|pm|(?:de|por|en) la (?:manana|tarde|noche|madrugada)|del mediodia|tarde|noche|madrugada|manana)$/;
  const duracion=/^(?:(?:todas?|todos|cada una|cada uno|cada clase|las clases)\s+(?:de|duran|durante|por|con duracion de)\s+|(?:durante|duracion de|por)\s+)?(?:media hora|(?:\d{1,4}|[a-z]+(?: y [a-z]+)?)\s+(?:horas?(?: y media)?|minutos?))(?:\s+(?:cada una|cada uno|cada clase|para todas))?$/;
  const opcion=/^(?:(?:la )?opcion(?: numero)?\s+)?(?:\d{1,3}|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)$/;
  function preparar(texto,contexto={}){
    if(typeof texto!=='string'||!texto.trim())return {intencion:'entrada_invalida'};
    if(texto.length>LIMITE_TEXTO)return {intencion:'limite'};
    const crudo=plegar(texto),t=normal(texto);
    for(const [intencion,frases] of Object.entries(plantillas))if(frases.includes(t))return {intencion};
    if(accionAjena.test(t))return {intencion:'fuera_de_alcance'};
    if(/^(?:no quiero|no agendes|no programes|no crees|no anotes)\b/.test(t))return {intencion:'cancelar'};
    const m=orden.exec(crudo);
    if(m){
      if(/\bo\b/.test(t))return {intencion:'alternativa'};
      // «Una clase» suele ser una fórmula verbal, no una cantidad vinculante.
      // Los plurales explícitos conservan su cantidad. Usamos el analizador
      // de lotes incluso con una sola fila para que acepte duración después.
      const cantidad=m[1]&&!['una','un','varias'].includes(m[1])?m[1]+' ':'';
      return {intencion:'agenda',texto:'agenda '+cantidad+'clases'+crudo.slice(m[0].length)};
    }
    if(!contexto.hayBorrador)return {intencion:'desconocida'};
    if(/\bo\b/.test(t))return {intencion:'alternativa'};
    if(correccion.test(t)){
      let comando=crudo.replace(/^mejor\s+(?=cambia|corrige|mueve)/,'');
      comando=comando.replace(/^(cambia|cambiar|corrige|corregir|mueve|modifica|reprograma|reagenda|quita|elimina|borra|cancela|mejor)\s+(?:la |el )?(primera|primero|segunda|segundo|tercera|tercero|cuarta|cuarto|quinta|quinto|sexta|sexto|septima|septimo|octava|octavo|novena|noveno|decima|decimo)(?: clase| sesion)?\b/,(_,v,o)=>v+' la clase '+ordinales[o]);
      if(/^mejor\s+/.test(comando)&&contexto.cantidad===1&&!/\b(?:clase|sesion|numero)\s+\d+\b/.test(comando)){
        comando='cambia la clase 1 '+comando.slice(7);
      }
      if(/\b(?:de la agenda|del sistema|de supabase|realmente|definitivamente)\b/.test(t))return {intencion:'fuera_de_alcance'};
      return {intencion:borrar.test(comando)?'retirar':'corregir',texto:comando};
    }
    if(agregar.test(t))return {intencion:'agregar',texto:crudo};
    if(periodo.test(t))return {intencion:'aclarar',texto:t};
    if(duracion.test(t))return {intencion:'aclarar',texto:t.replace(/\bcada uno\b/g,'cada una')};
    if(/^(?:(?:durante|por)\s+)?(?:\d{1,2}|[a-z]+)\s+semanas?$/.test(t))return {intencion:'aclarar',texto:t};
    if(/^(?:los |las )?(?:alumnos?|alumnas?|estudiantes?|fechas?|dias?|horarios?|horas?)\b/.test(t)&&contexto.listaPendiente)return {intencion:'aclarar',texto:crudo};
    if(contexto.cantidad===1&&(hora.test(t)||fecha.test(t))){
      // Una fecha aislada también puede ser AM/PM; el período se decidió arriba.
      return {intencion:'corregir',texto:'cambia la clase 1 '+crudo};
    }
    if(contexto.identidadPendiente){
      if(/^(?:si|si correcto|correcto|exacto|no|ninguno|ninguna|otro|otra)$/.test(t)||opcion.test(t))return {intencion:'aclarar',texto:t};
      const ord=t.replace(/^(?:la |el )/,'').replace(/ opcion$/,'');
      if(ordinales[ord])return {intencion:'aclarar',texto:'opcion '+ordinales[ord]};
      if(/^(?:el alumno|la alumna|el estudiante|alumno|alumna|estudiante|se llama|nombre|apellido)\s+\S/.test(t))return {intencion:'nombre',texto:t.replace(/^(?:el alumno|la alumna|el estudiante|alumno|alumna|estudiante|se llama|nombre|apellido)\s+/,'')};
      if(/^[a-z]+(?:[ -][a-z]+){0,11}$/.test(t))return {intencion:'nombre',texto:t};
    }
    return {intencion:'desconocida'};
  }
  // Compatibilidad de consulta con el prototipo original; el agente 2 debe
  // utilizar preparar/interpretar y no delegar cualquier frase al borrador.
  function identificar(texto,borrador){return preparar(texto,{hayBorrador:Boolean(borrador)}).intencion;}
  return Object.freeze({LIMITE_TEXTO,normal,plantillas,preparar,identificar});
});
