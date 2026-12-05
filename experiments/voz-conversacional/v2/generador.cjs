'use strict';

// Generador de frases con etiqueta conocida, al estilo del propietario
// (sección 4 del prompt de la ronda 3). Solo nombres ficticios.
// Cada frase sale como {texto, tokens, etiquetas, catalogo, patron}.

const {tokenizar} = require('./etiquetador.cjs');

const NOMBRES = ['Ana', 'Teo', 'Sara', 'Eli', 'Luz', 'Noé', 'Inés', 'Ivo', 'Celia', 'Iván', 'Lía', 'Bruno',
  'Mara', 'Dante', 'Olga', 'Rubén', 'Nora', 'Félix', 'Gala', 'Hugo', 'Irene', 'Joel', 'Lola', 'Marco',
  'Nadia', 'Óscar', 'Paula', 'Raúl', 'Sofía', 'Tomás', 'Vera', 'Yago', 'Zoe', 'Abril', 'Bela', 'Ciro'];
const APELLIDOS = ['Brezal', 'Albor', 'Retal', 'Vardal', 'Serrano', 'Astera', 'Verdela', 'Ladera', 'Galván',
  'Doria', 'Ruiz', 'Quintal', 'Morenal', 'Pradera', 'Solano', 'Robledal', 'Cendal', 'Montoya', 'Ferrán',
  'Lorca', 'Navel', 'Ortal', 'Peñal', 'Rival', 'Sauce', 'Tejada', 'Umbral', 'Valdivia', 'Zarzal', 'Arenal'];
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre',
  'octubre', 'noviembre', 'diciembre'];
const NUM = ['una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce'];

function crearAzar(semilla) {
  let s = semilla >>> 0;
  const r = () => ((s = (s + 0x6D2B79F5) >>> 0, t => {
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  })(s));
  const azar = {
    r, uno: a => a[Math.floor(r() * a.length)], si: (p = 0.5) => r() < p,
    entero: (a, b) => a + Math.floor(r() * (b - a + 1)),
  };
  return azar;
}

// Una pieza: texto con una etiqueta (o null = O).
const P = (texto, etiqueta = null) => ({texto, etiqueta});

function armar(piezas) {
  const tokens = [], etiquetas = [];
  let texto = '';
  for (const p of piezas.flat(Infinity).filter(Boolean)) {
    if (!p.texto) continue;
    const base = texto ? texto.length + 1 : 0;
    texto += (texto ? ' ' : '') + p.texto;
    tokenizar(p.texto).forEach((t, i) => {
      tokens.push({...t, inicio: t.inicio + base, fin: t.fin + base});
      etiquetas.push(p.etiqueta ? (i === 0 ? 'B-' : 'I-') + p.etiqueta : 'O');
    });
  }
  return {texto, tokens, etiquetas};
}

function crearGenerador(semilla = 1, {nombres = NOMBRES, apellidos = APELLIDOS} = {}) {
  const a = crearAzar(semilla);

  function catalogo() {
    const lista = [];
    const n = a.entero(3, 7);
    while (lista.length < n) {
      const nombre = a.uno(nombres) + ' ' + a.uno(apellidos);
      if (!lista.some(x => x.nombre === nombre)) lista.push({id: 'g' + lista.length, nombre});
    }
    return lista;
  }

  // Cómo se dice un alumno: completo, solo nombre, apellido mal oído, sin mayúsculas.
  function malOido(p) {
    const v = a.uno(['ia', 'e', 'o', 'es', 'ria']);
    return a.si() ? p.slice(0, -1) + v : p.slice(0, -2) + (a.si() ? 'ntre' : 'ndria');
  }
  function alumno(cat) {
    const elegido = a.uno(cat);
    let [nombre, apellido] = elegido.nombre.split(' ');
    const forma = a.r();
    let texto = forma < 0.45 ? nombre + ' ' + apellido : forma < 0.7 ? nombre :
      forma < 0.85 ? nombre + ' ' + malOido(apellido.toLowerCase()) : nombre + ' ' + apellido.toLowerCase();
    if (a.si(0.15)) texto = texto.toLowerCase();
    return {pieza: P(texto, 'ALUMNO'), id: elegido.id};
  }
  function alumnoNuevo() {
    const base = a.uno(['un alumno nuevo', 'una alumna nueva', 'un estudiante nuevo', 'una estudiante nueva',
      'un nuevo alumno', 'una nueva alumna']);
    const extra = a.si(0.3) ? ' ' + a.uno(['no me dijo su nombre', 'que no me dijo su nombre',
      'todavía no sé su nombre', 'no me pasaron su nombre']) : '';
    return P(base + extra, 'ALUMNO_NUEVO');
  }
  const verbo = () => P(a.uno(['programa', 'programemos', 'programamos', 'pongamos', 'dame', 'pon', 'quiero',
    'agenda', 'agendemos', 'reserva', 'anota', 'tenemos', 'prepara', 'crea', 'ponle', 'necesito', 'agéndame',
    'programa', 'pongamos']), 'VERBO');
  const relleno = () => P(a.uno(['y nada más', 'nada más', 'por favor', 'por ahora', 'eso sería todo',
    'o sea', 'digamos', 'todos', 'nada más por ahora', 'gracias', 'eso nomás', 'y con eso terminamos',
    'eso es todo']), 'RELLENO');
  const conector = () => P(a.uno(['luego', 'y luego', 'y por último', 'después', 'y después', 'además',
    'y también', 'y finalmente', 'otra vez']), 'CONECTOR');
  const clase = () => P(a.uno(['una clase', 'una clase', 'clase', 'clases', 'una sesión']));
  const para = () => P(a.uno(['para', 'para', 'con', 'de', 'para el alumno', 'para la alumna']));

  const numHora = (desde = 1, hasta = 12) => {
    const h = a.entero(desde, hasta);
    const r = a.r();
    if (r < 0.55) return String(h);
    if (r < 0.75) return NUM[h - 1];
    if (r < 0.88) return h + ':' + a.uno(['00', '30', '15', '45']);
    return h + ' y ' + a.uno(['media', 'cuarto']);
  };
  const periodo = () => P(a.uno(['de la tarde', 'de la tarde', 'de la noche', 'de la mañana', 'del mediodía',
    'pm', 'am', 'por la tarde', 'en la noche']), 'PERIODO');
  const conPeriodo = (p = 0.7) => (a.si(p) ? periodo() : null);

  // Horarios: una hora suelta o un rango, con sus formas habituales.
  function horario(forzarRango = false) {
    const r = a.r();
    if (!forzarRango && r < 0.3) {
      return [P('a las ' + numHora(), 'HORA'), conPeriodo()];
    }
    const forma = a.entero(0, 9);
    const per = conPeriodo(0.75);
    switch (forma) {
      case 0: return [P('de', 'RANGO'), P(numHora(), 'HORA'), P('a', 'RANGO'), P(numHora(), 'HORA'), per];
      case 1: return [P('desde', 'RANGO'), P('las ' + numHora(), 'HORA'), conPeriodo(0.4), P('hasta', 'RANGO'),
        P('las ' + numHora(), 'HORA'), per];
      case 2: return [P('a las ' + numHora(), 'HORA'), conPeriodo(0.5),
        P(a.uno(['va a terminar', 'termina', 'terminará', 'hasta', 'va a durar hasta', 'y termina']), 'RANGO'),
        P((a.si() ? 'a ' : '') + 'las ' + numHora(), 'HORA'), per];
      case 3: return [P(a.uno(['va a durar desde', 'durará desde', 'desde']), 'RANGO'),
        P('las ' + numHora(), 'HORA'), P('hasta', 'RANGO'), P('las ' + numHora(), 'HORA'), per];
      case 4: return [P('a las ' + numHora(), 'HORA'), per, duracion()];
      case 5: return [P('a las ' + numHora(), 'HORA'), P('de', 'RANGO'), P(numHora(), 'HORA'), P('a', 'RANGO'),
        P(numHora(), 'HORA'), per];
      case 6: return [P('a las ' + numHora(), 'HORA'), periodo(), P(numHora(), 'HORA'), periodo()];
      case 7: return [P('de', 'RANGO'), P(numHora(), 'HORA'), conPeriodo(0.3), P('a', 'RANGO'),
        P(numHora(), 'HORA'), per];
      case 8: return [P('de', 'RANGO'), P((a.si() ? 'las ' : '') + numHora(), 'HORA'), conPeriodo(0.5), P('hasta', 'RANGO'),
        P('las ' + numHora(), 'HORA'), per];
      default: return [P('de', 'RANGO'), P('las ' + numHora(), 'HORA'), periodo(), P('a', 'RANGO'),
        P('las ' + numHora(), 'HORA'), periodo()];
    }
  }
  const duracion = () => P(a.uno(['durará una hora', 'durará una hora la clase', 'dura dos horas',
    'por una hora', 'una hora y media', 'que duran dos horas', 'de dos horas', 'va a durar una hora',
    'durante hora y media', 'por 90 minutos', 'de 45 minutos', 'por veinte minutos', 'por media hora',
    'de una hora cada una', 'por una hora cada una', 'durante una hora']), 'DURACION');

  const dia = () => a.uno(DIAS);
  function fechaDia() {
    const r = a.r();
    if (r < 0.35) return [P(a.uno(['el', 'el día', 'para el día', 'este', 'para el'])), P(dia(), 'DIA')];
    if (r < 0.5) return [P('el día'), P(dia(), 'DIA'), P(a.uno(['de la siguiente semana', 'de la próxima semana',
      'de esta semana', 'que viene']), 'RELATIVO')];
    if (r < 0.62) return [P(a.uno(['el', 'para el'])), P(a.uno(['siguiente', 'próximo']), 'RELATIVO'), P(dia(), 'DIA')];
    if (r < 0.74) return [P(a.uno(['para', 'el día de', ''])), P(a.uno(['mañana', 'hoy', 'pasado mañana']), 'RELATIVO')];
    if (r < 0.9) return fechaConcreta();
    return [P('el'), P(dia(), 'DIA'), P(String(a.entero(1, 28)), 'FECHA')];
  }
  function fechaConcreta(conAnio = 0.15) {
    const d = a.si(0.15) ? 'primero' : String(a.entero(1, 31));
    const anio = a.si(conAnio) ? P(a.uno(['del', 'de']) + ' ' + a.uno(['2026', '2027', '2025', '1994']), 'ANIO') : null;
    return [P(a.uno(['el', 'para el', ''])), P(d + ' de', 'FECHA'), P(a.uno(MESES), 'MES'), anio];
  }
  function anioSuelto() {
    const anio = a.uno(['1994', '2025', '2027', '2028']);
    return [P(a.uno(['para', 'en', ''])), a.si(0.3) ? [P('el'), P('año ' + anio, 'ANIO')] : P(anio, 'ANIO'),
      P('el'), P(String(a.entero(1, 28)) + ' de', 'FECHA'), P(a.uno(MESES), 'MES')];
  }
  function anioPrimero() {
    return [P('para el'), P('año ' + a.uno(['2027', '2026', '1994', '2028']), 'ANIO'),
      P(String(a.entero(1, 28)) + ' de', 'FECHA'), P(a.uno(MESES), 'MES')];
  }
  function festivo() {
    const f = a.uno(['navidad', 'nochebuena', 'año nuevo']);
    if (a.si(0.4)) return [P(a.uno(['un día antes de', 'un día después de', 'el día antes de']) + ' ' + f, 'FESTIVO')];
    return [P(a.uno(['para', 'en', 'el día de'])), P(f, 'FESTIVO')];
  }
  function listaDias(n = a.entero(2, 3)) {
    const ds = [...new Set(Array.from({length: n}, dia))];
    const out = [];
    ds.forEach((d, i) => {
      if (i && i === ds.length - 1 && a.si(0.7)) out.push(P('y'));
      out.push(P(d, 'DIA'));
    });
    return out;
  }
  function alcanceMes() {
    const m = a.uno(['diciembre', 'enero', 'noviembre', 'febrero']);
    switch (a.entero(0, 9)) {
      case 0: return [P(a.uno(['todo el mes de', 'durante todo el mes de', 'por el mes de', 'durante el mes de',
        'en todo']), 'REPETICION'), P(m, 'MES')];
      case 1: return a.si() ? [P(a.uno(['para', 'en', 'por'])), P(m, 'MES')] :
        [P(a.uno(['para el mes de', 'solo para el mes de', 'en el mes de', 'el mes de']), 'REPETICION'), P(m, 'MES')];
      case 2: return a.si() ? [P('del', 'REPETICION'), P(String(a.entero(1, 10)), 'FECHA'), P('al', 'REPETICION'),
        P(String(a.entero(15, 31)) + ' de', 'FECHA'), P(m, 'MES')] :
        [P('del', 'REPETICION'), P(String(a.entero(1, 10)) + ' de', 'FECHA'), P(m, 'MES'), P('al', 'REPETICION'),
          P(String(a.entero(15, 31)) + ' de', 'FECHA'), P(a.si(0.8) ? m : a.uno(MESES), 'MES')];
      case 3: return a.si() ? [P('desde el', 'REPETICION'), P(String(a.entero(1, 10)), 'FECHA'), P('hasta el', 'REPETICION'),
        P(String(a.entero(15, 31)), 'FECHA'), a.si() ? [P('de'), P(m, 'MES')] : null] :
        [P(a.uno(['desde el', 'desde']), 'REPETICION'), P(String(a.entero(1, 10)) + ' de', 'FECHA'), P(m, 'MES'),
          P(a.uno(['hasta el', 'hasta']), 'REPETICION'), P(String(a.entero(15, 31)) + ' de', 'FECHA'), P(m, 'MES')];
      case 4: return [P(a.uno(['durante todo', 'todo', 'para', 'en']), a.si() ? 'REPETICION' : null),
        P(a.uno(['este mes', 'el mes que viene', 'el próximo mes']), 'RELATIVO')];
      case 5: return [P(a.uno(['hasta que sea', 'hasta que arranque', 'hasta que empiece', 'hasta']), 'REPETICION'), P(m, 'MES')];
      case 6: return [P(a.uno(['por dos semanas seguidas', 'por tres semanas', 'durante dos semanas',
        'por 4 semanas', 'y así por dos semanas seguidas']), 'REPETICION')];
      case 7: return [P(a.uno(['esta semana la siguiente y la subsiguiente', 'esta semana y la siguiente',
        'las próximas dos semanas', 'esta semana y las siguientes']), 'RELATIVO')];
      case 8: return [P('del mes de', 'REPETICION'), P(m, 'MES'), P('y'), P(a.uno(['enero', 'febrero']), 'MES')];
      default: return [P(a.uno(['en', 'para', 'en diciembre por', 'por'])), P(m, 'MES')];
    }
  }
  const repeticionDia = () => [P(a.uno(['los', 'todos los', 'cada', 'los días']), 'REPETICION'), P(dia(), 'DIA')];

  // Patrones de frase.
  const patrones = {
    simple(cat) {
      const al = a.si(0.9) ? alumno(cat).pieza : alumnoNuevo();
      const quien = [a.si(0.85) ? para() : null, al];
      const cuando = a.si(0.1) ? festivo() : a.si(0.1) ? (a.si() ? anioPrimero() : anioSuelto()) : fechaDia();
      const piezas = [quien, cuando, horario()];
      const orden = a.entero(0, 3);
      const cuerpo = orden === 0 ? [piezas[0], piezas[1], piezas[2]] : orden === 1 ? [piezas[1], piezas[0], piezas[2]] :
        orden === 2 ? [piezas[1], piezas[2], piezas[0]] : [piezas[2], piezas[1], piezas[0]];
      const inicio = a.si(0.12) ? [P(a.uno(['mañana', 'pasado mañana', 'hoy']), 'RELATIVO'), verbo(), clase()] : [verbo(), clase()];
      return [inicio, cuerpo, a.si(0.3) ? relleno() : null];
    },
    cadena(cat) {
      const n = a.entero(2, 5);
      const partes = [verbo(), a.si(0.25) ? P(a.uno([NUM[n - 1] + ' clases', n + ' clases']), 'CANTIDAD') : clase()];
      const ordinal = a.si(0.25);
      for (let i = 0; i < n; i++) {
        if (ordinal) partes.push(P(i === 0 ? a.uno(['una', 'la primera']) : i === n - 1 && a.si() ? 'y la última' :
          a.uno(['otra', 'la segunda', 'la siguiente'])));
        else if (i && a.si(0.6)) partes.push(conector(), a.si(0.5) ? P(a.uno(['tenemos una clase', 'una clase', 'tenemos clase'])) : null);
        else if (i && a.si()) partes.push(P('y'));
        const al = a.si(0.9) ? alumno(cat).pieza : alumnoNuevo();
        const cuando = a.si(0.75) ? [P(a.uno(['el día', 'el', ''])), P(dia(), 'DIA')] : null;
        const sinPara = a.si(0.25) ? null : para();
        partes.push(a.si() ? [cuando, horario(), sinPara, al] : [sinPara, al, cuando, horario()]);
      }
      return [partes, a.si(0.3) ? relleno() : null];
    },
    repeticion(cat) {
      const al = [P('para'), alumno(cat).pieza];
      const dias = a.si(0.5) ? [repeticionDia(), horario(true), a.si(0.6) ? [P('y'), repeticionDia(), horario(true)] : null] :
        [P(a.uno(['los', 'los días', 'cada', 'todos los']), 'REPETICION'), listaDias(), horario(true)];
      const alcance = alcanceMes();
      const orden = a.entero(0, 3);
      const cuerpo = orden === 0 ? [al, dias, alcance] : orden === 1 ? [alcance, al, dias] :
        orden === 2 ? [al, alcance, dias] : [al, P(a.uno(['cada', 'los', 'todos los']), 'REPETICION'), listaDias(),
          P(a.uno(['durante', 'por']) + ' ' + a.uno(['dos', 'tres', '4', 'cinco']) + ' semanas', 'REPETICION'), horario(true)];
      return [verbo(), P(a.uno(['clases', 'una clase', 'las clases'])), cuerpo, a.si(0.25) ? relleno() : null];
    },
    mismo(cat) {
      const d = dia();
      const primero = [P('el'), P(d, 'DIA'), horario(true), para(), alumno(cat).pieza];
      const marca = a.r();
      const segundo = marca < 0.4 ? [P('y el'), P('mismo', 'MISMO'), P(d, 'DIA'), horario(true), para(), alumno(cat).pieza] :
        marca < 0.7 ? [P('y el'), P(dia(), 'DIA'), horario(true), P(a.uno(['también', 'igual']), 'MISMO')] :
        [P('y'), para(), alumno(cat).pieza, P(a.uno(['a la misma hora', 'el mismo día', 'igual']), 'MISMO')];
      return [verbo(), clase(), primero, segundo];
    },
    cantidad(cat) {
      const n = a.entero(2, 3);
      const cuantas = P(a.uno(['dos clases', 'tres clases', NUM[n - 1] + ' clases', n + ' clases']), 'CANTIDAD');
      const partes = [verbo()];
      if (a.si(0.7)) {
        partes.push(cuantas);
        for (let i = 0; i < n; i++) partes.push(P(i ? 'otra para' : 'una para'), alumno(cat).pieza);
      } else {
        partes.push(para(), alumno(cat).pieza, a.si() ? [P('y'), alumno(cat).pieza] : null, cuantas);
      }
      partes.push(P('el día'), listaDias(n), a.si(0.2) ? P(a.uno(['ambas', 'ambos', 'para los dos', 'las dos'])) : null);
      partes.push(horario(), a.si(0.3) ? [P('y'), horario()] : null);
      if (a.si(0.3)) partes.push(P(a.uno(['en total 12 clases', 'en total deben ser seis clases', 'son 4 en total']), 'CANTIDAD'));
      return partes;
    },
    siguientes(cat) {
      if (a.si(0.35)) {
        const d = dia();
        return [verbo(), a.si() ? P(a.uno(['dos clases', '2 clases']), 'CANTIDAD') : clase(), para(), alumno(cat).pieza,
          P(a.uno(['este', 'el'])), P(d, 'DIA'), horario(), P('y el'), P(a.uno(['siguiente', 'próximo']), 'RELATIVO'),
          P(d, 'DIA'), horario()];
      }
      const [d1, d2] = [dia(), dia()];
      const sig = () => P(a.uno(['siguiente', 'próximo']), 'RELATIVO');
      return [verbo(), clase(), para(), alumno(cat).pieza, P('el'), sig(), P(d1, 'DIA'), P('y el'), sig(), P(d2, 'DIA'),
        P('el'), P(d1, 'DIA'), horario(), P('y el'), P(d2, 'DIA'), horario(),
        a.si(0.7) ? P(a.uno(['y así por dos semanas seguidas', 'por tres semanas', 'y así por dos semanas',
          'durante dos semanas']), 'REPETICION') : null];
    },
    grupos(cat) {
      const grupo = () => [P(a.uno(['dos', 'tres', 'cuatro', '3', '4']) + ' clases', 'CANTIDAD'), para(), alumno(cat).pieza,
        repeticionDia(), horario(true)];
      return [verbo(), grupo(), P(a.uno(['y luego', 'y también', 'después']), 'CONECTOR'), a.si() ? verbo() : null, grupo()];
    },
    alcances(cat) {
      const m = a.uno(['diciembre', 'enero', 'febrero']);
      const mes = [P(a.uno(['del mes de', 'de']), 'REPETICION'), P(m, 'MES')];
      const rango = [P(a.uno(['desde el', 'del']), 'REPETICION'), P(String(a.entero(1, 10)) + ' de', 'FECHA'), P(m, 'MES'),
        P(a.uno(['hasta el', 'al']), 'REPETICION'), P(String(a.entero(15, 31)) + ' de', 'FECHA'), P(m, 'MES')];
      return [verbo(), clase(), P(a.uno(['para todos los', 'todos los', 'los']), 'REPETICION'), P(dia().replace(/o$/, 'os'), 'DIA'), mes, rango,
        para(), alumno(cat).pieza, horario(true)];
    },
    reparto(cat) {
      const als = [alumno(cat).pieza, alumno(cat).pieza, alumno(cat).pieza];
      return [verbo(), clase(), P('para el día'), listaDias(3), P('para'), als[0], P('para'), als[1],
        P('y para'), als[2], horario(true)];
    },
  };
  const pesos = [['simple', 30], ['cadena', 22], ['repeticion', 18], ['mismo', 9], ['cantidad', 6], ['reparto', 6],
    ['siguientes', 7], ['grupos', 4], ['alcances', 4]];
  const suma = pesos.reduce((t, [, p]) => t + p, 0);

  function frase(patron) {
    const cat = catalogo();
    if (!patron) {
      let x = a.r() * suma;
      patron = pesos.find(([, p]) => (x -= p) < 0)[0];
    }
    return {...armar(patrones[patron](cat)), catalogo: cat, patron};
  }
  return {frase, patrones: Object.keys(patrones)};
}

function generar(n, semilla, opciones) {
  const g = crearGenerador(semilla, opciones);
  return Array.from({length: n}, () => g.frase());
}

module.exports = {crearGenerador, generar, armar, NOMBRES, APELLIDOS};
