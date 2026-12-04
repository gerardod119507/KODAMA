# 2026-12-04 — Agente B, fechas, horas y recurrencias

El módulo interpreta fechas civiles en `America/La_Paz`, con posiciones sobre
el texto original. Las reglas locales cubren fechas relativas, días de la semana,
fechas numéricas, rangos, fin, duración y período horario. Un reloj ambiguo
conserva hora y minuto para la aclaración. Un día de la semana que coincide con
hoy conserva las dos posibilidades mediante un pendiente.

El módulo de recurrencia limita el resultado a 100 clases y 52 semanas.
Los motores RRule y local devuelven las fechas en orden cronológico. El fin
por fecha es inclusivo. Una regla sin fin conserva sus días para que la
conversación pueda incorporar semanas o una fecha límite en otro turno.

## Pruebas locales

| Comprobación | Resultado |
| --- | --- |
| `node --test temporal.test.cjs recurrencia.test.cjs` | 20 de 20 |
| Comparación de motores semanales, 28 fechas de inicio × 5 listas de días × 4 duraciones | 560 de 560 expansiones idénticas |
| Bundle temporal con esbuild, navegador ES2020 y minificado | 42.369 bytes gzip |
| Bundle temporal con Chrono excluido | 21.833 bytes gzip |
| Bundle temporal con RRule excluido | 26.301 bytes gzip |
| Bundle temporal con ambas dependencias excluidas | 5.698 bytes gzip |
| Referencias a `fetch`, `XMLHttpRequest` o `WebSocket` en esas variantes | 0 |

Las cuatro medidas de bundle corresponden a la extracción y recurrencia
aisladas. Chrono se importa por `chrono-node/es` y permite probar fechas
relativas adicionales. Las variantes del evaluador comparan el mismo
intérprete con y sin cada biblioteca. El adaptador opcional de Recognizers
puede aportar fechas y duraciones explícitas durante la evaluación en Node
y deja intactas las entidades encontradas por el extractor local.
