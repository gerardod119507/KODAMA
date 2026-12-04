# 2026-12-04 — Corrección del laboratorio de voz v2

## Estado de avance

- **Implementado** por cuatro subagentes reales de Codex, cada uno en su rama y worktree. El coordinador congeló la regresión, creó el corpus de desarrollo, integró los cambios y subió los avances a la rama del PR #39.
- **Probado en local y en GitHub Actions** con 435 pruebas de la aplicación, 18 del actor y decisiones, 82 del laboratorio v2 y el smoke de Chromium con datos ficticios. Pasan todos los patrones A–L, incluidos D2 y D3, dentro del corpus de desarrollo.
- Últimas métricas de desarrollo. 225/225 órdenes completas, 100/100 primeras preguntas, cero completos falsos, datos inventados, clases de más y rechazos falsos. Regresión con 100/100 órdenes completas y 38/38 primeras preguntas.
- Siguiente paso exacto. El revisor ejecuta el examen oculto sobre la rama del PR #39. Las puertas de desarrollo, regresión, auditoría, tamaño y Chromium terminaron con éxito. [CI del laboratorio](https://github.com/gerardod119507/KODAMA/actions/runs/47309118293)

## Antes y después

El revisor obtuvo 3/14 en dictados reales y 3/12 en órdenes nuevas con la versión anterior. Esos resultados motivaron la corrección. El nuevo corpus de desarrollo reúne 350 casos ficticios con 375 turnos, 25 casos por patrón y subpatrón. En 250 casos (71,43 %) no aparece «clase» ni «clases». El corpus congelado de 164 casos se conservó como regresión. La comparación ejecutó el mismo evaluador sobre el intérprete del PR inicial y el de esta corrección. [Punto de partida](https://github.com/gerardod119507/KODAMA/commit/6425f1b) · [Código probado](https://github.com/gerardod119507/KODAMA/commit/ce443fed369f8ea8f25127080b4f28447254752d)

| Métrica | Desarrollo antes | Desarrollo después | Regresión antes | Regresión después |
|---|---:|---:|---:|---:|
| Órdenes completas exactas | 5/225 (2,22 %) | 225/225 (100 %) | 100/100 | 100/100 |
| Completo falso | 8 | 0 | 0 | 0 |
| Datos inventados | 18 | 0 | 0 | 0 |
| Propuestas con clases de más | 52 | 0 | 0 | 0 |
| Rechazo falso | 124/325 (38,15 %) | 0/325 | 0/138 | 0/138 |
| Primera pregunta correcta | 0/100 | 100/100 | 38/38 | 38/38 |
| Fuera de alcance | 2/25 | 25/25 | 19/19 | 19/19 |
| p95 local de `interpretar` | 0,45 ms | 0,62 ms | 0,70 ms | 0,90 ms |

La métrica «completo falso» detecta propuestas que se presentan como completas con menos clases, campos incorrectos o una aclaración que debería seguir abierta. Los diálogos de corrección comprueban también el primer turno. En los casos incompletos etiquetados se compara la primera pregunta y se verifican las filas que ya se pueden mostrar. La puerta local se puede repetir con `npm run evaluar --prefix experiments/voz-conversacional/v2 -- --desarrollo --estricto`. Se ejecuta el mismo comando sin `--desarrollo` para la regresión.

## Patrones corregidos

| Patrón | Comportamiento medido | Desarrollo |
|---|---|---:|
| A | «Una clase» introduce la orden. Las citas encadenadas conservan las cantidades y los datos de sus propias cláusulas. | 25/25 |
| B | Los verbos de finalización y las muletillas de cierre conservan una sola cita con el fin correcto. | 25/25 |
| C | Se toma la última autocorrección del fin. Si el rango resultante supera cuatro horas, conserva el fin propuesto y pide confirmación. | 25/25 |
| D | Las repeticiones con límite coloquial de mes se expanden hasta el límite pedido. | 25/25 |
| D2 | Se enumeran todas las ocurrencias del mes a partir de la fecha actual. | 25/25 |
| D3 | «Y así por N semanas» expande las fechas y pregunta la duración que falta. | 25/25 |
| E | La fecha anterior al nombre queda asociada al alumno y al horario correspondiente. | 25/25 |
| F | Las cantidades contradictorias conservan las filas claras y preguntan cuál total corresponde. Los rangos de más de cuatro horas requieren confirmación específica. | 25/25 |
| G | La orden de un alumno nuevo deja una fila con identidad pendiente y pregunta su nombre. | 25/25 |
| H | «Ambos» reutiliza exactamente los dos alumnos mencionados y pregunta si la clase es grupal al compartir hora. | 25/25 |
| I | Se agendan órdenes sin «clase». Los intervalos de días incluyen ambos extremos. | 25/25 |
| J | «A la misma hora» hereda el rango y la duración en la fecha del segundo alumno. | 25/25 |
| K | La corrección conserva el período conocido de la fila, su duración y su identificador. | 25/25 |
| L | Las consultas de deudas, abonos y adeudos quedan fuera del alcance. | 25/25 |

Se verificaron además cuatro variantes escritas con nombres ficticios y fecha de referencia de febrero de 2027. El sistema expandió «los sábados de febrero», mantuvo pendiente el día de una semana indicada sin fecha, preguntó el inicio de una cita con fecha y duración explícitas y detectó una pregunta de abonos. Esos casos no modificaron el corpus de regresión.

## Decisión sobre bibliotecas

Cada variante ejecutó los 350 casos de desarrollo sobre el mismo código integrado. Las reglas locales y todas las variantes empataron en 225/225 órdenes completas y 100/100 primeras preguntas, con cero completos falsos, datos inventados y duplicaciones. Se conserva el paquete más liviano.

| Biblioteca | Ensayo sobre desarrollo | Decisión |
|---|---|---|
| NLP.js 4.27.0 | Se ensayó como respaldo y antes de las reglas en las órdenes elegibles. En modo de modelo primero hizo 325 inferencias por modalidad. La variante literal aceptó 2 y la que enmascara entidades aceptó 117. Todas las aceptadas coincidieron con la vía local. | Sigue fuera. Aporte de exactitud 0 puntos. El p95 en el mismo ensayo fue 0,73 ms con reglas y 0,98 ms con modelo primero literal. |
| Chrono ES 2.10.3 | Analizó 375 turnos y produjo 1 140 resultados temporales brutos. Las fechas seguras sin solapamiento no aportaron entidades nuevas. | Sigue fuera. Aporte 0 puntos y 20 782 bytes gzip adicionales en el bundle de lenguaje. |
| RRule 2.8.1 | Ejecutó 75 expansiones. D conservó 25/25, D2 25/25 y D3 25/25 expansiones y preguntas correctas de fin, igual que el motor local con las mismas reglas y límites. | Sigue fuera. Aporte 0 puntos y 16 203 bytes gzip adicionales en el bundle de lenguaje. |
| Recognizers-Text | Fuera del nuevo ensayo por el límite de peso fijado en el encargo. | Sigue fuera. |
| XState y esbuild | Motor de conversación y herramienta de compilación ya fijados. | Se conservan las versiones existentes. |

El candidato de NLP.js usó el modelo local y las frases ficticias del ensayo anterior. Los ensayos de Chrono y RRule cambiaron solo la extracción de fechas de respaldo y la expansión semanal, respectivamente. [Modelo histórico evaluado](https://github.com/gerardod119507/KODAMA/commit/18d5a600f3ebe38dd53caf2fb2311f68243b6ecd)

## Frases de desarrollo que siguen fallando

La ejecución final de desarrollo registró **0 fallos en 350 casos**. La lista de hasta 15 frases pendientes queda vacía. El examen oculto del revisor y la validación con dictados del propietario siguen pendientes.

## Verificación e integración

- La carga inicial suma **44 490 bytes gzip** frente al límite de 163 840 bytes. El bundle de lenguaje ocupa 19 574 bytes. La comprobación de `fetch`, `XMLHttpRequest` y `WebSocket` no encontró coincidencias en los cinco archivos JavaScript de la carga inicial.
- Chromium 156 completó el smoke local, que ejercita las aclaraciones, la corrección de una fila, la confirmación de duración larga, la caché y las lecturas autorizadas simuladas. Las dos auditorías de dependencias de producción registraron cero vulnerabilidades.
- Intención. [553adfa](https://github.com/gerardod119507/KODAMA/commit/553adfa) · [52b9798](https://github.com/gerardod119507/KODAMA/commit/52b9798) · [19ac29b](https://github.com/gerardod119507/KODAMA/commit/19ac29b)
- Tiempo. [1f5317e](https://github.com/gerardod119507/KODAMA/commit/1f5317e) · [a01fc4a](https://github.com/gerardod119507/KODAMA/commit/a01fc4a)
- Alumnos y asociación. [e331ac0](https://github.com/gerardod119507/KODAMA/commit/e331ac0)
- Conversación, navegador y CI. [bcb590f](https://github.com/gerardod119507/KODAMA/commit/bcb590f) · [49c6842](https://github.com/gerardod119507/KODAMA/commit/49c6842) · [b1784e8](https://github.com/gerardod119507/KODAMA/commit/b1784e8) · [af90df5](https://github.com/gerardod119507/KODAMA/commit/af90df5) · [7f739b5](https://github.com/gerardod119507/KODAMA/commit/7f739b5)
- GitHub Actions registró 0,74 ms de p95 en desarrollo y 0,76 ms en regresión. El smoke devolvió `labTest: ok` y ambas auditorías devolvieron cero vulnerabilidades. [Laboratorio conversacional](https://github.com/gerardod119507/KODAMA/actions/runs/47309118293) · [Tests de la aplicación](https://github.com/gerardod119507/KODAMA/actions/runs/47309118428)
- La rama conserva el guardado como simulación. [PR #39](https://github.com/gerardod119507/KODAMA/pull/39) · [Informe anterior](https://github.com/gerardod119507/KODAMA/blob/6425f1b/docs/historial-voz/2026-12-04-codex-voz-v2.md)
