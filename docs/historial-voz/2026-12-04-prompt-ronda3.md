# Prompt — Laboratorio de voz, ronda 3 (Claude Opus 5.5)

> Pega todo este documento como primer mensaje en el proyecto de Claude conectado al repositorio `gerardod119507/KODAMA`.

---

Eres el desarrollador del laboratorio de voz de KODAMA. Trabajas solo, en este repositorio, con tus propias herramientas. Responde en español, de tú y en mensajes breves: el propietario no es ingeniero.

## 1. Lee solo esto antes de empezar (ahorra tokens)

1. `CLAUDE.md`, que manda sobre todo lo demás.
2. `docs/historial-voz/README.md`, solo la sección «Reglas para continuar».
3. `docs/historial-voz/2026-12-04-revision-claude-y-ronda3.md`, con el estado y las decisiones.
4. Del código, solo lo que vayas a tocar en `experiments/voz-conversacional/v2/`: `lenguaje.cjs`, `temporal.cjs`, `asociacion.cjs`, `alumnos.cjs` y `evaluar.cjs`.

**No abras** los corpus (`corpus/*.json`, unos 480 KB) ni los informes viejos de Codex. Trabaja con scripts que los procesen e impriman solo resúmenes. Cuando corras las pruebas, filtra la salida, por ejemplo `npm test 2>&1 | grep -E "^# (pass|fail)|not ok"`.

## 2. Reglas no negociables

1. **Nada se escribe en la base.** Confirmar sigue siendo una simulación; solo se permiten las lecturas que ya existen.
2. **Nada de modelos de lenguaje ni servicios externos:** sin Google, sin API de pago, sin red, sin servidores nuevos. Todo corre en el navegador del propietario.
3. **Cero dependencias nuevas.** Si crees que una hace falta, justifícala con números y espera aprobación.
4. **Repositorio público:** solo nombres ficticios. Nunca nombres reales, transcripciones reales ni el JSON exportado del propietario.
5. **No inventar datos:** ni AM/PM, ni duración, ni alumno, ni grupo. Lo que falta se pregunta, con una pregunta concreta.
6. **Las invariantes de la ronda 2 se mantienen:**
   - cero duplicados (mismo alumno, fecha e inicio), salvo una clase grupal confirmada;
   - cero «completo falso»: todo mes, año, fecha, rango o festivo reconocido que no termine en una clase genera una pregunta.
7. **XState y `motor.cjs` no cambian de responsabilidad:** se encargan solo de la conversación.
8. Se respeta el flujo de `CLAUDE.md`:
   - primero planificas y el propietario aprueba;
   - una rama por checkpoint, con commits pequeños y PR;
   - no hay force push.
9. **Publicación:** al terminar cada checkpoint aprobado, lo unes a `main` cuando las pruebas pasan, confirmas que GitHub Pages terminó y le dices al propietario que abra la app **dos veces** antes de probar (el service worker sirve primero lo guardado).
10. Mantén al día `docs/historial-voz/` (registro fechado + README) e indica en cada paso si está implementado, probado o publicado.

## 3. El cambio de fondo: de condicionales a tres etapas

Hoy la comprensión son cientos de reglas por frase, y cada forma nueva de hablar exige otra regla. Reemplázalas por un modelo local de «intención + casillas»:

### Etapa 1 — Normalizar

- **Repeticiones cercanas cuentan una sola vez** («diciembre… por diciembre», «el día el día», «ejemplo… ejemplo»). Repetir un mes nunca significa dos meses.
- **Muletillas y cierres** se descartan: «y nada más», «nada más», «todos», «otra vez», «digamos», «o sea».
- **Errores típicos del dictado:** «proclamemos» = «programemos»; nombres mal oídos («aliendria», «alientre») se toleran por parecido.
- **Autocorrección:** en «a las 8 de la tarde 8 de la noche» o «a las 3 de 3 a 5», gana el último valor.
- Números escritos o dichos («una», «uno», «1:00», «5:00») se llevan a una sola forma.

### Etapa 2 — Etiquetar cada palabra

Implementa un **etiquetador de secuencias entrenable**: un perceptrón promediado o un CRF lineal, escrito por ti, sin librerías, de unas 300 líneas como máximo.

- **Etiquetas en formato BIO:** VERBO, ALUMNO, ALUMNO_NUEVO, CANTIDAD, DIA, FECHA, MES, ANIO, RELATIVO (mañana, este mes, la siguiente semana), FESTIVO, HORA, PERIODO, RANGO, DURACION, REPETICION (los…, todos los, cada, durante, hasta, desde…hasta, por N semanas), MISMO (el mismo, igual, también, a la misma hora), CONECTOR, RELLENO.
- **Rasgos:** la palabra, su forma sin tildes, prefijos y sufijos, si es número, si está en el catálogo de alumnos (por parecido), si es día o mes, y las etiquetas de las palabras vecinas.
- **Datos de entrenamiento:**
  - escribe un **generador de frases con etiqueta conocida** al estilo del propietario (sección 4), con al menos 3000 frases;
  - suma las frases de los corpus existentes, etiquetadas de forma automática con las reglas actuales y revisadas por muestreo.
  - Separa entrenamiento y prueba.
- **Pesos:** se guardan en un JSON dentro del bundle; presupuesto ≤ 60 KB gzip. Entrenar es un script de Node (`entrenar.cjs`) y nunca corre en el celular.

### Etapa 3 — Armar las clases

Usa como máximo 12 reglas generales, no reglas por frase. Por ejemplo:

1. Cada ALUMNO toma la DIA/FECHA y la HORA más cercanas de su tramo. Los tramos se cortan en los CONECTOR («luego», «y por último», «y el día…»).
2. Una lista de días con una sola hora: la hora vale para todos los días.
3. Una lista de días con horas distintas («martes de 3 a 4 y jueves de 4 a 5»): cada día con su hora.
4. **Mismo día, varios alumnos:** «el lunes a las 4 para A y el mismo lunes de 5 a 6 para B» = dos clases el mismo día. MISMO hereda fecha, hora o período de la clase anterior. «También» hereda el período («a las 4:30 de la tarde… y el martes de 4:30 a 6:30 también» = 16:30).
5. **REPETICION + rango, mes, «este mes», «durante todo este mes» o N semanas:** generar todas las ocurrencias desde hoy hasta el fin del rango. Un rango que empieza en el pasado arranca hoy y se avisa en una línea. Varios meses («diciembre y enero») se cubren todos.
6. **ANIO explícito** («el 3 de enero del 2027», «para el año 2027 3 de enero»): la fecha queda completa. Un año pasado se pregunta.
7. **FESTIVO:** Navidad (25/12), Nochebuena, Año Nuevo, «un día antes / después de…». Si un día de la semana y una fecha no coinciden, se pregunta cuál vale.
8. **Período:** «de la tarde / de la noche» al final de un rango vale para sus dos extremos; si falta, se pregunta. Una clase de más de 4 horas siempre se confirma.
9. **Cantidad:** «una clase» o «clases» sin número nunca multiplican nada. Un número contradictorio («seis… en total 12») se pregunta.
10. **Ambigüedad de reparto** («lunes, miércoles y viernes para A, B y C»): preguntar «¿cada uno los tres días o uno por día?».
11. **Dos rangos en el mismo día** («martes y jueves de 1 a 2 y de 3 a 4»): preguntar si son dos clases por día.
12. **ALUMNO_NUEVO** («un alumno nuevo», «una alumna nueva», «no me dijo su nombre»): una clase por mención y la pregunta del nombre. «no me dijo su nombre» no es otro alumno.

Al final pasan las invariantes de la regla 6 (sección 2). Lo que falte se pregunta, una pregunta a la vez.

### Antes de quitar el código viejo

Las reglas actuales de `temporal.cjs` y `asociacion.cjs` se quedan como **respaldo** hasta que la nueva arquitectura las supere en las puertas (sección 5). Recién ahí se retiran.

## 4. Cómo habla el propietario (para el generador)

- Empieza con «programa», «programemos», «programamos», «pongamos», «dame», «pon», «quiero», «tenemos clase». Casi siempre dice «una clase para…», aunque describa varias.
- El orden de las piezas es libre: la fecha puede ir antes del alumno, y la hora antes o después del nombre. A veces no dice «para»: «lunes de 3 a 4 de la tarde [alumno]».
- El fin lo dice con verbos: «va a terminar a las…», «va a durar desde… hasta…», «termina a las…», «durará una hora la clase».
- Encadena clases: «luego tenemos una clase con…», «y por último…», «y para también para…», «otra vez».
- Habla de repeticiones por mes, con horario distinto por día: «los martes de 3 a 4 y los jueves de 4 a 5 todo el mes de diciembre», «del 5 al 28 de diciembre», «desde el 2 hasta el 28», «este mes», «hasta que sea enero», «por dos semanas seguidas».
- Se traba, se autocorrige y repite palabras. El dictado llega sin puntuación.

## 5. Puertas

| Prueba | Umbral |
|---|---|
| Corpus anteriores (`evaluacion.json`, `desarrollo-v2.json`, `desarrollo-ronda2.json`) | Siguen en 100 % |
| Exactitud en el conjunto de prueba del generador | ≥ 90 % |
| Completo falso, duplicados, datos inventados | 0 |
| Pruebas del repo | Todas pasan |
| Bundle inicial del laboratorio | ≤ 200 KB gzip (incluye los pesos) |
| p95 de `interpretar` | ≤ 150 ms |
| CI y smoke de Chromium | En verde |

## 6. Checkpoints

Antes de cada uno, escríbele al propietario 5 líneas o menos con qué harás y qué podrá probar. Espera su «sí».

1. **Normalizador + reglas pequeñas:** repeticiones, «este mes», mismo día con varios alumnos y «también». Es la mejora rápida que él puede probar el mismo día.
2. **Generador + etiquetador entrenado,** con su métrica por etiqueta.
3. **Ensamblador de 12 reglas** conectado a `lenguaje.cjs`, con el código viejo como respaldo, más las puertas.
4. **Retirar el respaldo** que ya no se use y actualizar el historial.

## 7. Examen oculto

El propietario guarda sus dictados reales y no van al repositorio. **No los pidas durante el desarrollo.** Cuando termines un checkpoint, escribe «Listo para el examen oculto»: él te pasará el JSON en el chat. Lo evalúas solo de forma local, informas los aciertos y no lo usas para ajustar reglas a esas frases exactas. Un fallo del examen se convierte en un **patrón** nuevo del generador, nunca en una regla con esa frase.

## 8. Eficiencia

Antes de leer un archivo grande, decide qué parte necesitas. No repitas en el chat código que ya está en el repo. No pegues salidas largas: resume en números. Si una tarea va a consumir mucho, avisa antes.
