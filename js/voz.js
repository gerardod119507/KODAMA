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

  function dictarWeb(Constructor) {
    return new Promise(function (resolve, reject) {
      const reconocimiento = new Constructor();
      let terminado = false;
      const resultados = [];
      function terminar(error) {
        if (terminado) return;
        terminado = true;
        cancelarWeb = null;
        reconocimiento.onresult = reconocimiento.onerror = reconocimiento.onnomatch = reconocimiento.onend = null;
        const texto = resultados.filter(Boolean).join(' ').trim();
        if (error || !texto) reject(new Error(error || 'sin_texto'));
        else resolve(texto);
      }
      reconocimiento.lang = 'es-BO';
      reconocimiento.continuous = false;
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
      reconocimiento.onerror = function (evento) { terminar(evento.error || 'error_web'); };
      reconocimiento.onnomatch = function () { terminar('sin_texto'); };
      reconocimiento.onend = function () { terminar(); };
      cancelarWeb = function () {
        terminar('aborted');
        try { reconocimiento.abort(); } catch (_) { /* ya terminó */ }
      };
      try { reconocimiento.start(); } catch (error) { terminar(error.name || 'error_web'); }
    });
  }

  async function dictar() {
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
  const relleno=new Set("agenda agendar agendame programa programar programame crea crear creame anota anotar anotame registra registrar registrame quiero quisiera necesito pon poner ponme reserva reservar tengo tendre tendria voy dar darle dictar dictarle hacer hacerle organizar organizarme planifica planificar planea una un el la las los al a de del con para alumno alumna estudiante estudiantes clase clases sesion le me mi que por favor hoy manana ayer anteayer pasado dia dias hora horas am pm tarde noche madrugada mediodia medianoche en este proximo es se llama nombre apellido apellidos seria sera correctos correcto bien listo ok si no gracias y pues bueno exactamente entonces realmente prueba agendemos sobre eso o minutos".split(" "));
  for(const x of dias.concat(meses))relleno.add(x);
  function tokens(t){return normal(t).replace(/[^a-z0-9\s]/g," ").split(/\s+/).filter(x=>x&&!relleno.has(x)&&!/^\d+$/.test(x)&&nums[x]===undefined);}
  const nombres=alumnos.map(a=>({...a,palabras:tokens(a.nombre)}));
  function fon(s){return s.replace(/qu(?=[ei])/g,"k").replace(/gu(?=[ei])/g,"g").replace(/c(?=[ei])/g,"s").replace(/c/g,"k").replace(/z/g,"s").replace(/v/g,"b").replace(/ll/g,"y").replace(/g(?=[ei])/g,"j").replace(/h/g,"").replace(/y$/,"i").replace(/nn/g,"n");}
  function distancia(a,b){let p=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const r=[i];for(let j=1;j<=b.length;j++)r[j]=Math.min(r[j-1]+1,p[j]+1,p[j-1]+Number(a[i-1]!==b[j-1]));p=r;}return p[b.length];}
  function calidad(a,b){if(a===b)return 4;if(Math.min(a.length,b.length)<4)return 0;const x=fon(a),y=fon(b);if(x===y)return 3;const max=Math.max(x.length,y.length),d=distancia(x,y);return d<=(max>=7?2:1)&&d/max<=0.3?2:0;}
  function puntuar(q,n){if(!q.length||q.length>n.length)return null;let mejor=0;function paso(i,usados,p){if(i===q.length){mejor=Math.max(mejor,p);return;}for(let j=0;j<n.length;j++){if(usados.includes(j))continue;const c=calidad(q[i],n[j]);if(c)paso(i+1,usados.concat(j),p+c);}}paso(0,[],0);return mejor?{p:mejor,exacto:mejor===4*q.length,completo:mejor===4*q.length&&q.length===n.length}:null;}
  function coincidencias(q,lista){let rs=lista.map(n=>({n,r:puntuar(q,n.palabras)})).filter(x=>x.r);if(!rs.length)return [];const exactas=rs.filter(x=>x.r.exacto);if(exactas.length)rs=exactas;else{const max=Math.max(...rs.map(x=>x.r.p));rs=rs.filter(x=>x.r.p>=max-1);}rs.sort((a,b)=>b.r.p-a.r.p||a.n.id.localeCompare(b.n.id));return rs.map(x=>({id:x.n.id,nombre:x.n.nombre,completo:x.r.completo}));}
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
    const nuevo=/\bclase\b/.test(t)&&(/\b(?:agenda|agendar|agendame|agendemos|programa|programar|programame|crea|crear|creame|anota|anotar|anotame|registra|registrar|registrame|quiero|quisiera|necesito|pon|ponme|poner|reserva|reservar|tengo|tendre|dar|darle|dictar|planifica|planificar)\b/.test(t)||/\bclase\s+(?:con|para|el|manana|hoy|a)\b/.test(t));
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
  return {turno,alumnos:alumnos.map(a=>({...a}))};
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
  function instalarPrueba(global,doc,texto,boton){
    let borrador=null, version=0, cuentaAnterior=null, firmaAnterior=null;
    const panel=doc.createElement("div");
    const aviso=doc.createElement("p");aviso.className="nota";aviso.textContent="Intérprete de voz — ALUMNOS REALES (solo web). Consulta tu registro con tu sesión de Kodama. Solo muestra una vista previa; no guarda clases ni modifica alumnos.";
    const catalogo=doc.createElement("p");catalogo.className="nota";catalogo.setAttribute("role","status");catalogo.textContent="Se consultarán los alumnos activos al interpretar una instrucción.";
    const probar=doc.createElement("button");probar.type="button";probar.textContent="Interpretar texto";
    const reiniciar=doc.createElement("button");reiniciar.type="button";reiniciar.className="secundario";reiniciar.textContent="Nueva prueba";
    const resultado=doc.createElement("p");resultado.setAttribute("role","status");resultado.style.whiteSpace="pre-line";
    const opciones=doc.createElement("div");panel.append(aviso,catalogo,probar,reiniciar,resultado,opciones);texto.insertAdjacentElement("afterend",panel);
    texto.readOnly=false;texto.placeholder="Agenda una clase con [nombre y apellido] mañana a las cuatro de la tarde";
    function limpiar(){
      version++;borrador=null;cuentaAnterior=null;firmaAnterior=null;texto.value="";resultado.textContent="";opciones.replaceChildren();probar.disabled=false;
      catalogo.textContent="Se consultarán los alumnos activos al interpretar una instrucción.";
    }
    async function procesar(){
      const entrada=texto.value.trim();if(!entrada)return;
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
        if(!alumnos.length){borrador=null;resultado.textContent="No hay alumnos activos en tu registro. No se guardó nada.";return;}
        const r=crearInterprete(alumnos).turno(entrada,borrador);
        borrador=r.borrador;
        resultado.textContent=(cambio?"El directorio cambió. Inicia una nueva instrucción si faltan datos.\n":"")+r.respuesta;
        for(const [i,a] of (r.candidatos||[]).entries()){
          const b=doc.createElement("button");b.type="button";b.className="secundario";b.textContent=(i+1)+". "+a.nombre;
          b.addEventListener("click",()=>{texto.value="opción "+(i+1);procesar();});opciones.append(b);
        }
      }catch(error){
        if(turno!==version)return;
        borrador=null;cuentaAnterior=null;firmaAnterior=null;
        catalogo.textContent=error.message==="sin_sesion"?"Inicia sesión en Configuración para consultar tus alumnos.":"No se pudo consultar el directorio. Comprueba tu sesión y conexión e inténtalo de nuevo.";
        resultado.textContent="No se guardó nada.";
      }finally{if(turno===version)probar.disabled=false;}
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
    disponible: function () { return Boolean(obtenerPlugin() || constructorWeb()); },
    cancelar: function () { if (cancelarWeb) cancelarWeb(); }
  };

  const doc = global.document;
  if (!doc) return;
  const boton = doc.getElementById('voz-probar');
  const estado = doc.getElementById('voz-estado');
  const texto = doc.getElementById('voz-texto');
  if (!boton || !estado || !texto) return;
  const cancelar = doc.getElementById('voz-cancelar');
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
  boton.addEventListener('click', async function () {
    boton.disabled = true;
    texto.value = '';
    estado.textContent = 'Escuchando… Di una frase de prueba.';
    if (cancelar && constructorWeb()) cancelar.hidden = false;
    try {
      texto.value = await dictar();
      estado.textContent = 'Texto reconocido. No se guardó ningún dato.';
      if (interpretarPrueba) await interpretarPrueba();
    } catch (error) {
      estado.textContent = mensaje(error);
    } finally {
      boton.disabled = false;
      if (cancelar) cancelar.hidden = true;
    }
  });
})(window);
