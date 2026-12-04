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
