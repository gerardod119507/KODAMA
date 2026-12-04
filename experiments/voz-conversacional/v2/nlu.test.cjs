'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');
const {clasificar} = require('./nlu.cjs');
const {dependencies} = require('./package.json');

test('la intención de agendar puede aparecer después del sujeto o el horario', async () => {
  for (const frase of [
    'Necesito una clase con Nela Colibrí el jueves a las ocho de la mañana',
    'A las diecinueve tenemos clase con Tadeo Junco',
    'Azul Brisa tiene clase el sábado de catorce a quince',
    'La tutoría con Marianela Lumbre es el siguiente lunes',
    'Ponle a Orión Sauce el miércoles por una hora a las 8 am',
    'Dos sesiones con Aurelia Fusca, la primera mañana',
  ]) {
    const resultado = await clasificar(frase, {nlp: false});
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
  ]) assert.equal((await clasificar(frase, {nlp: false})).intencion, 'fuera_de_alcance', frase);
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
    assert.equal((await clasificar(frase, {nlp: false, hayBorrador: true})).intencion, intencion, frase);
  }
  assert.equal((await clasificar('Todas en la noche', {nlp: false})).intencion, 'desconocida');
});

test('la vía determinista se abstiene ante instrucciones sin evidencia', async () => {
  for (const frase of ['Esfera brillante', '¿Qué significa agendar una clase?', ' '.repeat(12001), '', null]) {
    const resultado = await clasificar(frase, {nlp: false});
    assert.equal(resultado.intencion, 'desconocida');
    assert.deepEqual(resultado.alternativas, []);
  }
});

test('NLP.js clasifica paráfrasis y devuelve alternativas ordenadas', {
  skip: dependencies?.['@nlpjs/nlp'] ? false : 'NLP.js excluido del manifiesto',
}, async () => {
  const frase = 'Separemos un espacio para repasar';
  const [candidato, reglas] = await Promise.all([
    clasificar(frase), clasificar(frase, {nlp: false}),
  ]);
  assert.equal(candidato.intencion, 'agendar');
  assert.equal(reglas.intencion, 'desconocida');
  assert.ok(candidato.confianza >= 0.68 && candidato.confianza <= 1);
  assert.ok(candidato.alternativas.length > 0);
  assert.ok(candidato.alternativas.every(
    ({intencion, confianza}, i, lista) =>
      intencion !== candidato.intencion && confianza >= 0 &&
      confianza <= (lista[i - 1]?.confianza ?? candidato.confianza),
  ));
});

test('un puntaje alto sin indicios de petición de clase se abstiene', async () => {
  const resultado = await clasificar('Quisiera hablar sobre la programación funcional');
  assert.equal(resultado.intencion, 'desconocida');
});
