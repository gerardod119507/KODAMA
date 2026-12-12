# Ronda 4, checkpoint 3: preguntas sobre la agenda

Fecha: 2026-12-12 (Bolivia). Base: `c0969a4`.

## Qué cambió

Antes, cualquier pregunta respondía «Hay N alumnos en el catálogo». Ahora KODAMA **lee la agenda** (solo lectura) y responde:

- «¿Qué clases tengo mañana?» / «¿Qué tengo el lunes?» → la lista del día, con nombres de alumnos y horas.
- «¿Qué horas tengo libres mañana por la tarde?» → los huecos (mañana 7–12, tarde 12–19, noche 19–22; sin tramo, de 7 a 22).
- «¿Estoy libre mañana a las 11:30?» → sí o no, y qué hay a esa hora. En una pregunta, una hora sin «mañana/tarde» se toma dentro de la jornada (solo se lee, no se agenda nada con eso).
- «¿Cuándo es la clase de Valeria?», «¿A qué hora termina la de Rodrigo?».
- Preguntas de seguimiento: «¿Y el lunes?», «¿Y a las 13:00?», «¿A qué hora termina?».
- Lo consultado se recuerda **un turno**: «agenda ahí a Mateo…», «ese día», «a esa hora».

La lectura usa las mismas dos acciones que ya usaba el validador (`listarBloquesRango` y `listarAlumnos`) y copia solo horario, título, área y nombres. No se agregó ninguna acción nueva ni se escribe nada. En modo ficticio, el laboratorio trae una agenda inventada **pasado mañana** (Cálculo II 9–10, Elena Rojas 11–12, Nicolás Flores 18–19:30) y el día siguiente (Ana Pérez 10–11). Mañana queda libre porque la prueba automática de Chromium agenda clases mañana.

## Examen

| | CP1 | CP2 | CP3 |
|---|---:|---:|---:|
| 28 originales | 1/28 · 54/150 | 18/28 · 106/150 | **26/28 · 140/150** |
| Control CP2 (8) | — | 8/8 | 8/8 |
| Control CP3 (4, nuevas) | — | — | **4/4 · 14/14** (2/4 y 9/14 en la primera pasada) |
| Total | — | 26/36 | **38/40 · 193/203 (95,1 %)** |

En la primera pasada de las 4 conversaciones de control fallaron «¿estoy libre a las 11:30?» (la hora sin mañana/tarde), «¿y a las 13:00?», «¿a qué hora termina?» sin nombre y «ese día» después de «¿cuándo es la clase de…?». Se corrigieron con reglas generales y queda anotado.

Las 2 conversaciones que faltan (C07 y C26) son de nombres: checkpoint 4.

## Pruebas

- `v2`: 164 de 164 (5 nuevas en `consultas.test.cjs`).
- Laboratorio: 26 de 26 (2 nuevas en `motor.test.cjs`, 1 en `decisiones.test.cjs`). La prueba que fija la lista de funciones del adaptador real ahora incluye `listarAgenda`; la nueva prueba comprueba que solo usa las dos acciones permitidas y no copia notas, lugar ni teléfonos.
- App: 320 de 320.
- `evaluar.cjs` (3 conjuntos): igual que antes.

NO VERIFICADO: el modo «Mi agenda (solo lectura)» con tus datos reales y el celular. Se probó con agenda sintética.
