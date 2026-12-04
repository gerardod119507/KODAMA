# 2026-12-04 — Corrección del laboratorio de voz v2

## Estado de avance

- Coordinación inicial terminada. El corpus de desarrollo reúne 350 casos ficticios, 25 por patrón, incluidos D2 y D3. En 250 casos (71,43 %) no aparece «clase» ni «clases». El corpus congelado se conserva como regresión.
- Agente A integrado en `553adfa`, con 10/10 pruebas de intención. L resuelto en 25/25. A e I requieren la integración de entidades y asociación. B y C continúan en sus worktrees. D entregó el primer avance de K en `bcb590f`, con 25/25 diálogos de desarrollo y smoke Chromium local en verde.
- Versión inicial en desarrollo: 5/225 órdenes completas, 0/100 primeras preguntas correctas, 8 completos falsos, 18 casos con datos inventados, 52 con clases de más y 124/325 rechazos falsos. Regresión: 100/100 órdenes completas y 38/38 preguntas.
- Avance A en desarrollo. 9/225 órdenes completas, 0/100 preguntas, 19 completos falsos, 18 casos con datos inventados, 53 duplicaciones y 94/325 rechazos. Regresión 100/100. La intención nueva habilita más órdenes y deja a la vista fallos temporales y de asociación pendientes.
- Después de integrar K: 34/225 órdenes completas, 0/100 preguntas, 19 completos falsos, 18 casos con datos inventados, 53 duplicaciones y 94/325 rechazos. Regresión 100/100.
- Siguiente paso exacto. Integrar B y C con pruebas unitarias y medición. Incorporar el segundo avance de D para conectar las pistas de A y los metadatos de B y C. Luego repetir las comparaciones de bibliotecas.

El informe anterior describe la primera entrega del PR. El revisor obtuvo 3/14 en dictados reales y 3/12 en órdenes nuevas; el corpus de regresión anterior conserva su utilidad para detectar roturas en los casos cubiertos. El examen oculto queda bajo custodia del revisor. [PR #39](https://github.com/gerardod119507/KODAMA/pull/39)
