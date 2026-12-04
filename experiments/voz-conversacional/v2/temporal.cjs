'use strict';
// Bibliotecas de extracción reales. Las reglas locales solo delimitan relaciones
// entre entidades, no contienen diccionarios propios de números ni de fechas.
const chrono=require('chrono-node');
const ms=require('@microsoft/recognizers-text-date-time');
const num=require('@microsoft/recognizers-text-number');
const {RRule}=require('rrule');
const ZONA='America/La_Paz';
const normal=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const pad=n=>String(n).padStart(2,'0');
const iso=(y,m,d)=>y+'-'+pad(m)+'-'+pad(d);
const dias=['domingo','lunes','martes','miercoles','jueves','viernes','sabado'];
const meses=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const dayRe=/\b(domingo[s]?|lunes|martes|miercoles|jueves|viernes|sabado[s]?)\b/g;
const monthRe=new RegExp('\\b('+meses.join('|')+')\\b','g');
const dUTC=s=>new Date(s+'T00:00:00Z');
const day=d=>d.toISOString().slice(0,10);
const sumar=(s,n)=>{const d=dUTC(s);d.setUTCDate(d.getUTCDate()+n);return day(d);};
const lunes=s=>sumar(s,-((dUTC(s).getUTCDay()+6)%7));
const weekday=s=>dUTC(s).getUTCDay();
const endMonth=(y,m)=>day(new Date(Date.UTC(y,m,0)));
const min=h=>Number(h.slice(0,2))*60+Number(h.slice(3));
const hhmm=n=>pad(Math.floor(n/60))+':'+pad(n%60);
const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')&&!isNaN(Date.parse(s))&&day(dUTC(s))===s;
const validTime=s=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s||'');
const uniq=a=>[...new Set(a)];
function referencia(ahora){
  const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:ZONA,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(ahora).map(x=>[x.type,x.value]));
  return {hoy:iso(+p.year,+p.month,+p.day),hora:p.hour+':'+p.minute,local:new Date(+p.year,+p.month-1,+p.day,+p.hour,+p.minute)};
}
function numeros(t){
  return num.recognizeNumber(t,'es-es').map(r=>({i:r.start,j:r.end+1,texto:r.text,n:Number(r.resolution?.value)})).filter(r=>Number.isFinite(r.n)).sort((a,b)=>a.i-b.i);
}
function primerNumero(t){return numeros(t)[0]?.n??null;}
function reconocimientos(t,ref){
  return ms.recognizeDateTime(t,'es-es',0,ref.local,false);
}
function valores(r){return Array.isArray(r.resolution?.values)?r.resolution.values:[];}
function fechasDe(t,ref){
  // Quitar expresiones horarias de AM/PM para no interpretar "de la mañana" como mañana.
  const limpio=t.replace(/\b(?:de|por|en) la (?:mañana|manana|tarde|noche|madrugada)\b/gi,x=>' '.repeat(x.length));
  const out=[];
  for(const r of chrono.es.casual.parse(limpio,ref.local,{forwardDate:true})){
    if(!r.start.isCertain('day')&&!r.start.isCertain('weekday'))continue;
    const f=iso(r.start.get('year'),r.start.get('month'),r.start.get('day'));
    if(validDate(f))out.push({i:r.index,j:r.index+r.text.length,fecha:f,fuente:'chrono'});
  }
  for(const r of reconocimientos(limpio,ref)){
    const ds=uniq(valores(r).flatMap(v=>{
      if(!['date','datetime'].includes(v.type))return [];
      const f=String(v.value||'').slice(0,10);return validDate(f)?[f]:[];
    })).sort();
    const f=ds.find(x=>x>=ref.hoy)||ds.at(-1);
    if(f&&!out.some(x=>x.i<r.end+1&&x.j>r.start))out.push({i:r.start,j:r.end+1,fecha:f,fuente:'recognizers'});
  }
  return out.sort((a,b)=>a.i-b.i);
}
function normalizar(t){
  return normal(t).replace(/\b(?:va a |va |debe |deberia )?(?:durar|dura|duran|durara|duraran|duraria)\b/g,'durante')
    .replace(/\b(?:va a |va |debe )?(?:terminar|termina|terminara|finaliza|finalizara|acaba|acabara)\s+(?:a\s+)?/g,'hasta ')
    .replace(/\b(?:durante)\s+(?=desde\b|hasta\b)/g,'')
    .replace(/\b(?:a|hasta|de|desde)\s+las\s+/g,m=>m)
    .replace(/\b(\d{1,2})\s*([ap])\.?\s*m\.?\b/g,'$1 $2m')
    .replace(/\s+/g,' ').trim();
}
// Reunir las horas señaladas por el hablante. La semántica numérica la
// obtiene Recognizers-Text; Chrono aporta hora/minutos en frases completas.
function relojes(t,ref){
  const candidatos=[];
  const cues=[...t.matchAll(/\b(?:a|de|desde|hasta)\s+(?:(?:las?|el)\s+)?/g)];
  for(const cue of cues){
    const i=cue.index+cue[0].length,rest=t.slice(i);
    const ns=numeros(rest.slice(0,45));
    const n=ns.find(x=>x.i===0);
    const literal=/^(\d{1,2}):(\d{2})(?!\d)/.exec(rest);
    if(!n&&!literal)continue;
    const h=literal?Number(literal[1]):n.n;
    if(!Number.isInteger(h)||h<0||h>23)continue;
    const finN=literal?literal[0].length:n.j;
    const suffix=/^\s*(?:y\s+(media|cuarto|cuarenta y cinco|treinta|quince)\b)?\s*(?:(?:de|por|en) la (manana|tarde|noche|madrugada)|del (mediodia)|([ap]m)\b)?/.exec(rest.slice(finN));
    const m0=literal?Number(literal[2]):suffix?.[1]==='media'?30:suffix?.[1]==='cuarto'?15:suffix?.[1]?primerNumero(suffix[1]):0;
    const periodo=suffix?.[2]||suffix?.[3]||suffix?.[4]||'';
    const j=i+finN+(suffix?.[0].length||0);
    if(!literal&&!periodo&&/^\s*(?:de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)|dias?\b|semanas?\b|meses?\b|horas?\b|minutos?\b|clases?\b)/.test(rest.slice(finN)))continue;
    const tipo=cue[0].startsWith('hasta')?'fin':cue[0].startsWith('desde')||cue[0].startsWith('de ')?'desde':'hora';
    if(m0===null||m0<0||m0>59)continue;
    candidatos.push({i:cue.index,j,h,m:m0,periodo,tipo,explicita:Boolean(literal&&h>12||h===0||h>12),literal:Boolean(literal)});
  }
  // Una hora ISO sin preposición también puede aparecer como aclaración.
  for(const m of t.matchAll(/\b(\d{1,2}):(\d{2})\b/g)){
    if(candidatos.some(c=>c.i<=m.index&&c.j>=m.index+m[0].length))continue;
    const h=+m[1],mi=+m[2];if(h>23||mi>59)continue;
    candidatos.push({i:m.index,j:m.index+m[0].length,h,m:mi,periodo:'',tipo:'hora',explicita:true,literal:true});
  }
  candidatos.sort((a,b)=>a.i-b.i);
  // El extractor temporal aporta horas no expresadas con preposición,
  // por ejemplo "mañana 15:30", sin duplicar las ya delimitadas.
  for(const r of chrono.es.casual.parse(t,ref.local,{forwardDate:true})){
    if(!r.start.isCertain('hour')||candidatos.some(c=>c.i<r.index+r.text.length&&c.j>r.index))continue;
    const h=r.start.get('hour'),m=r.start.get('minute')||0;
    if(h===null||h<0||h>23||m>59)continue;
    candidatos.push({i:r.index,j:r.index+r.text.length,h,m,periodo:'',tipo:'hora',explicita:r.start.isCertain('meridiem')||h>12||/\d{1,2}:\d{2}/.test(r.text),literal:/\d{1,2}:\d{2}/.test(r.text)});
    if(r.end?.isCertain('hour'))candidatos.push({i:r.index+r.text.length-1,j:r.index+r.text.length,h:r.end.get('hour'),m:r.end.get('minute')||0,periodo:'',tipo:'fin',explicita:r.end.isCertain('meridiem')||r.end.get('hour')>12||/\d{1,2}:\d{2}/.test(r.text)});
  }
  return candidatos.sort((a,b)=>a.i-b.i);
}
function hora(r,hint=''){
  if(!r)return null;
  const p=r.periodo||hint;
  let h=r.h;
  if(p){
    if(['pm','tarde','noche'].includes(p)&&h<12)h+=12;
    if(['am','manana','madrugada'].includes(p)&&h===12)h=0;
    if(p==='mediodia'&&h!==12)return null;
  }else if(!r.explicita&&!r.literal&&h>=1&&h<=12)return null;
  return h>=0&&h<24?hhmm(h*60+r.m):null;
}
function tramos(t,ref){
  const clocks=relojes(t,ref),out=[];
  const days=[...t.matchAll(dayRe)].map(m=>m.index);
  for(let i=0;i<clocks.length;i++){
    const a=clocks[i],b=clocks[i+1],gap=b?t.slice(a.j,b.i):'';
    const otroDia=b&&days.some(k=>k>=a.j&&k<b.i);
    const range=b&&!otroDia&&(b.tipo==='fin'||a.tipo==='desde'&&/^\s*(?:[-–—]|a|hasta)?\s*$/.test(gap)||/^\s*[-–—]\s*$/.test(gap));
    if(range){
      const start=hora(a,b.periodo),end=hora(b,a.periodo);
      out.push({i:a.i,j:b.j,inicio:start,fin:start&&end&&end>start?end:null,problema:start&&end&&end<=start?'Aclara si el horario cruza el mediodía o la medianoche.':null});
      i++;
    }else{
      const start=hora(a);
      if(a.tipo==='fin'&&out.length){const prev=out.at(-1);const end=hora(a);if(prev.inicio&&end&&end>prev.inicio&&!prev.fin)prev.fin=end;else prev.problema='Aclara la hora de finalización.';}
      else if(out.length&&out.at(-1).fin===start&&/^\s*$/.test(t.slice(out.at(-1).j,a.i)))continue;
      else out.push({i:a.i,j:a.j,inicio:a.tipo==='fin'?null:start,fin:a.tipo==='fin'?start:null,problema:null});
    }
  }
  return out;
}
function duraciones(t,ref){
  const result=[];
  // Preferir la resolución TIMEX/segundos, no convertir palabras de números a mano.
  for(const r of reconocimientos(t,ref))for(const v of valores(r)){
    if(v.type!=='duration')continue;
    const m=Number(v.value)/60;
    if(Number.isInteger(m)&&m>0&&m<1440)result.push({i:r.start,j:r.end+1,min:m});
  }
  // Algunos modelos reconocen la cantidad, pero no la unidad junto al verbo
  // conjugado. Recuperarla de las entidades numéricas ya extraídas.
  for(const n of numeros(t)){
    const unit=/^\s*(horas?|minutos?)\b(?:\s+y\s+media\b)?/.exec(t.slice(n.j));
    if(!unit)continue;
    const m=(unit[1].startsWith('hora')?n.n*60:n.n)+(/y\s+media/.test(unit[0])?30:0);
    if(Number.isInteger(m)&&m>0&&m<1440&&!result.some(x=>x.i<n.j&&x.j>n.i))result.push({i:n.i,j:n.j+unit[0].length,min:m});
  }
  return result.sort((a,b)=>a.i-b.i);
}
function cantidades(t){
  const ns=numeros(t),out=[];
  for(const n of ns){
    if(Number.isInteger(n.n)&&n.n>0&&/^\s*(?:clases?|sesiones?)\b/.test(t.slice(n.j))&&(!/\b(?:clase|sesion)\s*$/.test(t.slice(0,n.i))))out.push(n.n);
  }
  return uniq(out);
}
function alcance(t,ref){
  const ns=numeros(t);let semanas=null,desde=ref.hoy,hasta=null;
  const semanaSiguiente=/\b(?:la |de la |en la )?(?:siguiente|proxima) semana\b/.test(t)||/\b(?:semana siguiente|semana proxima)\b/.test(t);
  const repetidoSiguiente=[...t.matchAll(/\b(?:siguiente|proximo|proxima)\s+(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/g)].length>1;
  if(semanaSiguiente||repetidoSiguiente)desde=sumar(lunes(ref.hoy),7);
  for(const n of ns)if(Number.isInteger(n.n)&&n.n>0&&/^\s*semanas?\b/.test(t.slice(n.j))){semanas=n.n;break;}
  const ms=[...t.matchAll(monthRe)];
  const esFecha=m=>/\d{1,2}\s+de\s*$/.test(t.slice(Math.max(0,m.index-16),m.index));
  const mesesScope=ms.filter(m=>!esFecha(m));
  for(const m of mesesScope){
    const before=t.slice(Math.max(0,m.index-45),m.index);
    const base=meses.indexOf(m[1])+1;
    let y=Number(ref.hoy.slice(0,4)),actual=Number(ref.hoy.slice(5,7));
    if(base<actual)y++;
    if(/\bhasta\b/.test(before)){
      const f=iso(y,base,1);if(f<=ref.hoy)y++;
      hasta=sumar(iso(y,base,1),-1);
    }else if(/\b(?:mes de|para|en|durante|todo)\s*$/.test(before)){
      desde=[desde,iso(y,base,1)].sort().at(-1);hasta=endMonth(y,base);
    }
  }
  return {desde,hasta,semanas,semanaSiguiente:semanaSiguiente||repetidoSiguiente,recurrencia:Boolean(hasta||semanas||/\b(?:cada|todos los|los dias|los)\s+(?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?)\b/.test(t))};
}
const byday=[RRule.SU,RRule.MO,RRule.TU,RRule.WE,RRule.TH,RRule.FR,RRule.SA];
function fechasSemana(dia,scope,ref){
  const base=scope.desde||ref.hoy;
  if(scope.semanas!==null&&(!Number.isInteger(scope.semanas)||scope.semanas>52))return [];
  const rule={freq:RRule.WEEKLY,dtstart:dUTC(base),byweekday:[byday[dia]],wkst:RRule.MO};
  if(scope.hasta)rule.until=dUTC(scope.hasta);
  else rule.count=scope.semanas||1;
  if(scope.hasta&&scope.hasta<base)return [];
  if(scope.hasta&&dUTC(scope.hasta)-dUTC(base)>366*86400000)return [];
  return new RRule(rule).all((_,i)=>i<101).map(day);
}
module.exports={ZONA,normal,normalizar,referencia,numeros,primerNumero,reconocimientos,fechasDe,tramos,duraciones,cantidades,alcance,fechasSemana,dias,dayRe,monthRe,min,hhmm,validDate,validTime,weekday,uniq,sumar,lunes};
