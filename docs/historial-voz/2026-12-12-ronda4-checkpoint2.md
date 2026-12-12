# Ronda 4, checkpoint 2: memoria de la conversación

Fecha: 2026-12-12 (Bolivia). Base: `3fbcc13`.

## Qué cambió

Se agregó una capa de memoria (`experiments/voz-conversacional/v2/memoria.cjs` y una sección nueva al final de `lenguaje.cjs`). Mira lo que ya se habló antes de usar las reglas de siempre:

- **Responde a su propia pregunta.** «Quita una» → «¿Cuál?» → «La segunda». Recuerda si era quitar o cambiar, y con qué dato («cambia una a las seis» → «la del martes»).
- **Referencias.** «La del martes», «la de mañana», «la del 22», «la segunda», «la última», «la nueva», «la de Lucía». También varias juntas: «quita la del lunes y la del miércoles».
- **Dos datos juntos y correcciones relativas.** «La segunda que dure una hora», «una hora más tarde», «media hora más temprano», «que termine a las 17:30», «hora y media».
- **Deshacer**, paso a paso (hasta 20 pasos): «deshaz», «deshaz otra vez», «vuelve a como estaba».
- **No pierde el borrador.** «Y a Rodrigo el martes…», «agrega…» o una orden nueva suman clases en vez de borrar las anteriores. «Justo después» empieza donde termina la clase anterior.
- **Preguntas.** Una pregunta nunca cambia el borrador. «¿Qué tengo preparado?» lee el borrador en voz alta. Las preguntas sobre la agenda real quedan para el checkpoint 3.
- **Nombres en la conversación.** «Mamani» responde a «¿cuál Valeria?»; «esa no, con Valeria Mendoza» y «cambia el alumno a…» cambian el alumno.
- **Elegir entre dos horas.** «A las 3 o a las 4» → «¿A qué hora?» → «A las 4, una hora».
- **«No, olvídalo»** descarta el borrador. «Confirma las dos» / «ambas» confirma.
- Fecha: «el jueves 17» o «el sábado 19» usan el número cuando coincide con ese día (antes tomaba el jueves o sábado más cercano).

## Resultado del examen

| | Antes (CP1) | Ahora |
|---|---:|---:|
| 28 conversaciones originales | 1/28, 54/150 turnos | **18/28, 106/150 turnos** |
| 8 conversaciones de control (nuevas) | — | **8/8, 39/39 turnos** (6/8 y 36/39 en la primera pasada) |
| Total | — | 26/36, 145/189 turnos (76,7 %) |

Las de **control** (C29 a C36) se escribieron después de programar, sin haberlas visto, para medir si la mejora sirve en frases nuevas. En la primera pasada fallaron dos turnos («que termine a las 17:30» y «y agrega a…»); se corrigieron con reglas generales y se anota aquí para no esconderlo.

Una corrección del examen: C09 decía «de 11:00 a 12:00 de la mañana», y «12 de la mañana» es medianoche. Ahora dice «del mediodía».

## Lo que todavía falla (y a qué checkpoint toca)

- **Consultas de agenda** («¿qué clases tengo mañana?», horas libres, «¿a qué hora termina la de Rodrigo?»): siguen contando alumnos. Checkpoint 3. Arrastran también a «agenda ahí…» y «a esa hora», que necesitan la fecha de la consulta.
- **Nombres**: «Mateo Camposeco» todavía se vuelve «Mateo Campos»; «Rodrigo Vilca» pregunta en vez de reconocer a Villca. Checkpoint 4.

## Pruebas

- `v2`: 159 de 159 (9 nuevas en `memoria.test.cjs`).
- Laboratorio: 23 de 23 (1 nueva en `motor.test.cjs`).
- App: 320 de 320.
- Los tres conjuntos de `evaluar.cjs` (regresión, desarrollo, ronda 2): mismos resultados que antes; ningún caso de un turno empeoró.
- Paquete del navegador: 97 KB comprimido (límite 160 KB).

NO VERIFICADO: el laboratorio en el celular y con voz. Se probó el mismo camino en Node con los alumnos ficticios del laboratorio.
