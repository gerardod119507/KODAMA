# Ronda 4, checkpoint 1: examen de conversaciones

Fecha: 2026-12-12 (Bolivia). Base: `e4ac472` (main tras la ronda 3).

## Por qué

Codex revisó el laboratorio y mostró que el 98,5 % de la ronda 3 venía de dictados de **un solo turno** (728 de 764 casos de los corpus son de una intervención y ninguno de tres o más). En la conversación real KODAMA falla: no entiende la respuesta a su propia pregunta, no tiene deshacer y responde las consultas contando alumnos. Claude repitió esas conversaciones antes de empezar y fallan igual.

Sin un examen de conversaciones largas no podemos saber si las próximas mejoras sirven. Por eso va primero.

## Qué se hizo

- `experiments/voz-conversacional/examen-conversaciones/conversaciones.json`: **28 conversaciones** (10 de 3 turnos, 12 de 5 y 6 de 10; 150 turnos). Cubren: responder a su propia pregunta, «la del martes», «la de Lucía», «la segunda», dos datos en una frase, deshacer, consultas de clases y de horas libres, nombres repetidos, apellidos que no existen o mal dictados, cruces con la agenda, descartar y confirmar.
- Alumnos y agenda **inventados** y distintos de los del entrenamiento. Fecha fija: jueves 10 de diciembre de 2026, 10:00.
- `examen-conversaciones/examinar.cjs`: pasa cada conversación por **el mismo camino que la app** (motor XState + intérprete v2 con Fuse.js + validador de decisiones con agenda sintética). Cuenta un turno como bueno solo si el borrador completo queda como se espera, y una conversación solo si todos sus turnos están bien.
- `examen-conversaciones.test.cjs`: no exige puntaje. Comprueba que el examen esté bien armado, que **ninguna frase** esté en los corpus de entrenamiento o evaluación, que los alumnos no estén en el entrenamiento y que `entrenar.cjs` no lea la carpeta del examen.

Regla del examen: no se ajustan reglas mirando un caso del examen para «aprobarlo». Si una mejora se diseña a partir de un fallo, se agregan conversaciones nuevas que el código no haya visto.

## Resultado de hoy (línea base)

| Medida | Resultado |
|---|---:|
| Conversaciones sin ningún error | **1 de 28 (3,6 %)** |
| Turnos correctos | **54 de 150 (36,0 %)** |
| 3 turnos | 0 de 10 conversaciones, 12 de 30 turnos |
| 5 turnos | 1 de 12 conversaciones, 31 de 60 turnos |
| 10 turnos | 0 de 6 conversaciones, 11 de 60 turnos |

Muchos turnos fallan en cadena: si el turno 2 sale mal, los siguientes heredan el error. Igual cuenta, porque así lo vive Gerardo.

## Qué falla (agrupado)

1. **No entiende la respuesta a su propia pregunta** («¿Cuál quieres retirar?» → «La segunda» → «¿Quieres agendar clases?»). C01, C11, C13, C24.
2. **Referencias**: «la del martes», «la de Lucía», «la de Mateo», «la de mañana» no se reconocen como correcciones. C02, C15, C19, C23, C25.
3. **Dos datos juntos o una sola duración** («la segunda que dure una hora», «y que dure 90 minutos»). C04, C18.
4. **Deshacer** no existe. C03, C12, C18, C21, C22.
5. **Consultas**: «¿qué clases tengo mañana?» y «¿qué horas tengo libres?» responden «Hay 5 alumnos en el catálogo». Una consulta en medio del borrador incluso **lo borró** (C14 turno 4).
6. **Pierde el borrador al sumar alumnos**: «Y a Rodrigo Villca el martes…» o «Y a Rodrigo el sábado a la misma hora» reemplazan las clases anteriores en vez de agregar. C10, C24, C26.
7. **Contexto de fecha**: después de hablar de «mañana» o «el lunes», «a las 15:00» o «agenda ahí» pregunta la fecha otra vez. C06, C20, C24, C27.
8. **Nombres**: «Mateo Camposeco» se convierte en «Mateo Campos» sin preguntar (C07). «Valeria» → «Mamani» no se entiende como respuesta (C08). «No, olvídalo» no descarta (C17).

Lo que sí funciona: aclarar mañana/tarde y la duración (C16 completa), corregir «la segunda a las cinco de la tarde», cambiar el alumno y descartar con palabras conocidas.

## Cómo repetirlo

```
cd experiments/voz-conversacional
npm ci && (cd v2 && npm ci)
node examen-conversaciones/examinar.cjs --detalle
```

## Pruebas

- `experiments/voz-conversacional`: 22 de 22 (incluye las 4 nuevas del examen).
- `experiments/voz-conversacional/v2`: 150 de 150.
- App (`npm test` en la raíz): 320 de 320.

## Siguiente

Checkpoint 2: memoria conversacional (preguntas pendientes que recuerdan la operación, referencias, dos datos juntos, deshacer, no perder el borrador al agregar). Checkpoint 3: consultas reales leyendo la agenda. Checkpoint 4: Fuse.js con los nombres.
