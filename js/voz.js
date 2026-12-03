/**
 * Prueba de dictado para Android y navegador; intérprete de clases solo web, sin guardar datos.
 * Los servicios de reconocimiento del sistema o navegador pueden requerir internet.
 */
(function (global) {
  'use strict';

  function obtenerPlugin() {
    const cap = global.Capacitor;
    if (!cap || typeof cap.getPlatform !== 'function' || cap.getPlatform() !== 'android') return null;
    if (typeof cap.isPluginAvailable === 'function' && !cap.isPluginAvailable('SpeechRecognition')) return null;
    return (cap.Plugins && cap.Plugins.SpeechRecognition) || null;
  }

  function plataformaNativa() {
    const cap = global.Capacitor;
    return Boolean(cap && typeof cap.getPlatform === 'function' && cap.getPlatform() !== 'web');
  }

  function constructorWeb() {
    // No usar el reconocimiento web dentro de una APK antigua o sin permisos nativos.
    if (plataformaNativa() || global.isSecureContext === false) return null;
    const Constructor = global.SpeechRecognition || global.webkitSpeechRecognition;
    return typeof Constructor === 'function' ? Constructor : null;
  }

  let ocupado = false;
  let cancelarWeb = null;
  let finalizarWeb = null;

  function dictarWeb(Constructor) {
    return new Promise(function (resolve, reject) {
      const reconocimiento = new Constructor();
      let terminado = false;
      const resultados = [];
      function terminar(error) {
        if (terminado) return;
        terminado = true;
        cancelarWeb = null;
        finalizarWeb = null;
        reconocimiento.onresult = reconocimiento.onerror = reconocimiento.onnomatch = reconocimiento.onend = null;
        const texto = resultados.filter(Boolean).join(' ').trim();
        if (error || !texto) {
          const fallo=new Error(error || 'sin_texto');
          if(texto)fallo.textoParcial=texto;
          reject(fallo);
        }
        else resolve(texto);
      }
      reconocimiento.lang = 'es-BO';
      reconocimiento.continuous = true;
      reconocimiento.interimResults = false;
      reconocimiento.maxAlternatives = 1;
      reconocimiento.onresult = function (evento) {
        for (let i = evento.resultIndex; i < evento.results.length; i++) {
          const r = evento.results[i];
          if (r.isFinal && r[0] && typeof r[0].transcript === 'string') {
            resultados[i] = r[0].transcript.trim();
          }
        }
      };
      reconocimiento.onerror = function (evento) { terminar(evento.error === 'no-speech' && resultados.some(Boolean) ? null : evento.error || 'error_web'); };
      reconocimiento.onnomatch = function () { terminar(resultados.some(Boolean) ? null : 'sin_texto'); };
      reconocimiento.onend = function () { terminar(); };
      cancelarWeb = function () {
        terminar('aborted');
        try { reconocimiento.abort(); } catch (_) { /* ya terminó */ }
      };
      finalizarWeb = function () {
        if (terminado || typeof reconocimiento.stop !== 'function') return false;
        try { reconocimiento.stop(); return true; } catch (_) { return false; }
      };
      try { reconocimiento.start(); } catch (error) { terminar(error.name || 'error_web'); }
    });
  }

  async function dictarInterno() {
    if (ocupado) throw new Error('ocupado');
    const plugin = obtenerPlugin();
    const Constructor = constructorWeb();
    if (!plugin && !Constructor) throw new Error(plataformaNativa() ? 'sin_plugin' : 'sin_web');
    ocupado = true;
    try {
      if (!plugin) return await dictarWeb(Constructor);
      const disponible = await plugin.available();
      if (!disponible || disponible.available !== true) throw new Error('sin_servicio');
      let permiso = await plugin.checkPermissions();
      if (!permiso || permiso.speechRecognition !== 'granted') {
        permiso = await plugin.requestPermissions();
      }
      if (!permiso || permiso.speechRecognition !== 'granted') throw new Error('sin_permiso');
      // La ventana nativa devuelve el resultado final y permite cancelar.
      // Evita la escucha continua y no usa resultados parciales.
      const resultado = await plugin.start({
        language: 'es-BO',
        maxResults: 1,
        prompt: 'Di una frase de prueba',
        partialResults: false,
        popup: true
      });
      const texto = resultado && Array.isArray(resultado.matches)
        ? resultado.matches.find(function (t) { return typeof t === 'string' && t.trim(); }) : '';
      if (!texto) throw new Error('sin_texto');
      return texto.trim();
    } finally {
      ocupado = false;
    }
  }

  async function dictar(contexto={}) {
    const H=global.KodamaVozHistorial;
    const token=H?.iniciar('dictado',{motor:contexto.motor||'actual',modo:contexto.modo||(plataformaNativa()?'android':'web'),origen:'voz',continuacion:contexto.continuacion===true});
    try{
      const texto=await dictarInterno();
      H?.terminar(token,{estado:'completo',reconocido:texto});
      return texto;
    }catch(error){
      const codigo=String(error?.message||'error');
      const detalle=/^(?:[a-zA-Z0-9_-]{1,80})$/.test(codigo)?codigo:'error_dictado';
      H?.terminar(token,{estado:detalle==='aborted'||detalle==='0'?'cancelado':'error',reconocido:error?.textoParcial,detalle});
      throw error;
    }
  }

  function mensaje(error) {
    switch (error && error.message) {
      case 'sin_plugin': return 'Necesitas una APK de Android con reconocimiento de voz.';
      case 'sin_servicio': return 'El servicio de reconocimiento de voz no está disponible en este teléfono.';
      case 'sin_web': return 'El dictado no está disponible aquí. Abre KODAMA por HTTPS en Chrome u otro navegador compatible.';
      case 'not-allowed':
      case 'NotAllowedError':
      case 'service-not-allowed': return 'Permite el acceso al micrófono desde el navegador y vuelve a intentar.';
      case 'audio-capture': return 'No se pudo acceder al micrófono. Comprueba que esté conectado y disponible.';
      case 'network': return 'El servicio de dictado no tiene conexión. Intenta otra vez.';
      case 'language-not-supported': return 'El servicio no admite el español de Bolivia en este dispositivo.';
      case 'no-speech':
      case 'no-match':
      case 'language-unavailable': return 'No se pudo reconocer la frase en español. Intenta otra vez.';
      case 'sin_permiso': return 'Permite el acceso al micrófono en los ajustes de Android y vuelve a intentar.';
      case 'sin_texto': return 'No se reconoció ninguna frase. Intenta otra vez.';
      case 'aborted':
      case '0': return 'Dictado cancelado.';
      case 'ocupado': return 'Ya hay un dictado en curso.';
      default: return 'No se pudo reconocer la voz. Comprueba el servicio de dictado o la conexión e intenta otra vez.';
    }
  }

  function crearInterprete(alumnos=[]) {
  const normal=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\b([ap])\s*\.?\s*m\.?(?=\s|$|[,.!?])/g,"$1m").replace(/(\d)(am|pm)\b/g,"$1 $2").replace(/[¿?¡!,;]/g," ").replace(/\.(?=\s|$)/g," ").replace(/\s+/g," ").trim();
  const nums=Object.create(null);
  ["cero","uno","dos","tres","cuatro","cinco","seis","siete","ocho","nueve","diez","once","doce","trece","catorce","quince","dieciseis","diecisiete","dieciocho","diecinueve","veinte","veintiuno","veintidos","veintitres","veinticuatro","veinticinco","veintiseis","veintisiete","veintiocho","veintinueve"].forEach((s,i)=>{nums[s]=i;});
  nums.una=1;nums.primero=1;nums.veintiuna=21;nums.media=30;nums.cuarto=15;
  ["treinta","cuarenta","cincuenta"].forEach((d,i)=>{
    nums[d]=30+i*10;
    for(let u=1;u<=9;u++)nums[d+" y "+Object.keys(nums).find(k=>nums[k]===u)]=30+i*10+u;
  });
  const num=String.raw`(?:\d{1,3}|${Object.keys(nums).sort((a,b)=>b.length-a.length).join("|")})`;
  const numero=s=>/^\d+$/.test(s)?Number(s):nums[s];
  const dos=n=>String(n).padStart(2,"0");
  const dias=["domingo","lunes","martes","miercoles","jueves","viernes","sabado"];
  const meses=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
  const periodo=String.raw`(?:am|pm|(?:de|por|en) la (?:manana|tarde|noche|madrugada)|del mediodia)`;
  const formato=new Intl.DateTimeFormat("en-GB",{timeZone:"America/La_Paz",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
  function ahora(hoy){const p=Object.fromEntries(formato.formatToParts(hoy).map(x=>[x.type,x.value]));return {dia:new Date(Date.UTC(+p.year,+p.month-1,+p.day)),hora:p.hour+":"+p.minute};}
  const iso=d=>d.toISOString().slice(0,10);
  function sumar(d,n){const r=new Date(d);r.setUTCDate(r.getUTCDate()+n);return r;}
  const hueco=s=>" ".repeat(s.length);
  function fecha(t,base){
    let vista=t.replace(/\b(?:de|por|en) la (?:manana|tarde|noche|madrugada)\b/g,hueco);
    let resto=t,fechas=[],semanas=[],problemas=[];
    function tomar(re,fn){for(const m of [...vista.matchAll(re)]){fn(m);const i=m.index,h=hueco(m[0]);vista=vista.slice(0,i)+h+vista.slice(i+m[0].length);resto=resto.slice(0,i)+h+resto.slice(i+m[0].length);}}
    function exacta(d,m,y){
      const anio=y??base.getUTCFullYear();
      if(!Number.isInteger(d)||!Number.isInteger(m)||!Number.isInteger(anio)||anio<1900||anio>2199){problemas.push("Esa fecha no es válida.");return;}
      const f=new Date(Date.UTC(anio,m-1,d));
      if(f.getUTCDate()!==d||f.getUTCMonth()!==m-1||f.getUTCFullYear()!==anio){problemas.push("Esa fecha no es válida.");return;}
      if(f<base){problemas.push(y?"Esa fecha ya pasó. Indica una fecha futura.":"Esa fecha ya pasó este año. Indica el año que quieres.");return;}fechas.push(f);
    }
    tomar(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g,m=>exacta(+m[3],+m[2],+m[1]));
    tomar(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/g,m=>exacta(+m[1],+m[2],m[3]?(m[3].length===2?2000+ +m[3]:+m[3]):null));
    tomar(new RegExp(String.raw`\b(${num})\s+de\s+(${meses.join("|")})(?:\s+(?:de|del)\s+(\d{4}|dos mil(?:\s+${num})?))?\b`,"g"),m=>{
      const y=m[3];let anio=null;if(y)anio=/^\d+$/.test(y)?+y:2000+(y==="dos mil"?0:numero(y.slice(8)));exacta(numero(m[1]),meses.indexOf(m[2])+1,anio);
    });
    tomar(/\b(pasado manana|manana|hoy|anteayer|ayer)\b/g,m=>{const n={"pasado manana":2,manana:1,hoy:0,anteayer:-2,ayer:-1}[m[1]];if(n<0)problemas.push("Esa fecha ya pasó. Indica una fecha futura.");else fechas.push(sumar(base,n));});
    tomar(new RegExp(String.raw`\b(?:dentro de|en) (${num}) dias?\b`,"g"),m=>{const n=numero(m[1]);if(!Number.isInteger(n)||n<0)problemas.push("Indica cuántos días.");else fechas.push(sumar(base,n));});
    tomar(new RegExp(String.raw`\b(?:(?:el|este|proximo|el proximo)\s+)?(${dias.join("|")})\b`,"g"),m=>semanas.push({dia:dias.indexOf(m[1]),proximo:/proximo/.test(m[0])}));
    tomar(new RegExp(String.raw`\b(?:el dia|dia)\s+(${num})\b`,"g"),()=>problemas.push("¿De qué mes es ese día?"));
    if(problemas.length)return {valor:null,problema:problemas[0],resto};
    if(new Set(fechas.map(iso)).size>1||new Set(semanas.map(s=>s.dia)).size>1)return {valor:null,problema:"Indica una sola fecha.",resto};
    if(fechas.length&&semanas.some(s=>fechas[0].getUTCDay()!==s.dia))return {valor:null,problema:"El día de la semana no coincide con la fecha. ¿Cuál es correcto?",resto};
    if(fechas.length)return {valor:iso(fechas[0]),resto};
    if(semanas.length){let n=(semanas[0].dia-base.getUTCDay()+7)%7;if(n===0&&semanas[0].proximo)n=7;return {valor:iso(sumar(base,n)),resto};}return {valor:null,resto};
  }
  function hora(t,suelta,anterior,soloPeriodo){
    let resto=t,lecturas=[];
    const minutos=String.raw`(?:(?:\s*:\s*|\s+y\s+|\s+)(${num}))?`;
    const forma=String.raw`(${num})${minutos}(?:\s+menos\s+(${num}))?(?:\s*(${periodo}))?`;
    function convertir(h,m,menos,p){
      const hh=numero(h),mm=m==null?0:numero(m),descuento=menos==null?0:numero(menos);
      if(!Number.isInteger(hh)||hh<0||hh>23||!Number.isInteger(mm)||mm<0||mm>59||!Number.isInteger(descuento)||descuento<0||descuento>59||m!=null&&menos!=null)return {problema:"Esa hora no es válida."};
      let x=hh;
      if(p){const pm=/pm|tarde|noche|mediodia/.test(p),medianoche=hh===12&&/noche/.test(p);if(hh>12||hh===0){if((hh>=12)!==pm)return {problema:"La hora y AM/PM se contradicen."};}else x=medianoche?0:hh%12+(pm?12:0);}
      else if(hh>=1&&hh<=12&&!/^0\d$/.test(h))return {pendiente:{h:hh,min:mm,menos:descuento},problema:"¿A las "+hh+":"+dos(mm)+(descuento?" menos "+descuento+" minutos":"")+" de la mañana o de la tarde/noche?"};
      const total=(x*60+mm-descuento+1440)%1440;return {valor:dos(Math.floor(total/60))+":"+dos(total%60)};
    }
    if(soloPeriodo&&anterior){const r=convertir(String(anterior.h),anterior.menos?null:String(anterior.min||0),anterior.menos?String(anterior.menos):null,t.trim());return {...r,resto:""};}
    function tomar(re,fn){for(const m of [...resto.matchAll(re)]){lecturas.push(fn(m));const i=m.index;resto=resto.slice(0,i)+hueco(m[0])+resto.slice(i+m[0].length);}}
    tomar(new RegExp(String.raw`\b(?:a las?|a eso de las?|sobre las?)\s+${forma}\b`,"g"),m=>convertir(m[1],m[2],m[3],m[4]));
    tomar(new RegExp(String.raw`\b(\d{1,3})\s*:\s*(\d{1,3})(?:\s*(${periodo}))?\b`,"g"),m=>convertir(m[1],m[2],null,m[3]));
    tomar(new RegExp(String.raw`\b(${num})(?:\s+y\s+(${num}))?\s+(${periodo})\b`,"g"),m=>convertir(m[1],m[2],null,m[3]));
    tomar(/\b(?:al |a la )?(mediodia|medianoche)\b/g,m=>({valor:m[1]==="mediodia"?"12:00":"00:00"}));
    if(!lecturas.length&&suelta){const m=new RegExp(String.raw`^\s*${forma}(?:\s+horas?)?\s*$`).exec(resto);if(m){lecturas.push(convertir(m[1],m[2],m[3],m[4]));resto="";}}
    if(lecturas.length>1)return {valor:null,problema:"Indica una sola hora de inicio.",resto};
    return {...(lecturas[0]||{valor:null}),resto};
  }
  const relleno=new Set("agenda agendar agendame programa programar programame programes programe programo programemos programando programen podrias puedes pueda podria puede gustaria crea crear creame anota anotar anotame registra registrar registrame quiero quisiera necesito pon poner ponme reserva reservar tengo tendre tendria voy dar darle dictar dictarle hacer hacerle organizar organizarme planifica planificar planea una un el la las los al a de del con para alumno alumna estudiante estudiantes clase clases sesion le me mi que por favor hoy manana ayer anteayer pasado dia dias hora horas am pm tarde noche madrugada mediodia medianoche en este proximo es se llama nombre apellido apellidos seria sera correctos correcto bien listo ok si no gracias y pues bueno exactamente entonces realmente prueba agendemos sobre eso o minutos".split(" "));
  for(const x of dias.concat(meses))relleno.add(x);
  function tokens(t){return normal(t).replace(/[^a-z0-9\s]/g," ").split(/\s+/).filter(x=>x&&!relleno.has(x)&&!/^\d+$/.test(x)&&nums[x]===undefined);}
  const nombres=alumnos.map(a=>({...a,palabras:tokens(a.nombre)}));
  function fon(s){return s.replace(/qu(?=[ei])/g,"k").replace(/gu(?=[ei])/g,"g").replace(/c(?=[ei])/g,"s").replace(/c/g,"k").replace(/z/g,"s").replace(/v/g,"b").replace(/ll/g,"y").replace(/g(?=[ei])/g,"j").replace(/h/g,"").replace(/y$/,"i").replace(/nn/g,"n");}
  function distancia(a,b){
  let anterior=Array.from({length:b.length+1},(_,i)=>i),anteanterior=null;
  for(let i=1;i<=a.length;i++){const fila=[i];for(let j=1;j<=b.length;j++){fila[j]=Math.min(fila[j-1]+1,anterior[j]+1,anterior[j-1]+Number(a[i-1]!==b[j-1]));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])fila[j]=Math.min(fila[j],anteanterior[j-2]+1);}anteanterior=anterior;anterior=fila;}
  return anterior[b.length];
}
  function calidad(a,b){
  if(a===b)return 4;
  if(Math.min(a.length,b.length)<3||Math.max(a.length,b.length)>80)return 0;
  const x=fon(a),y=fon(b);if(x===y&&x.length>=2)return 3;
  const max=Math.max(x.length,y.length),limite=max>=7?2:1;
  if(Math.min(a.length,b.length)<4||Math.abs(x.length-y.length)>limite)return 0;
  const d=distancia(x,y);return d<=limite&&d/max<=0.3?2:0;
}
  function puntuar(q,n){
  // Exactitud primero, luego asignación de peso máximo O(k^3), no factorial.
  if(!q.length||!n.length||q.length>16||n.length>16)return null;
  const resto=n.slice();let exactos=0;
  for(const s of q){const i=resto.indexOf(s);if(i>=0){resto.splice(i,1);exactos++;}}
  if(exactos===q.length)return {p:4*q.length,exacto:true,completo:q.length===n.length,relajada:false};
  const m=q.length,k=Math.max(m,n.length),pesos=q.map(a=>Array.from({length:k},(_,j)=>j<n.length?calidad(a,n[j]):0));
  const u=Array(m+1).fill(0),v=Array(k+1).fill(0),p=Array(k+1).fill(0),via=Array(k+1).fill(0);
  for(let i=1;i<=m;i++){
    p[0]=i;let j0=0;const dm=Array(k+1).fill(Infinity),usado=Array(k+1).fill(false);
    do{usado[j0]=true;const i0=p[j0];let delta=Infinity,j1=0;
      for(let j=1;j<=k;j++)if(!usado[j]){const c=4-pesos[i0-1][j-1]-u[i0]-v[j];if(c<dm[j]){dm[j]=c;via[j]=j0;}if(dm[j]<delta){delta=dm[j];j1=j;}}
      for(let j=0;j<=k;j++)if(usado[j]){u[p[j]]+=delta;v[j]-=delta;}else dm[j]-=delta;j0=j1;
    }while(p[j0]!==0);
    do{const j1=via[j0];p[j0]=p[j1];j0=j1;}while(j0);
  }
  let suma=0,cuantas=0,fuertes=0;for(let j=1;j<=k;j++)if(p[j]){const c=pesos[p[j]-1][j-1];suma+=c;if(c)cuantas++;if(c>=3)fuertes++;}
  if(cuantas===m)return {p:suma,exacto:false,completo:false,relajada:false};
  if(m>=3&&cuantas===m-1&&fuertes>=2)return {p:suma,exacto:false,completo:false,relajada:true};
  return null;
}
  function coincidencias(q,lista){
  let rs=lista.map(n=>({n,r:puntuar(q,n.palabras)})).filter(x=>x.r);if(!rs.length)return [];
  const estrictas=rs.filter(x=>!x.r.relajada);if(estrictas.length)rs=estrictas;
  const exactas=rs.filter(x=>x.r.exacto);if(exactas.length)rs=exactas;else{const max=Math.max(...rs.map(x=>x.r.p));rs=rs.filter(x=>x.r.p>=max-1);}
  rs.sort((a,b)=>b.r.p-a.r.p||a.n.id.localeCompare(b.n.id));return rs.map(x=>({id:x.n.id,nombre:x.n.nombre,completo:x.r.completo}));
}
  function elegir(b,a){b.alumno=a.nombre;b.alumnoId=a.id;b.candidatos=[];b.consulta=null;}
  function salida(b,nota=""){
    if(!b)return {borrador:null,respuesta:nota,completo:false,candidatos:[]};
    const falta=[];
    if(!b.alumno){
      if(b.candidatos.length===1)falta.push("¿Te refieres a "+b.candidatos[0].nombre+"? Di «sí» u «opción 1».");
      else if(b.candidatos.length>1)falta.push("Hay varias coincidencias. Di el nombre completo o el número de opción:\n"+b.candidatos.map((a,i)=>(i+1)+". "+a.nombre).join("\n"));
      else if(b.consulta)falta.push("No encontré «"+b.consulta+"» entre los alumnos activos. Prueba otro nombre o apellido.");
      else falta.push("¿Con qué alumno?");
    }
    if(!b.fecha)falta.push(b.errorFecha||"¿Qué día será la clase?");
    if(!b.hora)falta.push(b.errorHora||(b.pendiente?"¿De la mañana o de la tarde/noche?":"¿A qué hora?"));
    const resumen="Clase de prueba | Alumno: "+(b.alumno||"pendiente")+" | Fecha: "+(b.fecha||"pendiente")+" | Hora: "+(b.hora||"pendiente");
    return {borrador:b,respuesta:[resumen,nota,...falta,!falta.length?"Vista previa completa. No se guardó ninguna clase.":""].filter(Boolean).join("\n"),completo:!falta.length,candidatos:b.candidatos};
  }
  function turno(entrada,previo,hoy=new Date()){
    const t=normal(entrada),actual=ahora(hoy);
    const nuevo=/\bclase\b/.test(t)&&(/\b(?:agenda|agendar|agendame|agendemos|programa|programar|programame|programes|programe|programen|crea|crear|creame|anota|anotar|anotame|registra|registrar|registrame|quiero|quisiera|necesito|pon|ponme|poner|reserva|reservar|tengo|tendre|dar|darle|dictar|planifica|planificar)\b/.test(t)||/\bclase\s+(?:con|para|el|manana|hoy|a)\b/.test(t));
    if(/^(?:cancelar|cancela|olvida|reinicia|empezar de nuevo)\b/.test(t)||/\bno\s+(?:quiero|agendes|agendar|programes|programar|crear|crees|registres|anotes)\b/.test(t))return salida(null,"Prueba cancelada. No se guardó nada.");
    if(/\b(?:pago|pagos|cobro|cobra|elimina|borra|modifica|reprograma|reagenda|confirma|guarda)\b/.test(t))return salida(previo||null,"En esta prueba solo preparo una vista previa; no ejecuto acciones.");
    if(/\bclases\b|\b(?:dos|tres|varias)\s+clase\b/.test(t))return salida(previo||null,"Indica una sola clase por vez.");
    if(!nuevo&&!previo)return salida(null,"Prueba: «Agenda una clase con [nombre y apellido] mañana a las diez de la mañana».");
    const b=nuevo?{alumno:null,alumnoId:null,fecha:null,hora:null,pendiente:null,candidatos:[],consulta:null,errorFecha:null,errorHora:null}:{...previo,candidatos:[...(previo.candidatos||[])]};
    if(!nuevo&&b.candidatos.length){
      let idx=null;
      const m=/^(?:(?:la )?opcion(?: numero)?\s+)?(\d+|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho)$/.exec(t);if(m)idx=numero(m[1])-1;
      const ordinal=/^(?:la |el )?(primera|primero|segunda|segundo|tercera|tercero|cuarta|cuarto|quinta|quinto|sexta|sexto|septima|septimo|octava|octavo)(?: opcion)?$/.exec(t);
      if(ordinal)idx=["primera","segunda","tercera","cuarta","quinta","sexta","septima","octava"].indexOf(ordinal[1].replace(/o$/,"a"));
      if(/^(?:si|si correcto|correcto|ese|esa|exacto|exactamente)$/.test(t)){if(b.candidatos.length===1)idx=0;else return salida(b,"Necesito saber cuál de las opciones.");}
      if(idx!==null){if(!b.candidatos[idx])return salida(b,"Esa opción no está en la lista.");elegir(b,b.candidatos[idx]);return salida(b);}
      if(/^(?:no|ninguno|ninguna|otro|otra)$/.test(t)){b.candidatos=[];b.consulta=null;return salida(b,"De acuerdo. Dime otro nombre.");}
    }
    if(!nuevo&&/^(?:si|correcto|ok|listo|gracias|perfecto|bien|confirmado)$/.test(t))return salida(b);
    const esPeriodo=!nuevo&&b.pendiente&&(/^(?:am|pm|(?:de|por|en) la (?:manana|tarde|noche|madrugada)|del mediodia|tarde|noche|madrugada)$/.test(t)||(t==="manana"&&Boolean(b.fecha)));
    const f=esPeriodo?{valor:null,resto:t}:fecha(t,actual.dia);
    const h=hora(f.resto,!nuevo&&!b.hora&&!f.valor,b.pendiente,esPeriodo);
    if(f.valor){b.fecha=f.valor;b.errorFecha=null;}else if(f.problema){b.fecha=null;b.errorFecha=f.problema;}
    if(h.valor){b.hora=h.valor;b.pendiente=null;b.errorHora=null;}else if(h.problema){b.hora=null;b.pendiente=h.pendiente||null;b.errorHora=h.problema;}
    const q=tokens(h.resto||"");
    const explicito=/\b(?:con|para|alumn[oa]|estudiante|se llama|nombre|apellido)\b/.test(h.resto||"");
    if(q.length&&(nuevo||!b.alumno||explicito||/^(?:no|es)\s/.test(t))){
      let cs=[];
      if(!nuevo&&b.candidatos.length&&!explicito)cs=coincidencias(q,nombres.filter(n=>b.candidatos.some(c=>c.id===n.id)));
      if(!cs.length)cs=coincidencias(q,nombres);
      b.alumno=null;b.alumnoId=null;b.consulta=q.join(" ");b.candidatos=cs;
      if(cs.length===1&&cs[0].completo)elegir(b,cs[0]);
      else if(cs.length===1&&previo?.candidatos?.length>1&&previo.candidatos.some(c=>c.id===cs[0].id)&&q.every(x=>nombres.find(n=>n.id===cs[0].id).palabras.includes(x)))elegir(b,cs[0]);
    }
    let aviso="";if(b.fecha===iso(actual.dia)&&b.hora&&b.hora<actual.hora)aviso="Aviso: esa hora de hoy ya pasó; esta es solo una simulación.";
    return salida(b,aviso);
  }
  function agendaMultiple(entrada,previo,hoy=new Date()){
  const t=normal(entrada),actual=ahora(hoy),base=actual.dia;
  if(t.length>12000)return {borrador:previo||null,completo:false,candidatos:[],respuesta:"La instrucción es demasiado larga; divídela en lotes de hasta 100 clases. No se guardó nada."};
  const dp=String.raw`(?:(?:el|este|proximo|el proximo|los)\s+)?(?:dia\s+)?(?:${dias.join("|")})s?`;
  const ep=String.raw`(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|${num}\s+de\s+(?:${meses.join("|")})(?:\s+(?:de|del)\s+(?:\d{4}|dos mil(?:\s+${num})?))?)`;
  const fp=String.raw`(?:${dp}\s+${ep}|${ep}|pasado manana|manana|hoy|ayer|anteayer|(?:dentro de|en)\s+${num}\s+dias?|${dp})`;
  const hp=String.raw`${num}(?:(?:\s*:\s*|\s+y\s+)${num})?(?:\s+menos\s+${num})?(?:\s*${periodo})?`;
  const rp=String.raw`\b(?:de|desde)\s+(?:las?\s+)?(${hp})\s+(?:a|hasta)\s+(?:las?\s+)?(${hp})\b`;
  const ip=String.raw`\b(?:a|para|sobre)\s+las?\s+(${hp})\b`;
  const rs=s=>[...s.matchAll(new RegExp(rp,"g"))];
  const fs=s=>[...s.replace(/\b(?:de|por|en) la (?:manana|tarde|noche|madrugada)\b/g,hueco).matchAll(new RegExp(String.raw`\b${fp}\b`,"g"))];
  const lote=Array.isArray(previo?.clases),agrega=/^(?:agrega|agregar|anade|suma|tambien|y otra|y otro)\b/.test(t);
  const orden=/\b(?:agenda|agendar|agendame|agendemos|programa|programar|programame|programes|programe|programen|programo|programemos|crea|crear|anota|anotar|reserva|reservar|planifica|planificar|quiero|necesito|organiza|organizar)\b/.test(t)&&/\bclases?\b/.test(t);
  // La palabra singular no determina cuántas clases contiene una orden.
  // La decisión se toma después de examinar los datos de toda la frase.
  const nuevo=()=>({clases:[],grupos:[],avisos:[],confirmado:false,cantidad:null,semana:null,pendienteOrden:null,correccion:null,listaPendiente:null});
  const grupo=()=>({alumno:null,alumnoId:null,candidatos:[],consulta:""});
  const copia=b=>JSON.parse(JSON.stringify(b));
  const pendiente=b=>b.grupos.find(g=>!g.alumnoId);
  function asignar(g,a){g.alumno=a.nombre;g.alumnoId=a.id;g.candidatos=[];}
  function buscar(g,q,lista=nombres){g.consulta=q.join(" ");g.alumno=null;g.alumnoId=null;g.candidatos=coincidencias(q,lista);if(g.candidatos.length===1&&g.candidatos[0].completo)asignar(g,g.candidatos[0]);}
  const min=h=>{const [a,b]=h.split(":").map(Number);return a*60+b;};
  const hm=n=>dos(Math.floor(n/60))+":"+dos(n%60);
  const valido=h=>typeof h==="string"&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(h);
  const ds=f=>f?dias[new Date(f+"T00:00:00Z").getUTCDay()]:"";
  function podar(b){const ids=[...new Set(b.clases.map(c=>c.grupo))].sort((a,c)=>a-c),map=new Map(ids.map((x,i)=>[x,i]));b.grupos=ids.map(x=>b.grupos[x]);for(const c of b.clases)c.grupo=map.get(c.grupo);}
  function responder(b,nota=""){
    if(!b)return salida(null,nota);
    const g=pendiente(b),dudas=[...b.avisos],cruces=[];
    if(b.listaPendiente){
      const l=b.listaPendiente.listas;
      dudas.push("Las cantidades no coinciden; no voy a asignar alumnos, fechas u horas al azar.",
        "Alumnos ("+l.alumnos.length+"): "+l.alumnos.map(a=>a.q.join(" ")).join(", "),
        "Fechas ("+l.fechas.length+"): "+l.fechas.map(f=>f.valor||f.texto).join(", "),
        "Horarios ("+l.horas.length+"): "+l.horas.map(h=>h.h.hora||h.h.horaOriginal||(h.h.rangoOriginal||[]).join(" a ")).join(", "),
        "Puedes sustituir una lista: «alumnos ...», «fechas ...», «horarios a las ...» o iniciar una nueva instrucción.");
    }
    const clases=b.clases.map(c=>({...c,alumno:b.grupos[c.grupo]?.alumno||null,alumnoId:b.grupos[c.grupo]?.alumnoId||null}));
    const etiquetaAlumno=c=>{
      if(c.alumno)return c.alumno;
      const g=b.grupos[c.grupo];
      if(g?.candidatos?.length===1)return g.candidatos[0].nombre+" (por confirmar)";
      if(g?.consulta)return g.consulta+" (alumno por confirmar)";
      return "Alumno pendiente";
    };
    const filas=clases.map((c,i)=>(i+1)+". "+etiquetaAlumno(c)+" | "+(c.fecha?ds(c.fecha)+" "+c.fecha:"fecha pendiente")+" | "+(c.hora||"inicio pendiente")+" – "+(c.fin||"fin pendiente")+(c.problema?" ("+c.problema+")":""));
    for(let i=0;i<clases.length;i++)for(let j=i+1;j<clases.length;j++){const a=clases[i],c=clases[j];if(a.fecha&&a.fecha===c.fecha&&valido(a.hora)&&valido(a.fin)&&valido(c.hora)&&valido(c.fin)&&a.hora<c.fin&&c.hora<a.fin)cruces.push("Las clases "+(i+1)+" y "+(j+1)+" se superponen.");}
    const simultaneas=[];
    for(let i=0;i<clases.length;i++)for(let j=i+1;j<clases.length;j++){
      const a=clases[i],c=clases[j];
      if(a.grupo!==c.grupo&&a.fecha&&a.fecha===c.fecha&&a.hora&&a.hora===c.hora)simultaneas.push((i+1)+" y "+(j+1));
    }
    if(simultaneas.length)dudas.push("Hay alumnos distintos con el mismo inicio (clases "+simultaneas.join(", ")+"). ¿Es una clase grupal o son clases individuales? La prueba todavía no confirma grupos simultáneos.");
    if(b.correccion)dudas.push("Hay una corrección pendiente.");
    if(b.pendienteOrden)dudas.push("¿Durante cuántas semanas? Por ejemplo: durante cuatro semanas (1 a 52).");
    if(g)dudas.push(g.candidatos.length?"¿Qué alumno corresponde a «"+(g.consulta||"pendiente")+"»?\n"+g.candidatos.map((a,i)=>(i+1)+". "+a.nombre).join("\n"):"Dime el nombre completo del alumno"+(g.consulta?" «"+g.consulta+"»":"")+".");
    if(!clases.length&&!b.pendienteOrden&&!b.listaPendiente)dudas.push("Indica los días y horarios de las clases.");
    for(const [i,c] of clases.entries())if(c.fecha&&(c.fecha<iso(base)||c.fecha===iso(base)&&c.hora&&c.hora<actual.hora))dudas.push("La clase "+(i+1)+" está en el pasado.");
    const faltan=clases.map((c,i)=>!c.fecha||!valido(c.hora)||!valido(c.fin)||c.hora>=c.fin||c.problema?i+1:null).filter(x=>x!==null);
    if(clases.some(c=>c.horaPendiente||c.rangoOriginal&&(!c.hora||!c.fin)))dudas.push("¿Las horas pendientes son de la mañana o de la tarde/noche? Puedes decir «todas de la tarde» o corregir una clase por su número.");
    if(clases.some(c=>!c.fin&&!c.rangoOriginal&&(c.hora||c.horaPendiente)))dudas.push("¿Cuánto dura cada clase? Por ejemplo: «todas de una hora».");
    if(faltan.length)dudas.push("Aclara las clases "+faltan.join(", ")+". Ejemplo: «cambia la clase "+faltan[0]+" el lunes de 15:00 a 16:00».");
    if(b.cantidad!=null&&b.cantidad!==clases.length)dudas.push("Pediste "+b.cantidad+" clases; identifiqué "+clases.length+". Completa o corrige la lista.");
    const completo=clases.length>0&&!dudas.length&&!cruces.length;
    b.confirmado=Boolean(b.confirmado&&completo);
    return {borrador:b,clases,candidatos:g?.candidatos||[],completo,respuesta:[clases.length+" clase(s) de prueba",...filas,nota,...dudas,...cruces,completo?(b.confirmado?"Vista previa confirmada.":"Vista previa completa. Di «confirma todas» para aceptar la simulación."):"","No se guardó ninguna clase."].filter(Boolean).join("\n")};
  }
  function rango(a,b){
    const p=s=>s.match(new RegExp(String.raw`\b${periodo}$`)),parse=s=>hora("a las "+s,false);
    let x=parse(a),y=parse(b);
    if(!x.valor&&x.pendiente&&p(b))x=parse(a+" "+p(b)[0]);
    if(!y.valor&&y.pendiente&&p(a))y=parse(b+" "+p(a)[0]);
    if(!x.valor||!y.valor)return {hora:x.valor||null,fin:y.valor||null,problema:x.problema||y.problema||"Aclara inicio y fin.",rangoOriginal:[a,b]};
    return {hora:x.valor,fin:y.valor,problema:x.valor>=y.valor?"El fin debe ser posterior al inicio; aclara AM/PM.":null,rangoOriginal:[a,b]};
  }
  function dia(m,semana){
    const f=m[0].replace(/\b(sabado|domingo)s\b/g,"$1"),d=dias.findIndex(x=>new RegExp("\\b"+x+"\\b").test(f));
    if(semana&&d!==-1&&!new RegExp(ep).test(f)){const lunes=sumar(base,-((base.getUTCDay()+6)%7)+(semana==="proxima"?7:0)),x=sumar(lunes,(d+6)%7);return x<base?{valor:null,problema:"Ese día de esta semana ya pasó."}:{valor:iso(x)};}
    return fecha(f,base);
  }
  function marcas(s){return [...s.matchAll(/\b(?:con|para)\s+(?:(?:el|la)\s+)?(?:(?:alumno|alumna|estudiante)\s+)?(?=[a-z])/g)].filter(m=>{const r=s.slice(m.index+m[0].length);return !dias.includes(r.split(" ")[0])&&!/^(?:dia|hoy|manana|pasado|ayer|anteayer|dentro|esta|este|proxim[oa]|cada|las|los|una|un|el|la|todos|todas|mediodia|medianoche|semana)\b/.test(r)&&!new RegExp(String.raw`^${num}\b`).test(r);});}
  function inicioLista(texto){
  const h=hora("a las "+texto,false);
  return {hora:h.valor||null,fin:null,horaOriginal:texto,horaPendiente:h.pendiente||null,problema:h.problema||"Indica la duración o la hora de fin."};
}
  function duracionComun(s){
  const unidad=String.raw`(?:media hora|(?:${num})\s+horas?(?:\s+y\s+media)?|(?:${num})\s+minutos?)`;
  const re=new RegExp(String.raw`\b(?:(?:todas?|todos|cada una|cada clase|las clases)\s+(?:de|duran|durante|por|con duracion de)\s+|(?:durante|duracion de|por)\s+)(${unidad})\b`);
  const m=re.exec(s)||new RegExp(String.raw`^(${unidad})(?:\s+(?:cada una|cada clase|para todas))?$`).exec(s);
  if(!m)return null;
  const x=m[1],n=x==="media hora"?30:numero(x.split(/\s+(?:horas?|minutos?)\b/)[0])*(/\bhoras?\b/.test(x)?60:1)+(/\by media\b/.test(x)?30:0);
  return {minutos:Number.isInteger(n)&&n>0&&n<1440?n:null,resto:s.slice(0,m.index)+hueco(m[0])+s.slice(m.index+m[0].length)};
}
  function extraerDuraciones(s){
  // Una unidad posterior a un inicio es duración, no otro inicio de clase.
  const unidad=String.raw`(?:media hora|(?:${num})\s+horas?(?:\s+y\s+media)?|(?:${num})\s+minutos?)`;
  const re=new RegExp(String.raw`^\s+(?:y\s+)?(${unidad})\b`);
  const rangos=rs(s);
  const eventos=[...s.matchAll(new RegExp(ip,"g"))].filter(m=>!rangos.some(r=>m.index>=r.index&&m.index<r.index+r[0].length));
  const ds=[];
  for(const m of eventos){
    const i=m.index+m[0].length,d=re.exec(s.slice(i));
    if(!d)continue;
    const x=d[1],n=x==="media hora"?30:numero(x.split(/\s+(?:horas?|minutos?)\b/)[0])*(/\bhoras?\b/.test(x)?60:1)+(/\by media\b/.test(x)?30:0);
    ds.push({index:i,len:d[0].length,inicio:m.index,minutos:Number.isInteger(n)&&n>0&&n<1440?n:null});
  }
  return ds;
}
  function completarInicio(c){
  if(c.hora&&c.duracion){
    const fin=min(c.hora)+c.duracion;
    if(fin>=1440||fin<=min(c.hora)){c.fin=null;c.problema="La duración termina fuera del día. Corrige el horario.";return;}
    c.fin=hm(fin);c.problema=c.fechaProblema||null;
  }else c.problema=c.fechaProblema||c.problema||(!c.hora?"Aclara la hora de inicio.":"Indica la duración o la hora de fin.");
}
  function extraerListas(s,semana){
  const fechas=fs(s).map(m=>({tipo:"f",index:m.index,len:m[0].length,texto:m[0],...dia(m,semana)}));
  let vista=s;
  function tapar(e){vista=vista.slice(0,e.index)+hueco(vista.slice(e.index,e.index+e.len))+vista.slice(e.index+e.len);}
  for(const e of fechas)tapar(e);
  const duraciones=extraerDuraciones(s);
  for(const e of duraciones)tapar(e);
  const horas=rs(vista).map(m=>({tipo:"h",index:m.index,len:m[0].length,h:rango(m[1],m[2])}));
  for(const e of horas)tapar(e);
  const minutos=String.raw`(?:media|cuarto|(?:1[0-9]|[2-5][0-9])|diez|once|doce|trece|catorce|quince|dieciseis|diecisiete|dieciocho|diecinueve|veinte|veintiuno|veintidos|veintitres|veinticuatro|veinticinco|veintiseis|veintisiete|veintiocho|veintinueve|(?:treinta|cuarenta|cincuenta)(?: y (?:uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve))?)`;
  const hpLista=String.raw`${num}(?:(?:\s*:\s*)\d{1,3}|\s+y\s+${minutos})?(?:\s+menos\s+${num})?(?:\s*${periodo})?`;
  const ancla=String.raw`(?:a|para|sobre)\s+las?`;
  const re=new RegExp(String.raw`\b(?:${ancla}|horarios?(?:\s+(?:a las?|de))?|horas?\s+de\s+inicio)\s+(${hpLista})\b`,"g");
  for(const m of [...vista.matchAll(re)]){
    if(!vista.slice(m.index,m.index+m[0].length).trim())continue;
    let cursor=m.index+m[0].length;
    const serie=[{tipo:"h",index:m.index,len:m[0].length,original:m[1]}];
    const seguir=new RegExp(String.raw`^\s+(?:y\s+)?(?:(?:${ancla})\s+)?(${hpLista})\b`);
    while(cursor<vista.length&&serie.length<101){
      const n=seguir.exec(s.slice(cursor));
      if(!n||!vista.slice(cursor,cursor+n[0].length).trim()||fechas.some(f=>f.index>=cursor&&f.index<cursor+n[0].length)||horas.some(h=>h.index>=cursor&&h.index<cursor+n[0].length)||duraciones.some(d=>d.index<cursor+n[0].length&&d.index+d.len>cursor))break;
      serie.push({tipo:"h",index:cursor,len:n[0].length,original:n[1]});cursor+=n[0].length;
    }
    const sufijo=serie[serie.length-1].original.match(new RegExp(String.raw`\b${periodo}$`));
    const comun=sufijo&&serie.slice(1).every(e=>!new RegExp(String.raw`\b${ancla}\b`).test(s.slice(e.index,e.index+e.len)))&&serie.slice(0,-1).every(e=>!new RegExp(String.raw`\b${periodo}$`).test(e.original));
    for(const e of serie){const h=inicioLista(e.original);e.h=comun&&h.horaPendiente?inicioLista(e.original+" "+sufijo[0]):h;horas.push(e);tapar(e);}
  }
  for(const m of [...vista.matchAll(/\b\d{1,2}:\d{2}\b/g)]){const e={tipo:"h",index:m.index,len:m[0].length,h:inicioLista(m[0])};horas.push(e);tapar(e);}
  horas.sort((a,b)=>a.index-b.index);
  for(const d of duraciones){
    const h=horas.find(h=>h.index<=d.inicio&&h.index+h.len<=d.index&&/^\s*$/.test(s.slice(h.index+h.len,d.index)));
    if(h){h.h.duracion=d.minutos;if(d.minutos)completarInicio(h.h);else h.h.problema="Indica una duración válida.";}
  }
  const temporal=[...fechas,...horas].sort((a,b)=>a.index-b.index);
  const extra=new Set("respectivamente correlativamente correspondientes correspondiente siguiente cada semana semanas programo programemos programes programe programen organiza organizar sesiones distintas diferentes agrega agregar anade suma otra otro tambien mismo misma luego despues ademas mas hasta desde fechas fecha horarios horario inicio final duracion nombres listar lista todos todas cada una primero segundo tercero cuarto quinto sexto septimo octavo noveno decimo asigna asignar dictame prepara preparar puedes podrias necesito quiero que sean seran para con estudiantes alumnos alumnas".split(" "));
  const palabras=s=>tokens(s).filter(x=>!extra.has(x));
  // Índice de fragmentos exactos; segmentar únicamente con solución mínima única.
  let indice=null,anclas=null;
  function segmentar(q){
    if(q.length<2||q.length>100)return [q];
    if(!indice){
      indice=new Set();anclas=new Set();
      for(const a of nombres){
        const p=a.palabras;
        // Un apellido aislado no demuestra que se haya dictado otro alumno.
        for(let i=0;i<p.length;i++)for(let j=i+1;j<=p.length&&j-i<=16;j++){
          if(i===0||j-i>=2)indice.add(p.slice(i,j).join(" "));
          if(i===0&&j-i>=2)anclas.add(p.slice(i,j).join(" "));
        }
      }
    }
    const dp=Array.from({length:q.length+1},()=>({n:Infinity,c:0,partes:[]}));
    dp[q.length]={n:0,c:1,partes:[]};
    for(let i=q.length-1;i>=0;i--)for(let j=i+1;j<=q.length&&j-i<=16;j++){
      if(!indice.has(q.slice(i,j).join(" "))||!dp[j].c)continue;
      const n=1+dp[j].n;
      if(n<dp[i].n)dp[i]={n,c:dp[j].c,partes:[q.slice(i,j),...dp[j].partes]};
      else if(n===dp[i].n)dp[i].c=Math.min(2,dp[i].c+dp[j].c);
    }
    if(dp[0].c===1)return dp[0].partes;
    // Rescatar un nombre compuesto reconocible en un extremo; el otro
    // fragmento queda pendiente. No elegir entre segmentaciones ambiguas.
    if(dp[0].c===0){
      const posibles=[];
      for(let j=1;j<q.length;j++){
        if(j>=2&&anclas.has(q.slice(0,j).join(" ")))posibles.push({n:j,partes:[q.slice(0,j),q.slice(j)]});
        if(q.length-j>=2&&anclas.has(q.slice(j).join(" ")))posibles.push({n:q.length-j,partes:[q.slice(0,j),q.slice(j)]});
      }
      if(posibles.length){const max=Math.max(...posibles.map(x=>x.n)),mejores=posibles.filter(x=>x.n===max);if(mejores.length===1)return mejores[0].partes;}
    }
    return [q];
  }
  const alumnos=[];
  function gap(inicio,fin){
    if(fin<=inicio)return;
    const texto=vista.slice(inicio,fin),trozos=texto.split(/\b(?:con|para|alumn[oa]s?|estudiantes?|nombres?)\b/);let orden=0;
    for(const trozo of trozos){
      const q=palabras(trozo);if(!q.length)continue;
      const completo=coincidencias(q,nombres).some(a=>a.completo);
      const partes=completo?[q]:trozo.split(/\by\b/).map(palabras).filter(a=>a.length).flatMap(segmentar);
      for(const p of partes)if(p.length)alumnos.push({tipo:"a",index:inicio+orden++/1000,q:p});
    }
  }
  let pos=0;for(const e of temporal){gap(pos,e.index);pos=Math.max(pos,e.index+e.len);}gap(pos,s.length);
  const eventos=[...alumnos,...fechas,...horas].sort((a,b)=>a.index-b.index);
  return {alumnos,fechas,horas,tipos:eventos.map(e=>e.tipo).filter((x,i,a)=>!i||a[i-1]!==x)};
}
  function prepararListas(b,l,duracion,explicita=false){
  const cantidades=[l.alumnos.length,l.fechas.length,l.horas.length],max=Math.max(...cantidades,b.cantidad||0);
  b.grupos=[];b.clases=[];b.confirmado=false;b.listaPendiente=null;
  if(max>100||max<1||cantidades.some(n=>n>1&&n!==max)||!cantidades.includes(max)||explicita&&max>1&&cantidades.some(n=>n===1)){
    b.listaPendiente={listas:l,duracion,explicita};return;
  }
  const gs=l.alumnos.map(a=>{const g=grupo();buscar(g,a.q);return b.grupos.push(g)-1;});
  const valor=(a,i)=>a.length===1?a[0]:a[i];
  for(let i=0;i<max;i++){
    const f=valor(l.fechas,i),h=valor(l.horas,i)?.h;let gi=valor(gs,i);if(gi===undefined)gi=b.grupos.push(grupo())-1;
    const c={grupo:gi,fecha:f?.valor||null,fechaProblema:f?.problema||(!f?"Indica la fecha.":null),hora:null,fin:null,...h};
    c.problema=c.fechaProblema||h?.problema||null;
    if(duracion&&!c.fin){c.duracion=duracion;completarInicio(c);}
    if(!h)c.problema=c.fechaProblema||"Indica el horario.";
    b.clases.push(c);
  }
}
  function asociarListas(s,b,semana,duracion){
  const l=extraerListas(s,semana),explicita=/\brespectivamente\b/.test(s),agrupada=l.tipos.length===new Set(l.tipos).size&&l.tipos.length>=2;
  if(!explicita&&!(agrupada&&(l.alumnos.length>1||l.fechas.length>1&&l.horas.length>1||l.horas.length>1&&l.horas.some(h=>h.h.horaOriginal)||l.horas.some(h=>h.h.duracion!=null))))return false;
  prepararListas(b,l,duracion,explicita);return true;
}
  function aclararListas(t,b,esPeriodo){
  if(b.listaPendiente){
    const m=/^(?:los |las )?(alumnos?|alumnas?|estudiantes?|fechas?|dias?|horarios?|horas?)\b/.exec(t);
    if(m){
      const p=b.listaPendiente,l=extraerListas(t,b.semana),clave=/^(?:alumn|estudiant)/.test(m[1])?"alumnos":/^(?:fecha|dia)/.test(m[1])?"fechas":"horas";
      if(!l[clave].length)return responder(b,"No identifiqué valores de esa lista.");
      p.listas[clave]=l[clave];prepararListas(b,p.listas,p.duracion,p.explicita);return responder(b,"Actualicé la lista de "+clave+".");
    }
  }
  const re=new RegExp(String.raw`^(?:(?:todas?|todos|son|las horas|los horarios)\s+)*(?:${periodo}|manana|tarde|noche|madrugada)$`);
  if(re.test(t)&&!b.correccion){
    let p=t.replace(/^(?:(?:todas?|todos|son|las horas|los horarios)\s+)*/,"");if(/^(?:manana|tarde|noche|madrugada)$/.test(p))p="de la "+p;
    let cambios=0;for(const c of b.clases)if(c.horaOriginal&&c.horaPendiente){const d=c.duracion,r=inicioLista(c.horaOriginal+" "+p);if(r.hora){Object.assign(c,r,{duracion:d,problema:c.fechaProblema||r.problema});completarInicio(c);cambios++;}}
    for(const c of b.clases)if(c.rangoOriginal&&(!c.hora||!c.fin)){
      const [a,z]=c.rangoOriginal.map(x=>hora("a las "+x,false).pendiente?x+" "+p:x),r=rango(a,z);
      if(r.hora&&r.fin&&!r.problema){Object.assign(c,r,{problema:c.fechaProblema||null});cambios++;}
    }
    if(cambios)return responder(b,"Aclaré el período de "+cambios+" clase(s).");
  }
  const dur=duracionComun(t);
  if(dur&&!b.listaPendiente&&!/^(?:cambia|corrige|mueve|mejor|quita|elimina|borra)\b/.test(t)){
    if(!dur.minutos)return responder(b,"Indica una duración válida, mayor que cero y menor a un día.");
    let cambios=0;for(const c of b.clases)if(!c.fin){c.duracion=dur.minutos;completarInicio(c);cambios++;}
    if(cambios)return responder(b,"Anoté "+dur.minutos+" minutos para las clases sin hora de fin.");
  }
  return null;
}
  function analizar(s,b,anadir=false){
    const semana=/\b(?:la )?(?:proxima|siguiente) semana\b/.test(s)?"proxima":/\besta semana\b/.test(s)?"esta":anadir?b.semana:null;b.semana=semana;
    const dur=new RegExp(String.raw`\b(?:durante|por)\s+(${num})\s+semanas?\b`).exec(s),rep=/\b(?:cada|todos los|todas las)\b/.test(s)||Boolean(dur),n=dur?numero(dur[1]):1;
    if(rep&&(!dur||!Number.isInteger(n)||n<1||n>52)){if(!anadir)b.pendienteOrden=s.replace(new RegExp(String.raw`\b(?:durante|por)\s+${num}\s+semanas?\b`),"").trim();else b.avisos.push("Repite la instrucción indicando cuántas semanas (1 a 52).");return;}
    const cuenta=new RegExp(String.raw`\b(${num})\s+clases\b`).exec(s);if(cuenta&&!anadir)b.cantidad=numero(cuenta[1]);
    s=s.replace(/\b(?:de\s+)?(?:la )?(?:proxima|siguiente) semana\b|\besta semana\b/g,hueco);if(dur)s=s.replace(dur[0],hueco(dur[0]));s=s.replace(/\b(?:cada|todos los|todas las)\b/g,hueco);
    const duracion=duracionComun(s);
    if(duracion){s=duracion.resto;if(!duracion.minutos)b.avisos.push("La duración indicada no es válida.");}
    if(n===1&&!anadir&&asociarListas(s,b,semana,duracion?.minutos))return;
    const ms=marcas(s),cab=ms.length?fs(s.slice(0,ms[0].index)):[],segs=ms.length?ms.map((m,i)=>s.slice(m.index+m[0].length,ms[i+1]?.index??s.length)):[s],desde=b.clases.length;
    const extras=new Set("cada semana semanas todos todas programo programemos organiza organizar sesiones distintas diferentes agrega agregar anade suma otra otro tambien para el mismo misma luego despues ademas respectivamente mas hasta desde".split(" "));
    function append(gi,f,h){
      for(let w=0;w<n;w++){
        if(b.clases.length>=100){const a="Límite: 100 clases por borrador; divide la instrucción.";if(!b.avisos.includes(a))b.avisos.push(a);break;}
        const fd=f.valor?iso(sumar(new Date(f.valor+"T00:00:00Z"),7*w)):null;
        const c={grupo:gi,fecha:fd,...h,fechaProblema:f.problema||null,problema:f.problema||h.problema||(fd===iso(base)&&h.hora&&h.hora<actual.hora?"Esa hora de hoy ya pasó.":null)};
        if(duracion?.minutos&&!c.fin){c.duracion=duracion.minutos;completarInicio(c);}
        b.clases.push(c);
      }
    }
    for(let i=0;i<segs.length;i++){
      const seg=segs[i],fe=fs(seg),ra=rs(seg);
      const hs=extraerDuraciones(seg).length?extraerListas(seg,semana).horas:[...ra.map(m=>({index:m.index,len:m[0].length,h:rango(m[1],m[2])})),...[...seg.matchAll(new RegExp(ip,"g"))].filter(m=>!ra.some(r=>m.index>=r.index&&m.index<r.index+r[0].length)).map(m=>({index:m.index,len:m[0].length,h:inicioLista(m[1])}))].sort((a,b)=>a.index-b.index);
      const primera=Math.min(fe[0]?.index??seg.length,hs[0]?.index??seg.length),q=tokens(seg.slice(0,primera)).filter(x=>!extras.has(x));
      let gi;
      if(q.length||!b.grupos.length||ms.length||anadir&&b.grupos.length!==1){const g=grupo();buscar(g,q);gi=b.grupos.push(g)-1;}else gi=b.grupos.length-1;
      const ff=fe.map(m=>({index:m.index,len:m[0].length,texto:m[0],...dia(m,semana)}));
      if(!hs.length){for(const f of ff.length?ff:i===0?cab.map(m=>dia(m,semana)):[])append(gi,f,{hora:null,fin:null,problema:"Indica el horario."});if(!ff.length&&!cab.length)b.avisos.push("Falta un día y horario para un alumno.");continue;}
      const ev=[...ff.map(f=>({...f,tipo:"f"})),...hs.map(h=>({...h,tipo:"h"}))].sort((a,b)=>a.index-b.index),runs=[];
      for(const e of ev){if(runs.length&&runs[runs.length-1][0].tipo===e.tipo)runs[runs.length-1].push(e);else runs.push([e]);}
      const sinFecha={valor:null,problema:"Indica el día de esta clase."};
      if(!ff.length){const dd=i===0&&cab.length?cab.map(m=>dia(m,semana)):[sinFecha];for(const f of dd)for(const h of hs)append(gi,f,h.h);}
      else if(runs[0][0].tipo==="f"){for(let j=0;j<runs.length;j+=2){const dd=runs[j],tt=runs[j+1];if(!tt){for(const f of dd)append(gi,f,{hora:null,fin:null,problema:"Indica el horario."});continue;}for(const f of dd)for(const h of tt)append(gi,f,h.h);}}
      else{for(let j=0;j<runs.length;j+=2){const tt=runs[j],dd=runs[j+1]||[sinFecha];for(const f of dd)for(const h of tt)append(gi,f,h.h);}}
      if(i===0&&cab.length&&ff.length&&cab.map(m=>dia(m,semana)).some(f=>!f.valor||!b.clases.slice(desde).some(c=>c.fecha===f.valor)))b.avisos.push("Hay días anunciados sin horario asociado.");
      let resto=seg.slice(primera);for(const e of [...ev].reverse()){const j=e.index-primera;if(j>=0)resto=resto.slice(0,j)+hueco(resto.slice(j,j+e.len))+resto.slice(j+e.len);}
      const desconocido=tokens(resto).filter(x=>!extras.has(x));if(desconocido.length)b.avisos.push("No quedó interpretado: «"+desconocido.join(" ")+"». Reformula si corresponde a otra clase.");
    }
    if(n>1&&!anadir)b.clases.sort((a,c)=>(a.fecha||"9999").localeCompare(c.fecha||"9999")||(a.hora||"99").localeCompare(c.hora||"99"));
  }
  function objetivos(s,b){
    const m=new RegExp(String.raw`\b(?:clase|sesion|numero)\s+(${num})\b`).exec(s);
    if(m){const i=numero(m[1])-1;return Number.isInteger(i)&&b.clases[i]?[i]:[];}
    const f=fs(s)[0];
    if(f){const w=dias.find(d=>new RegExp("\\b"+d+"\\b").test(f[0])),d=dia(f,b.semana).valor;return b.clases.map((c,i)=>c.fecha&&(w&&!new RegExp(ep).test(f[0])?ds(c.fecha)===w:c.fecha===d)?i:-1).filter(i=>i>=0);}
    if(/\b(?:ultima|ultimo)\b/.test(s))return b.clases.length?[b.clases.length-1]:[];
    if(/\b(?:primera|primero)\b/.test(s))return b.clases.length?[0]:[];
    return b.clases.length===1?[0]:[];
  }
  function contieneVarias(s){
  // Mantener el comportamiento de una orden con alternativas ("a las diez o
  // a las cuatro"), en vez de convertir ambas opciones en citas.
  if(/\bo\b/.test(s))return false;
  const l=extraerListas(s,null);
  const fechasDistintas=new Set(l.fechas.map(f=>f.valor||f.texto)).size;
  return l.horas.length>1||fechasDistintas>1||
    l.alumnos.length>1&&(marcas(s).length>1||l.alumnos.every(a=>coincidencias(a.q,nombres).length>0));
}
  if(!lote&&!/\bclases\b|\b(?:cada|todos los|todas las)\b|\bdurante .+ semanas?\b/.test(t)&&!rs(t).length&&!(agrega&&previo)){
    const esOrden=orden||/\bclase\s+(?:con|para|el|manana|hoy|a)\b/.test(t);
    // No hacer búsqueda adicional en saludos, aclaraciones o acciones ajenas.
    // Las comas se conservan como separadores, igual que en analizar().
    if(!esOrden||!(duracionComun(t)||extraerDuraciones(t).length||/\b(?:proxima|siguiente) semana\b/.test(t)||contieneVarias(normal(String(entrada).replace(/,/g," y ")))))return turno(entrada,previo,hoy);
  }
  if(/^(?:cancela(?:r)?|olvida|reinicia|empezar de nuevo)\b/.test(t)&&!/\b(?:clase|sesion|del|de la)\b/.test(t)||/\bno\s+(?:quiero|agendes|agendar|programes|programar|crear|crees|registres|anotes)\b/.test(t))return salida(null,"Prueba cancelada. No se guardó nada.");
  if(/\b(?:pago|pagos|cobro|cobra|guarda|guardar)\b/.test(t))return lote?responder(copia(previo),"Solo preparo vistas previas; no guardo datos."):salida(null,"Esta prueba no ejecuta acciones.");
  if(!lote||orden&&!agrega&&!/^(?:confirma|cambia|corrige|mueve|mejor|quita|elimina|borra|cancela)\b/.test(t)){
    const b=nuevo();if(agrega&&previo?.alumno){b.grupos.push({alumno:previo.alumno,alumnoId:previo.alumnoId,candidatos:[],consulta:""});b.clases.push({grupo:0,fecha:previo.fecha,hora:previo.hora,fin:null,problema:"Indica la hora de fin."});}
    analizar(normal(String(entrada).replace(/,/g,' y ')),b,agrega);
    if(/\b(?:y|tambien|ademas|para|con)\s*$/.test(t))b.avisos.push("La instrucción parece incompleta. Continúa el dictado o vuelve a enviar el texto completo antes de confirmar.");
    return responder(b);
  }
  const b=copia(previo);b.confirmado=false;
  const aclarada=aclararListas(t,b);if(aclarada)return aclarada;
  if(b.pendienteOrden){const d=new RegExp(String.raw`^(?:(?:durante|por)\s+)?(${num})\s+semanas?$`).exec(t);if(d){const z=nuevo();analizar(b.pendienteOrden+" durante "+d[1]+" semanas",z);return responder(z);}}
  const esPeriodo=new RegExp(String.raw`^(?:${periodo}|manana|tarde|noche)$`).test(t),per=/^(?:manana|tarde|noche)$/.test(t)?"de la "+t:t;
  if(b.correccion&&esPeriodo){const p=b.correccion;delete b.correccion;return agendaMultiple(p+" "+per,b,hoy);}
  if(/^(?:confirma(?:r)?|acepta(?:r)?)(?:\s+(?:todas|todo|la lista|las clases))?$/.test(t)){b.confirmado=true;const r=responder(b);return r.completo?r:responder(b,"Primero resuelve las dudas y cruces.");}
  if(agrega){analizar(t,b,true);return responder(b);}
  if(/^(?:cambia|cambiar|corrige|corregir|mueve|modifica|reprograma|reagenda|quita|elimina|borra|cancela|mejor)\b/.test(t)){
    const ids=objetivos(t,b);
    if(ids.length!==1)return responder(b,ids.length>1?"Ese día tiene varias clases. Indica el número.":"Indica el número o día de la clase que quieres corregir.");
    const i=ids[0],c=b.clases[i];
    if(/^(?:quita|elimina|borra|cancela)\b/.test(t)){b.clases.splice(i,1);podar(b);b.cantidad=null;delete b.correccion;return responder(b,"Retiré la clase del borrador.");}
    const rgs=rs(t),rg=rgs[0],fd=fs(t),porNumero=new RegExp(String.raw`\b(?:clase|sesion|numero)\s+${num}\b`).test(t),nf=fd.length>1||porNumero?fd[fd.length-1]:null;
    if(rgs.length>1)return responder(b,"Corrige un rango por vez.");
    let fechaNueva=c.fecha;
    if(nf){const f=dia(nf,b.semana);if(!f.valor)return responder(b,f.problema||"Aclara la nueva fecha.");fechaNueva=f.valor;}
    if(rg){const r=rango(rg[1],rg[2]);if(r.problema){b.correccion=t;return responder(b,r.problema);}Object.assign(c,r,{fecha:fechaNueva,horaOriginal:null,horaPendiente:null,fechaProblema:nf?null:c.fechaProblema,duracion:null});if(c.fechaProblema)c.problema=c.fechaProblema;delete b.correccion;return responder(b,"Revisé la clase "+(i+1)+".");}
    const ini=[...t.matchAll(new RegExp(ip,"g"))].pop();
    if(ini){const h=hora("a las "+ini[1],false);if(!h.valor){b.correccion=t;return responder(b,h.problema||"Aclara la nueva hora.");}if(!valido(c.hora)||!valido(c.fin)){const d=c.duracion;c.hora=h.valor;c.horaPendiente=null;c.horaOriginal=ini[1];c.fecha=fechaNueva;if(nf)c.fechaProblema=null;c.problema=c.fechaProblema||"Indica la duración o la hora de fin.";if(d){c.duracion=d;completarInicio(c);}delete b.correccion;return responder(b,"Actualicé la hora de inicio.");}const fin=min(h.valor)+min(c.fin)-min(c.hora);if(fin>=1440||fin<=min(h.valor))return responder(b,"Indica un horario válido dentro del día.");c.hora=h.valor;c.fin=hm(fin);c.fecha=fechaNueva;c.horaPendiente=null;c.horaOriginal=ini[1];if(nf)c.fechaProblema=null;c.problema=c.fechaProblema||null;delete b.correccion;return responder(b,"Cambié el inicio conservando la duración.");}
    if(nf&&fechaNueva){c.fecha=fechaNueva;c.fechaProblema=null;if(c.hora&&c.fin&&c.hora<c.fin)c.problema=null;delete b.correccion;return responder(b,"Actualicé la fecha de la clase "+(i+1)+".");}
    const nm=marcas(t)[0];if(nm){const g=grupo();buscar(g,tokens(t.slice(nm.index+nm[0].length)));c.grupo=b.grupos.push(g)-1;podar(b);delete b.correccion;return responder(b,"Actualicé el alumno de la clase "+(i+1)+".");}
    return responder(b,"Indica el nuevo día o rango horario.");
  }
  const g=pendiente(b);
  if(g){
    const idx=new RegExp(String.raw`^(?:(?:la )?opcion(?: numero)?\s+)?(${num})$`).exec(t);
    if(idx){const a=g.candidatos[numero(idx[1])-1];if(a)asignar(g,a);else return responder(b,"Esa opción no está en la lista.");}
    else if(/^(?:si|correcto|exacto|si correcto)$/.test(t)){if(g.candidatos.length===1)asignar(g,g.candidatos[0]);else return responder(b,"Indica el nombre completo o la opción.");}
    else if(/^(?:no|ninguno|ninguna|otro|otra)$/.test(t)){g.candidatos=[];g.consulta="";}
    else{const q=tokens(t),antes=g.candidatos;buscar(g,q,antes.length?nombres.filter(n=>antes.some(a=>a.id===n.id)):nombres);if(!g.candidatos.length&&!g.alumnoId)buscar(g,q);if(g.candidatos.length===1&&antes.length>1&&antes.some(a=>a.id===g.candidatos[0].id)&&q.every(x=>nombres.find(n=>n.id===g.candidatos[0].id).palabras.includes(x)))asignar(g,g.candidatos[0]);}
    return responder(b);
  }
  const pends=b.clases.filter(c=>c.rangoOriginal&&c.problema);
  if(pends.length===1&&esPeriodo){const c=pends[0],r=rango(c.rangoOriginal[0],c.rangoOriginal[1]+" "+per);Object.assign(c,r);return responder(b);}
  return responder(b,"Puedes cambiar una clase por su número, agregar otra o confirmar todas.");
}
  return {turno:agendaMultiple,alumnos:alumnos.map(a=>({...a}))};
}

  // Usa la misma lectura autenticada que el directorio de alumnos de Kodama.
  // Solo conserva el identificador y el nombre; no guarda ni transmite el catálogo al dictado.
  function identidad() {
    if(typeof KodamaApi==="undefined"||typeof KodamaSupabase==="undefined"||!KodamaApi.haySesion())return null;
    return String(KodamaSupabase.correo()||"").trim()||null;
  }
  function normalizarCatalogo(filas) {
    if(!Array.isArray(filas))throw new Error("catalogo_invalido");
    const vistos=new Set(), alumnos=[];
    for(const a of filas){
      if(!a||a.id==null||String(a.archivado).toUpperCase()==="TRUE")continue;
      const id=String(a.id).trim(), nombre=[a.nombre,a.apellido].filter(x=>typeof x==="string").join(" ").replace(/\s+/g," ").trim();
      if(!id||!nombre||vistos.has(id))continue;
      vistos.add(id);alumnos.push({id,nombre});
    }
    return alumnos.sort((a,b)=>a.id.localeCompare(b.id));
  }
  async function cargarCatalogoReal() {
    const cuenta=identidad();
    if(!cuenta)throw new Error("sin_sesion");
    const r=await KodamaApi.llamar("listarAlumnos");
    if(identidad()!==cuenta)throw new Error("sin_sesion");
    if(!r||!r.ok||!r.data)throw new Error("catalogo_no_disponible");
    return normalizarCatalogo(r.data.alumnos);
  }
  function crucesAgenda(clases,bloques){
  const avisos=[];
  for(const [i,c] of clases.entries()){
    if(!c.fecha||!c.hora||!c.fin||c.hora>=c.fin)continue;
    for(const b of bloques){
      if(!b||String(b.archivado).toUpperCase()==="TRUE"||["cancelada","cancelado"].includes(String(b.estado||"").toLowerCase()))continue;
      const inicio=String(b.inicio||"").slice(0,5),fin=String(b.fin||"").slice(0,5);
      if(b.fecha===c.fecha&&/^\d\d:\d\d$/.test(inicio)&&/^\d\d:\d\d$/.test(fin)&&c.hora<fin&&inicio<c.fin)avisos.push("Clase "+(i+1)+": ya existe un bloque de "+inicio+" a "+fin+" el "+c.fecha+".");
    }
  }
  return [...new Set(avisos)];
}
  function instalarPrueba(global,doc,texto,boton){
    let borrador=null, version=0, cuentaAnterior=null, firmaAnterior=null;
    const panel=doc.createElement("div");
    const aviso=doc.createElement("p");aviso.className="nota";aviso.textContent="Intérprete de voz — ALUMNOS REALES (solo web). Consulta tu registro con tu sesión de Kodama. Solo muestra una vista previa; no guarda clases ni modifica alumnos.";
    const catalogo=doc.createElement("p");catalogo.className="nota";catalogo.setAttribute("role","status");catalogo.textContent="Se consultarán los alumnos activos al interpretar una instrucción.";
    const probar=doc.createElement("button");probar.type="button";probar.textContent="Interpretar texto";
    const reiniciar=doc.createElement("button");reiniciar.type="button";reiniciar.className="secundario";reiniciar.textContent="Nueva prueba";
    const resultado=doc.createElement("p");resultado.setAttribute("role","status");resultado.style.whiteSpace="pre-line";
    const opciones=doc.createElement("div");panel.append(aviso,catalogo,probar,reiniciar,resultado,opciones);texto.insertAdjacentElement("afterend",panel);
    texto.readOnly=false;texto.placeholder="Agenda clases con [nombre y apellido] el lunes de 15:00 a 16:00 y el martes de 17:00 a 19:00";
    function limpiar(){
      if(typeof global.KodamaVoz.cancelar==="function")global.KodamaVoz.cancelar();
      version++;borrador=null;cuentaAnterior=null;firmaAnterior=null;texto.value="";resultado.textContent="";opciones.replaceChildren();probar.disabled=false;
      catalogo.textContent="Se consultarán los alumnos activos al interpretar una instrucción.";
    }
    async function procesar(origen){
      const entrada=texto.value.trim();if(!entrada)return;
      const H=global.KodamaVozHistorial;
      const registro=H?.iniciar("interpretacion",{motor:"actual",modo:"real",origen:origen==="voz"?"voz":"texto",entrada});
      let registrado=false;
      const registrar=(campos)=>{registrado=true;H?.terminar(registro,campos);};
      const turno=++version, cuenta=identidad();
      opciones.replaceChildren();resultado.textContent="";probar.disabled=true;
      catalogo.textContent="Consultando alumnos activos…";
      try{
        const alumnos=await cargarCatalogoReal();
        if(turno!==version)return;
        if(!cuenta||identidad()!==cuenta)throw new Error("sin_sesion");
        const firma=JSON.stringify(alumnos);
        const cambio=Boolean(borrador)&&(cuentaAnterior!==cuenta||firmaAnterior!==firma);
        if(cambio)borrador=null;
        cuentaAnterior=cuenta;firmaAnterior=firma;
        catalogo.textContent="Alumnos activos disponibles: "+alumnos.length+".";
        if(!alumnos.length){borrador=null;resultado.textContent="No hay alumnos activos en tu registro. No se guardó nada.";registrar({estado:"aclaracion",respuesta:resultado.textContent,detalle:"catalogo_vacio"});return;}
        const r=crearInterprete(alumnos).turno(entrada,borrador);
        let revision="";
        if(Array.isArray(r.clases)&&r.clases.some(c=>c.fecha&&c.hora&&c.fin)){
          const fechas=[...new Set(r.clases.filter(c=>c.fecha&&c.hora&&c.fin).map(c=>c.fecha))].sort();
          try{
            const bloques=[];
            for(let i=0;i<fechas.length;i+=8){
              const respuestas=await Promise.all(fechas.slice(i,i+8).map(fecha=>KodamaApi.llamar("listarBloquesDia",{fecha})));
              if(turno!==version)return;
              if(identidad()!==cuenta)throw new Error("sin_sesion");
              for(const agenda of respuestas){if(!agenda||!agenda.ok||!Array.isArray(agenda.data))throw new Error("agenda_no_disponible");bloques.push(...agenda.data);}
            }
            const cruces=crucesAgenda(r.clases,bloques);
            if(cruces.length){if(r.borrador)r.borrador.confirmado=false;r.completo=false;r.respuesta=r.respuesta.replace("Vista previa confirmada.","Vista previa con conflictos.").replace("Vista previa completa. Di «confirma todas» para aceptar la simulación.","Resuelve los conflictos antes de confirmar.");revision="\nConflictos con tu agenda:\n"+cruces.join("\n");}
            else revision="\nSin cruces con los bloques existentes en las fechas consultadas.";
          }catch(error){
            if(turno!==version)return;
            if(identidad()!==cuenta)throw new Error("sin_sesion");
            if(r.borrador)r.borrador.confirmado=false;r.completo=false;
            r.respuesta=r.respuesta.replace("Vista previa confirmada.","Vista previa sin verificación de agenda.").replace("Vista previa completa. Di «confirma todas» para aceptar la simulación.","Vista previa sin verificación de agenda.");
            revision="\nNo se pudo verificar la agenda. No hay confirmación de disponibilidad.";
          }
        }
        borrador=r.borrador;
        resultado.textContent=(cambio?"El directorio cambió. Inicia una nueva instrucción si faltan datos.\n":"")+r.respuesta+revision;
        registrar({estado:revision.includes("No se pudo verificar")?"no_verificado":revision.includes("Conflictos con")?"conflicto":r.borrador?.confirmado?"confirmado":r.completo?"completo":"aclaracion",respuesta:resultado.textContent,decision:revision,clases:r.clases});
        for(const [i,a] of (r.candidatos||[]).entries()){
          const b=doc.createElement("button");b.type="button";b.className="secundario";b.textContent=(i+1)+". "+a.nombre;
          b.addEventListener("click",()=>{texto.value="opción "+(i+1);procesar();});opciones.append(b);
        }
      }catch(error){
        if(turno!==version)return;
        borrador=null;cuentaAnterior=null;firmaAnterior=null;
        catalogo.textContent=error.message==="sin_sesion"?"Inicia sesión en Configuración para consultar tus alumnos.":"No se pudo consultar el directorio. Comprueba tu sesión y conexión e inténtalo de nuevo.";
        resultado.textContent="No se guardó nada.";
        registrar({estado:"error",respuesta:catalogo.textContent+"\n"+resultado.textContent,detalle:error.message==="sin_sesion"?"sin_sesion":"directorio_no_disponible"});
      }finally{if(!registrado)registrar({estado:"interrumpido",detalle:"cambio_contexto"});if(turno===version)probar.disabled=false;}
    }
    probar.addEventListener("click",procesar);reiniciar.addEventListener("click",limpiar);
    // Borra los resultados privados cuando cambia o termina la sesión.
    const salir=doc.getElementById("cerrar-sesion"),entrar=doc.getElementById("formulario");
    if(salir)salir.addEventListener("click",limpiar,true);
    if(entrar)entrar.addEventListener("submit",limpiar,true);
    if(typeof global.addEventListener==="function"){
      global.addEventListener("storage",e=>{if(e.key==="kodama.sesion"&&(!e.newValue||(cuentaAnterior&&identidad()!==cuentaAnterior)))limpiar();});
      global.addEventListener("pagehide",limpiar);
    }
    return procesar;
  }

  global.KodamaVoz = {
    dictar: dictar,
    interpretar: function(entrada,previo,hoy,alumnos=[]){return crearInterprete(alumnos).turno(entrada,previo,hoy);},
    crearInterprete: crearInterprete,
    cargarCatalogoReal: cargarCatalogoReal,
    crucesAgenda: crucesAgenda,
    disponible: function () { return Boolean(obtenerPlugin() || constructorWeb()); },
    cancelar: function () { if (cancelarWeb) cancelarWeb(); },
    finalizar: function () { return finalizarWeb ? finalizarWeb() : false; }
  };

  const doc = global.document;
  if (!doc) return;
  const boton = doc.getElementById('voz-probar');
  const estado = doc.getElementById('voz-estado');
  const texto = doc.getElementById('voz-texto');
  if (!boton || !estado || !texto) return;
  const cancelar = doc.getElementById('voz-cancelar');
  const finalizar = doc.getElementById('voz-finalizar');
  const continuar = doc.getElementById('voz-continuar');
  let finSolicitado=false;
  let captura=0;
  const interpretarPrueba = !plataformaNativa() ? instalarPrueba(global, doc, texto, boton) : null;
  if (!global.KodamaVoz.disponible()) {
    boton.disabled = true;
    estado.textContent = mensaje(new Error(plataformaNativa() ? 'sin_plugin' : 'sin_web'));
    return;
  }
  if (cancelar) cancelar.addEventListener('click', global.KodamaVoz.cancelar);
  if (typeof global.addEventListener === 'function') {
    global.addEventListener('pagehide', global.KodamaVoz.cancelar);
  }
  if(finalizar)finalizar.addEventListener('click',function(){
    finSolicitado=true;
    if(global.KodamaVoz.finalizar()){finalizar.disabled=true;estado.textContent='Finalizando dictado…';}
    else{finSolicitado=false;estado.textContent='El servicio ya terminó o no permite finalizar manualmente.';}
  });
  async function capturar(anexar){
    const id=++captura,anterior=anexar?texto.value.trim():'';
    finSolicitado=false;boton.disabled=true;
    if(continuar)continuar.disabled=true;
    if(!anexar)texto.value='';
    const web=Boolean(constructorWeb());
    estado.textContent=web?'Escuchando… Pulsa Finalizar dictado cuando termines.':'Escuchando… Di una frase de prueba.';
    if(cancelar&&web)cancelar.hidden=false;
    if(finalizar&&web){finalizar.hidden=false;finalizar.disabled=false;}
    try{
      const parte=await dictar({motor:"actual",modo:plataformaNativa()?"android":"web",continuacion:anexar});
      if(id!==captura)return;
      texto.value=[anterior,parte].filter(Boolean).join(' ');
      if(finalizar)finalizar.hidden=true;
      if(cancelar)cancelar.hidden=true;
      estado.textContent=web&&!finSolicitado?'El navegador terminó la escucha. Puedes continuar el dictado si falta texto.':'Texto reconocido. No se guardó ningún dato.';
      if(interpretarPrueba)await interpretarPrueba("voz");
    }catch(error){if(id===captura)estado.textContent=mensaje(error);}
    finally{
      if(id===captura){
        boton.disabled=false;
        if(cancelar)cancelar.hidden=true;
        if(finalizar)finalizar.hidden=true;
        if(continuar){continuar.disabled=false;continuar.hidden=!web||!texto.value.trim();}
      }
    }
  }
  boton.addEventListener('click',()=>capturar(false));
  if(continuar)continuar.addEventListener('click',()=>capturar(true));
})(window);
