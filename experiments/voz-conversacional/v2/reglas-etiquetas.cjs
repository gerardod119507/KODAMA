'use strict';

// Etiquetado automático con reglas, solo para entrenar (nunca va al celular).
// Sirve para sumar las frases de los corpus existentes al entrenamiento con
// las mismas convenciones del generador. Se revisa por muestreo.

const {tokenizar, sinTildes} = require('./etiquetador.cjs');
const {buscarAlumnos} = require('./alumnos.cjs');

const N = '(?:\\d{1,2}(?::\\d{2})?|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)(?: y (?:media|cuarto))?';
const DIA = '(?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?)';
const MES = '(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)';
const CANT = '(?:dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|\\d{1,3})';

// [expresión, etiquetas por grupo]: cada grupo con nombre g1..gN recibe la etiqueta.
const REGLAS = [
  [`(?<g1>(?:un dia (?:antes|despues) de |el dia antes de )?(?:navidad|nochebuena|ano nuevo))`, ['FESTIVO']],
  [`(?<g1>ano (?:19|20)\\d\\d)`, ['ANIO']],
  [`(?<g1>(?:del |de )?(?:19|20)\\d\\d)`, ['ANIO']],
  [`(?<g1>(?:y asi )?(?:por|durante) (?:${CANT}|unas?) semanas?(?: seguidas)?)`, ['REPETICION']],
  [`(?<g1>(?:que )?(?:durara|dura|duran|va a durar|por|de|durante|con duracion de)?\\s?(?:una|dos|tres|media|\\d{1,3}|hora y media)(?: hora| horas| minutos)(?: y media)?(?: la clase)?)`, ['DURACION']],
  [`(?<g1>(?:durante )?todo el mes de|por el mes de|durante el mes de|del mes de|en todo el mes de|(?:solo )?para el mes de|en el mes de|el mes de|hasta que (?:sea|arranque|empiece)|hasta fin de|hasta el fin de)`, ['REPETICION']],
  [`(?<g1>todos los|los dias|cada|los)(?= ${DIA})`, ['REPETICION']],
  [`(?<g1>del) (?<g2>\\d{1,2}) (?<g3>al) (?<g4>\\d{1,2} de)(?= ${MES})`, ['REPETICION', 'FECHA', 'REPETICION', 'FECHA']],
  [`(?<g1>desde el) (?<g2>\\d{1,2}(?: de)?) (?<g3>hasta el) (?<g4>\\d{1,2})`, ['REPETICION', 'FECHA', 'REPETICION', 'FECHA']],
  [`(?<g1>del|desde el|desde) (?<g2>\\d{1,2} de) (?<g3>${MES}) (?<g4>al|hasta el|hasta) (?<g5>\\d{1,2} de)(?= ${MES})`, ['REPETICION', 'FECHA', 'MES', 'REPETICION', 'FECHA']],
  [`(?<g1>de la (?:siguiente|proxima) semana|que viene|el mes que viene|el proximo mes|este mes|esta semana y las siguientes|esta semana(?: la siguiente| y la siguiente)?(?: y? ?la subsiguiente)?|las proximas \\w+ semanas|pasado manana|hoy)`, ['RELATIVO']],
  [`(?<g1>siguiente|proximo|proxima)(?= ${DIA})`, ['RELATIVO']],
  [`(?<g1>(?:de la|por la|en la) (?:manana|tarde|noche)|del mediodia|\\bam|\\bpm)`, ['PERIODO']],
  [`(?<g1>manana)`, ['RELATIVO']],
  [`(?<g1>a la misma hora|el mismo dia|tambien|igual|mismo|misma)(?! hora)`, ['MISMO']],
  [`(?<g1>de|desde) (?<g2>(?:las? )?${N})(?<g3>(?: de la (?:manana|tarde|noche)| am| pm)?) (?<g4>a|hasta) (?<g5>(?:las? )?${N})`, ['RANGO', 'HORA', 'PERIODO', 'RANGO', 'HORA']],
  [`(?<g1>(?:por|durante|de) (?:media hora|una hora|veinte minutos|\\d{1,3} minutos)(?: cada una)?)`, ['DURACION']],
  [`(?<g1>va a terminar|terminara|termina|va a durar desde|durara desde|va a durar hasta|hasta) (?<g2>(?:a )?las? ${N})`, ['RANGO', 'HORA']],
  [`(?<g1>a las? ${N})`, ['HORA']],
  [`(?<g1>\\d{1,2} de|primero de)(?= ${MES})`, ['FECHA']],
  [`(?<=${DIA} )(?<g1>\\d{1,2})`, ['FECHA']],
  [`(?<g1>${MES})`, ['MES']],
  [`(?<g1>${DIA})`, ['DIA']],
  [`(?<g1>en total (?:deben ser |son )?${CANT}(?: clases)?|${CANT} clases(?: en total)?|${CANT} en total)`, ['CANTIDAD']],
  [`(?<g1>y por ultimo|y finalmente|y luego|luego|y despues|despues|ademas|otra vez|y tambien)`, ['CONECTOR']],
  [`(?<g1>y nada mas|nada mas(?: por ahora)?|eso nomas|nomas|y con eso terminamos|con eso terminamos|eso es todo|por favor|por ahora|o sea|digamos|eso seria todo|gracias|todos$)`, ['RELLENO']],
  [`^(?<g1>programa|programemos|programamos|pongamos|dame|pon|quiero|agenda|agendemos|agendame|reserva|anota|tenemos|prepara|crea|necesito|ponme)`, ['VERBO']],
];

function etiquetarConReglas(texto, catalogo = []) {
  const tokens = tokenizar(texto);
  const etiquetas = tokens.map(() => 'O');
  const ocupado = tokens.map(() => false);
  // Texto sin tildes con las palabras separadas por un espacio, y el mapa de vuelta.
  let plano = '';
  const desde = [];
  tokens.forEach((t, i) => {
    if (i) plano += ' ';
    desde.push(plano.length);
    plano += sinTildes(t.texto);
  });
  const indice = pos => desde.findIndex((d, i) => pos >= d && pos < d + sinTildes(tokens[i].texto).length);
  const marcar = (a, b, etiqueta) => {
    const i0 = indice(a), i1 = indice(b - 1);
    if (i0 < 0 || i1 < 0) return false;
    for (let i = i0; i <= i1; i++) if (ocupado[i]) return false;
    for (let i = i0; i <= i1; i++) {
      etiquetas[i] = (i === i0 ? 'B-' : 'I-') + etiqueta;
      ocupado[i] = true;
    }
    return true;
  };
  // Alumnos: los que el buscador actual reconoce (por el texto original).
  for (const m of buscarAlumnos(texto, catalogo, [])) {
    if (m.colectivo) continue;
    if (!m.alumnoNuevo && !(m.exacto || m.candidatos[0]?.puntaje >= 0.5)) continue;
    let i0 = tokens.findIndex(t => t.inicio >= m.posicion[0]);
    if (m.alumnoNuevo && i0 > 0 && /^(?:un|una|el|la|al)$/i.test(tokens[i0 - 1].texto)) i0--;
    let i1 = tokens.findLastIndex(t => t.fin <= m.posicion[1]);
    if (i0 < 0 || i1 < i0) continue;
    if (m.alumnoNuevo) {
      const resto = sinTildes(texto.slice(tokens[i1].fin)).match(/^\s*(?:que\s+)?(?:todavia\s+|aun\s+)?no\s+(?:me\s+)?(?:dijo|se|paso|pasaron)\s+su\s+nombre/);
      if (resto) i1 = tokens.findLastIndex(t => t.fin <= tokens[i1].fin + resto[0].length);
    }
    for (let i = i0; i <= i1; i++) {
      etiquetas[i] = (i === i0 ? 'B-' : 'I-') + (m.alumnoNuevo ? 'ALUMNO_NUEVO' : 'ALUMNO');
      ocupado[i] = true;
    }
  }
  for (const [expresion, nombres] of REGLAS) {
    const re = new RegExp('\\b' + expresion + '\\b', 'g');
    for (const m of plano.matchAll(re)) {
      nombres.forEach((etiqueta, k) => {
        const g = m.groups['g' + (k + 1)];
        if (!g) return;
        const inicioGrupo = m.index + m[0].indexOf(g, k ? m[0].indexOf(m.groups['g' + k]) + m.groups['g' + k].length : 0);
        marcar(inicioGrupo, inicioGrupo + g.length, etiqueta);
      });
    }
  }
  return {texto, tokens, etiquetas};
}

module.exports = {etiquetarConReglas};
