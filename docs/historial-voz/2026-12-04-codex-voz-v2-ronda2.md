# 2026-12-04 — Laboratorio de voz v2, ronda 2

## Estado de avance

- **Implementado** con dos subagentes reales de Codex en ramas y worktrees propios. Tiempo, fechas y recurrencia en `codex/voz-v2-ronda2-tiempo`. Intención, alumnos y asociación en `codex/voz-v2-ronda2-asociacion`. El coordinador integró el lenguaje, la evaluación, las invariantes y CI.
- Pasan los diez patrones M–V en el corpus de desarrollo. La ronda 2 registra 145/145 órdenes completas, 105/105 primeras preguntas, cero completos falsos, duplicaciones y datos inventados, y 0/250 rechazos falsos. Los dos corpus anteriores conservan 100/100 y 225/225 órdenes completas.
- **Probado en local y en GitHub Actions** con 435 pruebas de aplicación, 18 de conversación y decisiones, 108 de v2 y el smoke de Chromium. La carga inicial mide 49 889 bytes gzip y la latencia local p95 es de 0,93 ms en ronda 2.
- Siguiente paso exacto. El revisor ejecuta el examen oculto sobre `codex/voz-v2-ronda2`. GitHub Actions verificó los tres corpus, las pruebas, la auditoría, el peso y Chromium. [CI del laboratorio](https://github.com/gerardod119507/KODAMA/actions/runs/47423430213)

La publicación de referencia `cce8a3d` dejó 7 dictados correctos o con la pregunta adecuada, 3 parciales y 12 fallidos en las 22 pruebas reales que describió el propietario. El revisor conserva esos dictados como examen oculto. La ronda 2 aborda horarios semanales distintos dentro de cada mes y pide aclaración cuando una mención temporal no queda recogida en las propuestas. [Publicación de referencia](https://github.com/gerardod119507/KODAMA/commit/cce8a3d) · [Código de ronda 2](https://github.com/gerardod119507/KODAMA/commit/3d539ae65bdf024850d974942130c675d25bdd5d)

## Resultados

El corpus de ronda 2 contiene 250 casos ficticios sin puntuación, 25 por patrón. Se usó el mismo corpus y evaluador con el código publicado y con la corrección. Se conservan los archivos de ambos corpus anteriores.

| Métrica en ronda 2 | Publicación anterior | Rama corregida | Puerta |
|---|---:|---:|---:|
| Exactitud en órdenes completas | 5/145 (3,45 %) | 145/145 (100 %) | ≥ 85 % |
| Completo falso | 40 | 0 | 0 |
| Duplicaciones | 53 | 0 | 0 |
| Datos inventados | 31 | 0 | 0 |
| Rechazo falso | 0/250 | 0/250 | ≤ 5 % |
| Primera pregunta correcta y filas parciales correctas | 20/105 | 105/105 | Informativa |
| Latencia local p95 | — | 0,93 ms | ≤ 150 ms |

La regresión congelada dio 100/100 completas y 38/38 preguntas. La regresión coloquial anterior dio 225/225 completas y 100/100 preguntas. Hubo cero casos pendientes de corrección en el corpus de ronda 2. Las puertas se reproducen con `npm run evaluar --prefix experiments/voz-conversacional/v2 -- --ronda2 --estricto`, usando también `--desarrollo --estricto` y `--estricto` para los dos corpus anteriores.

## Patrones e invariantes

| Patrón | Comportamiento verificado | Casos |
|---|---|---:|
| M | La regla mensual conserva el horario propio de cada día de la semana. | 25/25 |
| N | Los límites del rango son inclusivos y el recorte a hoy se muestra en un aviso. | 25/25 |
| O | Se incluyen todos los meses dichos. Los meses intermedios se omiten si el usuario solo enumera otros. | 25/25 |
| P | Se conserva el año de fechas explícitas y ordinales. Las fechas pasadas quedan pendientes. | 25/25 |
| Q | El plural y la muletilla sobre un alumno nuevo dejan una sola propuesta. | 25/25 |
| R | Las dos clases de alumnos nuevos conservan su horario y cada fila pide su propio nombre. | 25/25 |
| S | Se resuelven festivos y días relativos. Un conflicto entre el día de la semana y la fecha genera una pregunta específica. | 25/25 |
| T | «También» hereda el período del horario anterior cuando la hora nueva está expresada. | 25/25 |
| U | Un reparto ambiguo pregunta si es uno por día o cada alumno todos los días. | 25/25 |
| V | Día, horario y nombre quedan asociados por posición. Los períodos faltantes quedan pendientes. | 25/25 |

Las filas con el mismo alumno, fecha e inicio se fusionan, incluidas dos filas sin alumno asignado. El identificador de la primera fila se conserva. Dos fines incompatibles dejan una pregunta. Solo una confirmación grupal explícita exceptúa a los miembros identificados en ese horario. El validador mantiene pendiente la revisión de una agenda grupal. La cobertura de fechas, años, rangos y meses se verifica contra las filas propuestas. Las referencias reconocidas que todavía faltan generan preguntas y bloquean la verificación. Las pruebas cubren el efecto de confirmar, corregir y agregar sobre ese control.

El ejemplo de martes de diciembre de 2026 y enero de 2027 contiene **ocho** ocurrencias desde el viernes 4 de diciembre. Son los días 8, 15, 22 y 29 de diciembre y 5, 12, 19 y 26 de enero. El corpus conserva esas fechas e incluye también viernes que suman nueve ocurrencias. Las variantes R y V explicitan la semana cuando se pretende un día posterior a su próxima ocurrencia. También se comprobaron por separado meses discontinuos y un rango intermensual en 2027.

## RRule y verificación

| Motor de expansión | M | N | O | Lenguaje gzip |
|---|---:|---:|---:|---:|
| Local | 25/25 | 25/25 | 25/25 | 24 955 bytes |
| RRule 2.8.1 | 25/25 | 25/25 | 25/25 | 41 133 bytes |

RRule ejecutó 180 ventanas con los mismos límites y horarios. El resultado fue 75/75 en ambas variantes, con cero completos falsos, duplicados y datos inventados. RRule añadió 16 178 bytes gzip y obtuvo una mejora de 0 puntos de exactitud. Se conserva el motor local.

- Chromium verificó el calendario mensual con dos horarios de semana, la corrección, las aclaraciones, la caché y las lecturas simuladas. Las auditorías de producción dieron cero vulnerabilidades. El bundle inicial de 49 889 bytes gzip queda debajo del límite de 163 840 bytes y el escaneo de las APIs de red pasó.
- Tiempo, fechas y recurrencia. [979b55b](https://github.com/gerardod119507/KODAMA/commit/979b55b) · [dcecb2c](https://github.com/gerardod119507/KODAMA/commit/dcecb2c) · [ee1ab99](https://github.com/gerardod119507/KODAMA/commit/ee1ab99)
- Alumnos, asociación e intención. [905e180](https://github.com/gerardod119507/KODAMA/commit/905e180) · [d8d03c1](https://github.com/gerardod119507/KODAMA/commit/d8d03c1) · [1c89cdc](https://github.com/gerardod119507/KODAMA/commit/1c89cdc)
- Integración y cobertura. [cfae6be](https://github.com/gerardod119507/KODAMA/commit/cfae6be) · [3d539ae](https://github.com/gerardod119507/KODAMA/commit/3d539ae)
- GitHub Actions registró 1,09 ms de p95 en ronda 2 y `labTest: ok`. [Laboratorio conversacional](https://github.com/gerardod119507/KODAMA/actions/runs/47423430213) · [Pruebas de aplicación](https://github.com/gerardod119507/KODAMA/actions/runs/47423430103)
- El examen oculto y la validación con los nuevos dictados del propietario están pendientes. La confirmación del laboratorio es una simulación.
