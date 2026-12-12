'use strict';

const normalizar = texto => texto.normalize('NFD').replace(/\p{M}/gu, '')
  .toLowerCase().replace(/[^a-z0-9\s:/]/g, ' ').replace(/\s+/g, ' ').trim();

const pagos = /\b(?:pagos?|pagar|cobros?|cobra|cobrar(?:le|les|lo|la|los|las)?|cobrale|cobrales|facturas?|facturar|transferencias?|transfiere|transfierele|deudas?|adeud(?:os?|a[sn]?|an?do|ad[oa]s?|amos|ar(?:me|te|le|nos|les)?|aba[sn]?|e[ns]?)|abonos?|recibos?|tarifas?|precios?|saldo)\b/;
// «Deber» expresa también obligación. Un infinitivo como «durar» o «ser» no expresa deuda.
const deuda = /\b(?:cuant[oa]s?|que|quien(?:es)?|me|nos|te|le|les|se)\s+(?:(?:me|nos|te|le|les|se|todavia|aun|sigue|siguen|esta|estan)\s+){0,4}(?:debo|debe[sn]?|debemos|debiendo|debia[sn]?|deberi(?:a|an|amos))\b(?!\s+(?:de\s+)?[a-z]*(?:ar|er|ir)\b)/;
const consultaAbono = /\b(?:cuant[oa]s?|que|monto|importe|saldo|falta|queda)\b(?:\s+[a-z]+){0,8}\s+abon(?:a[sn]?|e[sn]?|o|amos|ando|aba[sn]?|ar(?:me|te|le|nos|les)?)\b/;
const contactoAjeno = /\b(?:contacta(?:me|le|les)?|llama(?:me|le|les)?|telefonea(?:me|le|les)?)\s+(?:a|al|por)\b/;
const datosPrivados = /\b(?:credenciales?|contrasenas?|comando|sql|base de datos|supabase|datos privados|correo electronico)\b/;
const mutarCatalogo = /\b(?:agrega|anade|crea(?:r)?|registra|borra|borrar|elimina|archiva|edita|actualiza|modifica|desactiva|bloquea|saca)\s+(?:(?:a|de|al|el|la|los|las|un|una|todos|todas|mis|sus|estos|esos|otro|otra)\s+){0,4}(?:alumnos?|estudiantes?|tutores?|cuentas?|usuarios?|registros?|contactos?)\b/;
const operacionAjena = /\b(?:manda(?:le)?|envia(?:le)?|escribe(?:le)?|muestra(?:me)?|exporta|comparte|llama|abre|enciende|prende|apaga|reinicia|consulta|dime|cuenta(?:me)?)\b[^.!?]{0,80}\b(?:correo|mensaje|whatsapp|contacto|telefono|luz|aparato|television|chiste|clima|poema)\b/;
const guardar = /\b(?:guarda(?:r|me)?|graba|publica|ejecuta)\b/;

const clase = /\b(?:clases?|sesiones?|lecciones?|tutorias?)\b/;
const imperativoAgenda = /\b(?:agenda(?:me|le|mos|r)?|agende(?:s|mos|n)?|programa(?:me|le|mos|r)?|programe(?:s|mos|n)?|reserva(?:me|le|r)?|prepara(?:me|le|r)?|anota(?:me|le|r)?|planifica(?:me|r)?|organiza(?:me|r)?|coordina(?:me|r)?|pon(?:le|me|les|nos)?|aparta(?:me|le|r)?)\b/;
const pistaTiempo = /\b(?:hoy|manana|lunes|martes|miercoles|jueves|viernes|sabados?|domingos?|semana|a las?|durante|por media hora)\b|\b\d{1,2}[:/]\d{1,2}\b/;
const pistaAlumno = /\b(?:con|para|alumno)\s+[a-z]+\b/;
const ordenNuevo = /^(?:\S+\s+){0,3}(?:agenda|programa|prepara|reserva|organiza|anota|dame|ponle|ponme)\b/;
const correccion = /^(?:cambia(?:me|le)?|corrige|mueve|reprograma|modifica|rectifica|ajusta|desplaza|mejor\b|en vez de\b|no era\b|(?:la|el)\s+(?:primera|segunda|tercera|cuarta|quinta|ultima|primer|segundo|tercer|ultimo)\b.+\b(?:sea|va|queda))\b/;
const quitar = /^(?:quita(?:me)?|retira|elimina|borra|saca|cancela|suprime)\b/;
const agregar = /^(?:agrega(?:me|le)?|anade(?:me|le)?|suma|incorpora|incluye|tambien|y otra|y otro|otra clase|otro turno)\b/;
const confirmar = /^(?:(?:si\s+)?(?:confirma(?:r|lo|las|los)?|confirmo|acepta(?:r)?|acepto|valida(?:r)?)\b)(?:\s+(?:todas?|todos?|la|las|el|los|dos|tres|ambas|ambos|simulacion|borrador|vista previa|propuestas?|clases?|por favor|de prueba))*$/;
const cancelar = /^(?:(?:cancela(?:r|lo)?|descarta(?:r|lo)?|reinicia(?:r)?|olvida|restablece)\b(?:\s+(?:todas?|todos?|el|la|las|borrador|simulacion|propuestas?|clases?|por favor))*|(?:nueva (?:conversacion|prueba)|empecemos de nuevo|empezar de nuevo))$/;
const negacionAgenda = /\b(?:no (?:agendes|programes|quiero|reserv(?:es|ar)|prepares|anotes|pongas|guardes|voy a)|sin agendar)\b/;
const consulta = /^(?:cuant[oa]s?\b[^.!?]*\b(?:alumnos|estudiantes|catalogo)|(?:lista|listar|muestra|muestrame|consulta|consultar|que)\s+(?:(?:hay|tengo|mi|mis|los|las|el|la|de|en)\s+)*(?:alumnos|estudiantes|catalogo|agenda|clases|horarios)|numero de (?:alumnos|estudiantes)|(?:que|quienes)\s+(?:alumnos|estudiantes)\b)/;
const ayuda = /^(?:ayuda|ayudame|que puedes hacer|que sabes hacer|como (?:funciona|uso|usar|te uso)|dime tus funciones|explica como|(?:que|cuales) (?:hace|son) (?:esto|tus funciones))\b/;
const saludo = /^(?:hola(?: (?:que tal|buen(?:os)? dias?|buenas(?: tardes| noches)?))?|buen(?:os)? dias?|buenas(?: tardes| noches)?|que tal|como estas)(?: equipo| kodama)?$/;
const negacionControl = /\bno (?:confirmes|confirmo|acepto|aceptes|valides|cambies|corrijas|muevas|agregues|anadas|quites|retires|borres|cancelo|canceles|descartes)\b/;
const despedida = /^(?:hasta (?:luego|pronto|manana)|adios|nos vemos|chao|chau|gracias(?: por tu ayuda| por hoy)?)$/;
const aclaraciones = [
  /^(?:si(?: esa| ese| por favor)?|no(?: esa| ese)?)$/,
  /^(?:la|el|opcion|numero) (?:primera|segunda|tercera|primero|segundo|tercero|[1-9][0-9]*)$/,
  /^(?:todos|todas|cada uno|cada una)(?:\s+.*)?$/,
  /^(?:un[oa] (?:por|cada) (?:dia|fecha)|reparte(?:l[oa]s)? (?:por|entre) (?:dias|fechas))$/,
  /^(?:(?:en|de|por) la\s+)?(?:manana|tarde|noche)$|^[ap]\s?m$/,
  /^(?:(?:del?|el)\s+)?(?:hoy|ayer|manana|pasado manana|lunes|martes|miercoles|jueves|viernes|sabados?|domingos?|(?:proxima|siguiente) semana)\b/,
  /^(?:a las?|hasta|termina|dura(?:ra)?|durante|para|con|la (?:proxima|siguiente) semana)\b/,
  /^(?:de |por )?(?:media|una|un|dos|tres|cuatro|cinco|\d+)\s+(?:horas?|minutos?|semanas?)\b|^\d{1,2}:\d{2}$/,
];

function porReglas(texto, {hayBorrador, tieneAlumno, tieneHorario, tieneOrdenMultiple}) {
  if (!texto) return null;
  if ([pagos, deuda, consultaAbono, datosPrivados, mutarCatalogo, operacionAjena, contactoAjeno, guardar].some(patron => patron.test(texto))) {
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
  if (aclara && tieneOrdenMultiple && tieneAlumno && tieneHorario) return 'agendar';
  if (aclara) return 'aclarar';
  if (imperativoAgenda.test(limpio) &&
    (tieneAlumno || tieneHorario || pistaTiempo.test(limpio) || pistaAlumno.test(limpio) || /^agend(?:a|ame|ar|emos)$/.test(limpio))) {
    return 'agendar';
  }
  // Una orden elíptica requiere tanto identidad del catálogo como un horario con fecha.
  return tieneAlumno && tieneHorario ? 'agendar' : null;
}

const salida = (intencion, confianza) => ({intencion, confianza, alternativas: []});

async function clasificar(texto, contexto = {}) {
  if (typeof texto !== 'string' || texto.length > 12000) return salida('desconocida', 0);
  const regla = porReglas(normalizar(texto), contexto);
  return regla ? salida(regla, 1) : salida('desconocida', 0);
}

module.exports = {clasificar};
