'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');
const {clasificar} = require('./nlu.cjs');

test('la intención de agendar puede aparecer después del sujeto o el horario', async () => {
  for (const frase of [
    'Necesito una clase con Nela Colibrí el jueves a las ocho de la mañana',
    'A las diecinueve tenemos clase con Tadeo Junco',
    'Azul Brisa tiene clase el sábado de catorce a quince',
    'La tutoría con Marianela Lumbre es el siguiente lunes',
    'Ponle a Orión Sauce el miércoles por una hora a las 8 am',
    'Dos sesiones con Aurelia Fusca, la primera mañana',
  ]) {
    const resultado = await clasificar(frase);
    assert.equal(resultado.intencion, 'agendar', frase);
    assert.equal(resultado.confianza, 1, frase);
  }
});

test('la intención fuera de alcance prevalece sobre una orden de agenda', async () => {
  for (const frase of [
    'Agéndame para mañana y actualiza el precio',
    'Primero programa clase y después cobra a Dalia Aurora',
    'Crea un alumno llamado Lila Arce',
    'Cambia la tarifa del estudiante',
    'Comparte el teléfono de Lila',
    'Programa una clase y luego guárdala en la base de datos',
  ]) assert.equal((await clasificar(frase)).intencion, 'fuera_de_alcance', frase);
});

test('controles y aclaraciones se reconocen en su contexto', async () => {
  const intenciones = {
    'Agrega una sesión al final': 'agregar',
    'Mueve la tercera al domingo': 'corregir',
    'Por favor, retira la última': 'retirar',
    'Todas en la noche': 'aclarar',
    'Durará dos horas': 'aclarar',
    'La próxima semana': 'aclarar',
    'La segunda': 'aclarar',
    'Confirma el borrador': 'confirmar',
    'Descarta la propuesta': 'cancelar',
    'Cuántos estudiantes están registrados': 'consultar',
    'Hola Kodama': 'saludo',
    'Cómo uso esta herramienta': 'ayuda',
    'Hasta mañana': 'despedida',
    'No confirmes el borrador': 'desconocida',
    'No quiero agendar esa clase': 'desconocida',
  };
  for (const [frase, intencion] of Object.entries(intenciones)) {
    assert.equal((await clasificar(frase, {hayBorrador: true})).intencion, intencion, frase);
  }
  assert.equal((await clasificar('Todas en la noche')).intencion, 'desconocida');
});

test('la vía determinista se abstiene ante instrucciones sin evidencia', async () => {
  for (const frase of ['Esfera brillante', '¿Qué significa agendar una clase?', ' '.repeat(12001), '', null]) {
    const resultado = await clasificar(frase);
    assert.equal(resultado.intencion, 'desconocida');
    assert.deepEqual(resultado.alternativas, []);
  }
});

test('la abstención distingue una frase ambigua de una instrucción negada', async () => {
  assert.deepEqual(await clasificar('Separemos un espacio para repasar'), {
    intencion: 'desconocida', confianza: 0, alternativas: [],
  });
  assert.deepEqual(await clasificar('No muevas la clase del jueves', {hayBorrador: true}), {
    intencion: 'desconocida', confianza: 1, alternativas: [],
  });
});

test('la misma frase de fecha es una aclaración solo si hay un borrador', async () => {
  const frase = 'Para el viernes';
  assert.equal((await clasificar(frase)).intencion, 'desconocida');
  assert.equal((await clasificar(frase, {hayBorrador: true})).intencion, 'aclarar');
});

test('una clase al inicio permite una orden que encadena varias', async () => {
  const texto = 'programa una clase para el martes para Dina Ladera luego con Ramón Linar el jueves y por último una clase con Yara Silvestre el domingo';
  assert.equal((await clasificar(texto)).intencion, 'agendar');
});

test('una orden sin sustantivo puede apoyarse en las dos pistas de entidades', async () => {
  const texto = 'Dina Ladera pasado mañana a las once de la mañana una hora';
  assert.equal((await clasificar(texto, {tieneAlumno: true, tieneHorario: true})).intencion, 'agendar');
  assert.equal((await clasificar(texto, {tieneAlumno: true})).intencion, 'desconocida');
  assert.equal((await clasificar(texto, {tieneHorario: true})).intencion, 'desconocida');
  assert.equal((await clasificar('pon a Dina Ladera para mañana', {tieneAlumno: true})).intencion, 'agendar');
});

test('el contexto respeta los controles y las operaciones ajenas', async () => {
  const pistas = {hayBorrador: true, tieneAlumno: true, tieneHorario: true};
  assert.equal((await clasificar('cambia la segunda a las 5', pistas)).intencion, 'corregir');
  assert.equal((await clasificar('no pongas a Dina el viernes a las doce', pistas)).intencion, 'desconocida');
  assert.equal((await clasificar('llama a Dina el viernes al mediodía', pistas)).intencion, 'fuera_de_alcance');
});

test('las consultas de deuda quedan fuera de alcance con o sin palabras contables', async () => {
  for (const texto of [
    'Averigua cuánto nos debe Gina del Valle hasta el viernes',
    'Dime qué me sigue debiendo Iván Piedralarga',
    '¿Cuánto le debemos a Nadia Zarza?',
    'Dime a quién le debo a fin de mes',
    'Averigua cuánto se le debe a Tadeo esta semana',
    '¿Cuánto queda por cobrarle a Milo Arboleda?',
    'Averigua cuánto falta que me abone Tirsa Riel',
    'Dime lo que le queda por abonarle a Enzo Solano',
    'Consulta el adeudo de Nubia Olivar',
    'Revisa cuánto adeudan los tutores',
    'Pon una clase de nueve a diez y dime cuánto debe Rosa Rocío',
  ]) {
    assert.equal((await clasificar(texto, {tieneAlumno: true, tieneHorario: true})).intencion, 'fuera_de_alcance', texto);
  }
  for (const texto of [
    'Programa una clase que debe durar una hora',
    'Organiza estas clases en total deben ser dos',
    'Anota una clase de 15 a 16 que me debe servir para repasar',
    'Prepara una clase en el lugar al que se debe ir el viernes',
  ]) assert.equal((await clasificar(texto)).intencion, 'agendar', texto);
});

test('una secuencia de horarios con nombres puede iniciar otra orden y uno por día puede aclarar un borrador', async () => {
  const cadena = 'lunes de tres a cuatro Julia miércoles de cinco a ocho David';
  const evidencia = {hayBorrador:true,tieneAlumno:true,tieneHorario:true,tieneOrdenMultiple:true};
  assert.equal((await clasificar(cadena,evidencia)).intencion,'agendar');
  assert.equal((await clasificar('uno por día',{hayBorrador:true})).intencion,'aclarar');
});
