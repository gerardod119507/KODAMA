'use strict';
// Todo es sintético; ningún acceso a Supabase, localStorage o red.
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.KodamaDatosDemo=factory();})(globalThis,function(){
  const alumnos=Object.freeze([
    {id:'demo-1',nombre:'Mateo Quispe Vargas'},
    {id:'demo-2',nombre:'Mateo Quispe Rojas'},
    {id:'demo-3',nombre:'Lucía Fernández Rojas'},
    {id:'demo-4',nombre:'Sofía Villca Méndez'}
  ].map(Object.freeze));
  function crear({bloques=[]}={}){
    const copia=JSON.parse(JSON.stringify(bloques));
    const llamadas=[];
    const api=Object.freeze({
      async listarAlumnos(){llamadas.push('listarAlumnos');return alumnos.map(a=>({...a}));},
      async listarBloquesDia(fecha){llamadas.push('listarBloquesDia');return copia.filter(b=>b.fecha===fecha).map(b=>({...b}));}
    });
    return {api,llamadas};
  }
  return {crear};
});
