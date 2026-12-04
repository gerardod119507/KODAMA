# 2026-12-04 — Laboratorio de voz v2, ronda 2

## Estado de avance

- Trabajan dos subagentes reales en paralelo. Tiempo y recurrencia en `codex/voz-v2-ronda2-tiempo`, e intención, alumnos y asociación en `codex/voz-v2-ronda2-asociacion`. El coordinador toma la integración y las dos invariantes.
- Nuevo corpus de 250 casos ficticios, 25 por patrón de M a V. Los dos corpus anteriores se conservan. Antes de corregir, ronda 2 da 5/145 completas, 20/105 primeras preguntas correctas, 40 completos falsos, 53 duplicaciones, 31 casos con datos inventados, 0/250 rechazos falsos y p95 de 0,70 ms. Las regresiones dan 100/100 y 225/225.
- Tiempo incorporó años explícitos, festivos, conflictos de fecha y correcciones de reloj en `979b55b` (37 pruebas del módulo). Última evaluación: 29/145 completas, 34/105 preguntas, 36 completos falsos, 55 duplicaciones, 25 casos con datos inventados y 0 rechazos. Ambas regresiones siguen en 100 %.
- Entregas integradas. Tiempo cerró M/N/O y sus variantes en `ee1ab99`, asociación cerró Q/R/T/U/V en `1c89cdc` y la coordinación agregó cobertura y fusión de filas en `cfae6be`, con cuatro pruebas del lenguaje.
- Código integrado `0cf2cd6`: 145/145 órdenes completas, 105/105 preguntas, 0 inventados, duplicaciones y completos falsos, 0/250 rechazos, p95 de 1,16 ms. Ambas regresiones al 100 %. En R y V el corpus explicita la semana cuando el día pretendido no es la próxima ocurrencia.
- Siguiente paso exacto. Contrastar RRule en M/N/O, comprobar órdenes nuevas fuera de los corpus y repetir todas las pruebas y el smoke. Activar ronda 2 en CI y abrir un PR nuevo tras comprobar el resultado.

La publicación de referencia `cce8a3d` dejó 7 dictados correctos o con la pregunta adecuada, 3 parciales y 12 fallidos en las 22 pruebas reales que describió el propietario. El revisor conserva esos dictados como examen oculto. La ronda 2 aborda horarios semanales distintos dentro de cada mes y pide aclaración cuando una mención temporal no queda recogida en las propuestas.

El ejemplo de martes de diciembre de 2026 y enero de 2027 contiene ocho ocurrencias desde el viernes 4 de diciembre. Son los días 8, 15, 22 y 29 de diciembre y 5, 12, 19 y 26 de enero. El corpus conserva esas fechas y también incluye días de la semana que suman nueve ocurrencias.
