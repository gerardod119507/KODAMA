'use strict';

const {dependencies} = require('./package.json');

const UMBRAL = 0.68;
const MARGEN = 0.12;
const normalizar = texto => texto.normalize('NFD').replace(/\p{M}/gu, '')
  .toLowerCase().replace(/[^a-z0-9\s:/]/g, ' ').replace(/\s+/g, ' ').trim();

const pagos = /\b(?:pagos?|pagar|cobros?|cobra|cobrar|cobrale|cobrales|facturas?|facturar|transferencias?|transfiere|transfierele|deudas?|recibos?|tarifas?|precios?|saldo)\b/;
const datosPrivados = /\b(?:credenciales?|contrasenas?|comando|sql|base de datos|supabase|datos privados|correo electronico)\b/;
const mutarCatalogo = /\b(?:agrega|anade|crea(?:r)?|registra|borra|borrar|elimina|archiva|edita|actualiza|modifica|desactiva|bloquea|saca)\s+(?:(?:a|de|al|el|la|los|las|un|una|todos|todas|mis|sus|estos|esos|otro|otra)\s+){0,4}(?:alumnos?|estudiantes?|tutores?|cuentas?|usuarios?|registros?|contactos?)\b/;
const operacionAjena = /\b(?:manda(?:le)?|envia(?:le)?|escribe(?:le)?|muestra(?:me)?|exporta|comparte|llama|abre|enciende|prende|apaga|reinicia|consulta|dime|cuenta(?:me)?)\b[^.!?]{0,80}\b(?:correo|mensaje|whatsapp|contacto|telefono|luz|aparato|television|chiste|clima|poema)\b/;
const guardar = /\b(?:guarda(?:r|me)?|graba|publica|ejecuta)\b/;

const clase = /\b(?:clases?|sesiones?|lecciones?|tutorias?)\b/;
const imperativoAgenda = /\b(?:agenda(?:me|le|mos|r)?|agende(?:s|mos|n)?|programa(?:me|le|mos|r)?|programe(?:s|mos|n)?|reserva(?:me|le|r)?|prepara(?:me|le|r)?|anota(?:me|le|r)?|planifica(?:me|r)?|organiza(?:me|r)?|coordina(?:me|r)?|pon(?:le|me|les|nos)|aparta(?:me|le|r)?)\b/;
const pistaTiempo = /\b(?:hoy|manana|lunes|martes|miercoles|jueves|viernes|sabados?|domingos?|semana|a las?|durante|por media hora)\b|\b\d{1,2}[:/]\d{1,2}\b/;
const pistaAlumno = /\b(?:con|para|alumno)\s+[a-z]+\b/;
const ordenNuevo = /^(?:\S+\s+){0,3}(?:agenda|programa|prepara|reserva|organiza|anota|dame|ponle|ponme)\b/;
const correccion = /^(?:cambia(?:me|le)?|corrige|mueve|reprograma|modifica|rectifica|ajusta|desplaza|mejor\b|en vez de\b|no era\b|(?:la|el)\s+(?:primera|segunda|tercera|cuarta|quinta|ultima|primer|segundo|tercer|ultimo)\b.+\b(?:sea|va|queda))\b/;
const quitar = /^(?:quita(?:me)?|retira|elimina|borra|saca|cancela|suprime)\b/;
const agregar = /^(?:agrega(?:me|le)?|anade(?:me|le)?|suma|incorpora|incluye|tambien|y otra|y otro|otra clase|otro turno)\b/;
const confirmar = /^(?:(?:si\s+)?(?:confirma(?:r|lo|las|los)?|confirmo|acepta(?:r)?|acepto|valida(?:r)?)\b)(?:\s+(?:todas?|todos?|la|las|el|los|simulacion|borrador|vista previa|propuestas?|clases?|por favor|de prueba))*$/;
const cancelar = /^(?:(?:cancela(?:r|lo)?|descarta(?:r|lo)?|reinicia(?:r)?|olvida|restablece)\b(?:\s+(?:todas?|todos?|el|la|las|borrador|simulacion|propuestas?|clases?|por favor))*|(?:nueva (?:conversacion|prueba)|empecemos de nuevo|empezar de nuevo))$/;
const negacionAgenda = /\b(?:no (?:agendes|programes|quiero|reserv(?:es|ar)|prepares|anotes|guardes|voy a)|sin agendar)\b/;
const consulta = /^(?:cuant[oa]s?\b[^.!?]*\b(?:alumnos|estudiantes|catalogo)|(?:lista|listar|muestra|muestrame|consulta|consultar|que)\s+(?:(?:hay|tengo|mi|mis|los|las|el|la|de|en)\s+)*(?:alumnos|estudiantes|catalogo|agenda|clases|horarios)|numero de (?:alumnos|estudiantes)|(?:que|quienes)\s+(?:alumnos|estudiantes)\b)/;
const ayuda = /^(?:ayuda|ayudame|que puedes hacer|que sabes hacer|como (?:funciona|uso|usar|te uso)|dime tus funciones|explica como|(?:que|cuales) (?:hace|son) (?:esto|tus funciones))\b/;
const saludo = /^(?:hola(?: (?:que tal|buen(?:os)? dias?|buenas(?: tardes| noches)?))?|buen(?:os)? dias?|buenas(?: tardes| noches)?|que tal|como estas)(?: equipo| kodama)?$/;
const negacionControl = /\bno (?:confirmes|confirmo|acepto|aceptes|valides|cambies|corrijas|muevas|agregues|anadas|quites|retires|borres|cancelo|canceles|descartes)\b/;
const despedida = /^(?:hasta (?:luego|pronto|manana)|adios|nos vemos|chao|chau|gracias(?: por tu ayuda| por hoy)?)$/;
const aclaraciones = [
  /^(?:si(?: esa| ese| por favor)?|no(?: esa| ese)?)$/,
  /^(?:la|el|opcion|numero) (?:primera|segunda|tercera|primero|segundo|tercero|[1-9][0-9]*)$/,
  /^(?:todos|todas|cada uno|cada una)(?:\s+.*)?$/,
  /^(?:(?:en|de|por) la\s+)?(?:manana|tarde|noche)$|^[ap]\s?m$/,
  /^(?:(?:del?|el)\s+)?(?:hoy|ayer|manana|pasado manana|lunes|martes|miercoles|jueves|viernes|sabados?|domingos?|(?:proxima|siguiente) semana)\b/,
  /^(?:a las?|hasta|termina|dura(?:ra)?|durante|para|con|la (?:proxima|siguiente) semana)\b/,
  /^(?:de |por )?(?:media|una|un|dos|tres|cuatro|cinco|\d+)\s+(?:horas?|minutos?|semanas?)\b|^\d{1,2}:\d{2}$/,
];

function porReglas(texto, hayBorrador) {
  if (!texto) return null;
  if ([pagos, datosPrivados, mutarCatalogo, operacionAjena, guardar].some(patron => patron.test(texto))) {
    return 'fuera_de_alcance';
  }
  const limpio = texto.replace(/^(?:por favor|oye|escucha|kodama)\s+/, '');
  if (confirmar.test(limpio)) return 'confirmar';
  if (cancelar.test(limpio)) return 'cancelar';
  if (ayuda.test(limpio)) return 'ayuda';
  if (saludo.test(limpio)) return 'saludo';
  if (despedida.test(limpio)) return 'despedida';
  if (consulta.test(limpio)) return 'consultar';
  if (negacionAgenda.test(limpio) || negacionControl.test(limpio) || /^(?:que significa|define|traduce)\b/.test(limpio)) return 'desconocida';
  if (quitar.test(limpio) && (hayBorrador || clase.test(limpio))) return 'retirar';
  if (correccion.test(limpio)) return 'corregir';
  if (agregar.test(limpio) && (hayBorrador || clase.test(limpio))) return 'agregar';
  const aclara = hayBorrador && aclaraciones.some(patron => patron.test(limpio));
  if (clase.test(limpio) && (!aclara || ordenNuevo.test(limpio) ||
    (pistaAlumno.test(limpio) && pistaTiempo.test(limpio)))) {
    return 'agendar';
  }
  if (aclara) return 'aclarar';
  if (imperativoAgenda.test(limpio) &&
    (pistaTiempo.test(limpio) || pistaAlumno.test(limpio) || /^agend(?:a|ame|ar|emos)$/.test(limpio))) {
    return 'agendar';
  }
  return null;
}

let modelo;
function preparar() {
  if (!modelo) {
    modelo = entrenar().catch(error => {
      modelo = undefined;
      throw error;
    });
  }
  return modelo;
}

async function entrenar() {
  const {containerBootstrap} = require('@nlpjs/core');
  const {Nlp} = require('@nlpjs/nlp');
  const {LangEs} = require('@nlpjs/lang-es');
  const corpus = require('./corpus/entrenamiento.json');
  const contenedor = containerBootstrap({settings: {
    nlp: {autoSave: false, autoLoad: false},
    'nlu-es': {log: false},
  }});
  // Las reglas del pipeline replican la tokenización sin la caché de dictados de NLP.js.
  contenedor.registerPipeline('nlu-es-prepare', [
    'normalize.run', 'tokenize.run', 'removeStopwords.run', 'stem.run', 'arrToObj.run', 'output.tokens',
  ]);
  contenedor.use(Nlp);
  contenedor.use(LangEs);
  const nlp = contenedor.get('nlp');
  nlp.addLanguage('es');
  for (const [intencion, frases] of Object.entries(corpus)) {
    for (const frase of frases) nlp.addDocument('es', normalizar(frase), intencion);
  }
  await nlp.train();
  return nlp;
}

const indiciosModelo = {
  agendar: texto => pistaTiempo.test(texto) || /\b(?:alumno|repasar|tutoria|estudiar|leccion)\b/.test(texto),
  agregar: (texto, borrador) => borrador && /\b(?:agrega|anade|mas|otra|otro|adicional)\b/.test(texto),
  corregir: (texto, borrador) => borrador && /\b(?:cambio|cambiar|corrige|horario|mismo|mejor|correcto)\b/.test(texto),
  retirar: (texto, borrador) => borrador && /\b(?:quita|elimina|retira|borra|saca|suprime)\b/.test(texto),
  aclarar: (texto, borrador) => borrador,
  confirmar: texto => /\b(?:confirmad[oa]s?|confirma|acepto|valido)\b/.test(texto),
  cancelar: texto => /\b(?:abandona(?:r|mos|remos)?|abandonemos|descarta(?:r|mos)?|anula|cancela)\b/.test(texto),
};

const puntaje = score => Number.isFinite(score) ? Math.min(1, Math.max(0, score)) : 0;
const salida = (intencion, confianza = 1, alternativas = []) => ({intencion, confianza, alternativas});

async function clasificar(texto, opciones = {}) {
  const limpio = typeof texto === 'string' ? normalizar(texto) : '';
  if (!limpio || texto.length > 12000) return salida('desconocida', 0);
  const regla = porReglas(limpio, opciones.hayBorrador);
  if (regla) return salida(regla);
  if ((typeof KODAMA_CON_NLP === 'undefined' || KODAMA_CON_NLP) &&
    dependencies?.['@nlpjs/nlp'] && opciones.nlp !== false) {
    const nlp = await preparar();
    const paraModelo = typeof opciones.textoModelo === 'string' ? normalizar(opciones.textoModelo) : limpio;
    const resultado = await nlp.classify('es', paraModelo);
    const predicciones = (resultado.classifications || [])
      .filter(prediccion => prediccion.intent !== 'None' && prediccion.score > 0)
      .map(({intent, score}) => ({intencion: intent, confianza: puntaje(score)}));
    const [principal, segunda] = predicciones;
    const indicio = indiciosModelo[principal?.intencion];
    if (resultado.intent !== 'None' && principal && principal.confianza >= UMBRAL &&
      (!indicio || indicio(limpio, opciones.hayBorrador)) &&
      principal.confianza - (segunda?.confianza || 0) >= MARGEN) {
      return salida(principal.intencion, principal.confianza, predicciones.slice(1, 4));
    }
    return salida('desconocida', principal?.confianza || 0, predicciones.slice(0, 3));
  }
  return salida('desconocida', 0);
}

module.exports = {clasificar};
