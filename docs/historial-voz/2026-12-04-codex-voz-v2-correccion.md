# 2026-12-04 — Corrección del laboratorio de voz v2

## Estado de avance

- Coordinación inicial terminada. El corpus de desarrollo reúne 350 casos ficticios, 25 por patrón, incluidos D2 y D3. En 250 casos (71,43 %) no aparece «clase» ni «clases». El corpus congelado se conserva como regresión.
- Agente A integrado en `553adfa`, con 10/10 pruebas de intención. L resuelto en 25/25. A e I requieren la integración de entidades y asociación. B entregó `1f5317e` con 31/31 pruebas temporales y de recurrencia. C entregó asociación y alumnos en `e331ac0` con 26/26 pruebas propias. D entregó el primer avance de K en `bcb590f`, con 25/25 diálogos de desarrollo y smoke Chromium local en verde.
- Versión inicial en desarrollo: 5/225 órdenes completas, 0/100 primeras preguntas correctas, 8 completos falsos, 18 casos con datos inventados, 52 con clases de más y 124/325 rechazos falsos. Regresión: 100/100 órdenes completas y 38/38 preguntas.
- Avance A en desarrollo. 9/225 órdenes completas, 0/100 preguntas, 19 completos falsos, 18 casos con datos inventados, 53 duplicaciones y 94/325 rechazos. Regresión 100/100. La intención nueva habilita más órdenes y deja a la vista fallos temporales y de asociación pendientes.
- Después de integrar K: 34/225 órdenes completas, 0/100 preguntas, 19 completos falsos, 18 casos con datos inventados, 53 duplicaciones y 94/325 rechazos. Regresión 100/100.
- Pistas de intención integradas en `49c6842` y variantes de deuda en `52b9798`. I pasa 16/25. Desarrollo acumula 50/225 órdenes completas, 0/100 preguntas, 35 completos falsos, 18 casos con datos inventados, 79 duplicaciones y 0/325 rechazos. Regresión 100/100.
- Después de integrar C pasan A (25/25), H (25/25) y las 15 contradicciones de cantidades de F. Desarrollo queda en 75/225 órdenes completas, 40/100 preguntas, 36 completos falsos, 0 datos inventados, 70 duplicaciones y 0/325 rechazos. Regresión 100/100.
- Después de integrar B: 225/225 órdenes completas, 75/100 preguntas, cero completos falsos, inventados, duplicados y rechazos. Regresión 100/100. Pasan B, C, D, D2, D3, E, F, I y J. Faltan las 25 preguntas específicas de G en la salida pública.
- D integrado en `b1784e8`. G pasa 25/25 y quedan cubiertos los patrones A–L en el corpus de desarrollo. Desarrollo: 225/225 completas, 100/100 preguntas, 0 completos falsos, 0 inventados, 0 duplicaciones, 0/325 rechazos y p95 de 0,67 ms. Regresión 100/100.
- D incorporó la puerta de desarrollo en CI en `af90df5`. Las pruebas integradas registran 79/79 en v2, smoke Chromium en verde y 44 320 bytes gzip de carga inicial. El ensayo de NLP.js mantuvo 225/225 con 325 inferencias en la variante de modelo primero.
- Siguiente paso exacto. Resolver tres variantes descubiertas en controles espontáneos fuera de los corpus: deuda con «abone», fecha sin día de una semana y recurrencia con «los sábados de febrero». La orden con fecha y duración pero sin inicio debe preguntar la hora. Repetir métricas, comparaciones de bibliotecas, Chromium y CI antes de actualizar el PR.

El informe anterior describe la primera entrega del PR. El revisor obtuvo 3/14 en dictados reales y 3/12 en órdenes nuevas; el corpus de regresión anterior conserva su utilidad para detectar roturas en los casos cubiertos. El examen oculto queda bajo custodia del revisor. [PR #39](https://github.com/gerardod119507/KODAMA/pull/39)
