# Ronda 3, checkpoint 3: ensamblador conectado, con las reglas viejas de respaldo

- **Fecha:** 4 de diciembre de 2026 (Bolivia, UTC−04:00)
- **Quién:** Claude (Opus 5.5), con el plan aprobado por el propietario («si»).
- **Rama:** `claude/voz-r3-cp3`
- **Repositorio público:** solo nombres ficticios. El examen oculto se evaluó fuera del repositorio.
- **Estado:** implementado y probado (pruebas y Chromium); publicado al unir a `main`. Falta la prueba del propietario (examen oculto).

## Qué cambió

- `v2/ensamblador.cjs`: lee los tramos del etiquetador y arma las clases con 12 reglas generales:
  1. cada CONECTOR abre una cláusula nueva;
  2. un día nuevo abre una cláusula si la actual ya está completa;
  3. un segundo alumno después de fecha u hora abre una cláusula;
  4. una cláusula hereda alumno y fecha de la anterior; un solo alumno vale para todas;
  5. «el mismo DÍA» se aplica a la cláusula siguiente (o a la última);
  6. «el siguiente X» es X de la próxima semana de calendario;
  7. día y fecha juntos tienen que coincidir;
  8. el período al final vale para inicio y fin; fin sin período y menor a 13 → se pregunta; sin fin → se pregunta solo eso;
  9. el alcance (meses, «este mes», del X al Y, semanas) vale solo dentro de su grupo de conector;
  10. más de 8 semanas, más de 4 horas o un año pasado → duda;
  11. alumno: exacto, nombre único o apellido mal oído con margen claro;
  12. orden cronológico y cero duplicados.
- **Precisión antes que cobertura:** ante cualquier duda (alumno nuevo, cantidad, varios alumnos en una cláusula, correcciones, días anunciados sin hora) el ensamblador se retira y queda el resultado de las reglas viejas.
- `v2/lenguaje.cjs`: en el primer turno de «agendar», si las reglas viejas dejan algo pendiente, prueba el ensamblador. Usa su propuesta si queda completa, o si solo le falta lo mismo que a la vieja (o menos). Si no, queda la vieja. Las reglas viejas siguen de respaldo.
- `v2/generador.cjs` y `v2/reglas-etiquetas.cjs`: patrones nuevos (rangos de fechas con mes repetido, «va a durar hasta», «de las N de la tarde a las M de la noche», duraciones «de una hora cada una») y pesos reentrenados.

## Puertas

| Puerta | Resultado |
|---|---|
| Corpus anteriores (`evaluacion`, `desarrollo-v2`, `desarrollo-ronda2`) | **100 %** los tres |
| Exactitud del generador (frases de prueba, nombres nuevos) | **97,1 %** (≥ 90 %) |
| Completo falso, duplicados, datos inventados | **0** |
| Pruebas del repositorio | app 435, laboratorio 18, v2 141: todas pasan |
| Paquete inicial del laboratorio (con pesos) | **84 KB gzip** (≤ 200 KB) |
| p95 de `interpretar` | ~4–7 ms (≤ 150 ms) |
| CI y prueba en Chromium | verdes (local y en el PR) |

El ensamblador intervino en 32 turnos de los corpus, sin empeorar ninguno.

## Examen oculto (fuera del repositorio)

Los 38 dictados del checkpoint 1, corridos de nuevo con un catálogo ficticio local: unos 33 bien según juicio manual (antes 26). No se ajustó nada a esas frases: cada fallo se convirtió en un patrón del generador.

## Siguiente

Checkpoint 4 (decidido por el propietario): quitar el intérprete viejo de `js/voz.js` (dejando el micrófono), el v1 del laboratorio y la sección visible «Reconocimiento de voz (prueba)» de Configuración, y retirar el respaldo que ya no se use.
