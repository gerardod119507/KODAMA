# 2026-12-04 — Agente B, fechas, horas y recurrencias

El módulo interpreta fechas civiles en `America/La_Paz`, con posiciones sobre
el texto original. Las reglas locales cubren fechas relativas, días de la semana,
fechas numéricas, rangos, fin, duración y período horario. Un reloj ambiguo
conserva hora y minuto para la aclaración. Un día de la semana que coincide con
hoy conserva las dos posibilidades mediante un pendiente.

El módulo de recurrencia limita el resultado a 100 clases y 52 semanas,
devuelve las fechas en orden cronológico y aplica el fin por fecha de forma
inclusiva. Una regla sin fin conserva sus días para que la conversación pueda
incorporar semanas o una fecha límite en otro turno.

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
aisladas durante la prueba de las dependencias candidatas.

## Corrección e integración

La evaluación integrada detectó que los minutos de un reloj con AM/PM podían
reaparecer como otra hora. La regresión cubre rangos con un solo extremo en
formato HH:mm, un inicio a las 12:00 pm con duración, rangos con ambos
extremos en HH:mm y listas de horas con períodos explícitos. El conjunto
temporal aprobó 21 de 21 pruebas antes de retirar las variantes comparativas.
[Commit de la corrección](https://github.com/gerardod119507/KODAMA/commit/3b073d2247802761eb47763a43eb3ed3800b131d)

| Comparación | Exactitud | Diferencia |
| --- | ---: | ---: |
| Chrono activo y Chrono desactivado | 100/100 en ambas variantes | 0 puntos |
| RRule activo y expansión local | 100/100 en ambas variantes | 0 puntos |
| Recognizers habilitado en Node y extracción habitual | 100/100 en ambas variantes | 0 puntos |

El coordinador obtuvo además 38 de 38 primeras preguntas correctas, cero datos
inventados, cero rechazos falsos y cero duplicaciones al repetir el ensayo.
[Commit del ensayo integrado](https://github.com/gerardod119507/KODAMA/commit/18d5a600f3ebe38dd53caf2fb2311f68243b6ecd)

El código final usa las reglas locales de fechas y el expansor semanal local.
Aprobó 20 de 20 pruebas temporales. El bundle temporal aislado mide 5.324
bytes gzip y contiene cero referencias a las tres API de red verificadas.
