'use strict';
const fs=require('node:fs'),vm=require('node:vm'),z=require('node:zlib'),perf=require('node:perf_hooks').performance;
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const window={};vm.runInNewContext(fs.readFileSync(path.join(root,'js/voz.js'),'utf8'),{window});
const L=require('./lenguaje.cjs'),D=require('./decisiones.cjs');
(async()=>{
 const catalogo=await D.crearAdaptadorSintetico().listarAlumnos();
 const samples=[];
 for(let i=0;i<100;i++){
   const t=perf.now();
   const l=L.crearLenguaje({parser:window.KodamaVoz,catalogo});
   const r=l.interpretar({texto:'agenda una clase con Mateo Campos mañana de 15:00 a 16:00',origen:'texto',ahora:new Date('2026-12-03T09:00:00-04:00'),zonaHoraria:L.ZONA});
   if(!r.listoParaValidar)throw Error('benchmark no válido');
   samples.push(perf.now()-t);
 }
 samples.sort((a,b)=>a-b);
 const files=['gramatica.cjs','lenguaje.cjs','decisiones.cjs','motor.cjs','node_modules/xstate/dist/xstate.umd.min.js'].map(f=>path.join(__dirname,f)).concat(path.join(root,'js/voz-lab.js'));
 const gzip=files.reduce((n,f)=>n+z.gzipSync(fs.readFileSync(f)).length,0);
 console.log(JSON.stringify({samples:100,interpretacionP95Ms:Number(samples[94].toFixed(2)),gzipBytes:gzip,limiteObjetivoBytes:102400}));
 if(gzip>102400)throw Error('Incremento gzip por encima del objetivo');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
