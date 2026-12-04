'use strict';
const {containerBootstrap}=require('@nlpjs/core');
const {Nlp}=require('@nlpjs/nlp');
const {LangEs}=require('@nlpjs/lang-es');
const corpus=require('./corpus.json');
let modelo;
async function preparar(){
  if(!modelo)modelo=(async()=>{
    const c=await containerBootstrap();
    c.use(Nlp);c.use(LangEs);
    const n=c.get('nlp');n.settings.autoSave=false;n.settings.autoLoad=false;
    n.addLanguage('es');
    for(const [intent,frases] of Object.entries(corpus))for(const frase of frases)n.addDocument('es',frase,intent);
    await n.train();
    return n;
  })().catch(err=>{modelo=null;throw err;});
  return modelo;
}
async function clasificar(texto){
  const n=await preparar();
  const r=await n.process('es',texto,{}, {nlu:{log:false}});
  return {intencion:typeof r.intent==='string'?r.intent:'None',confianza:Number(r.score)||0};
}
module.exports={preparar,clasificar};
