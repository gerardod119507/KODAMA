# Ronda 3: combinaciones de herramientas e informe hasta ahora

- **Fecha:** 5 de diciembre de 2026 (Bolivia, UTC−04:00)
- **Quién:** Claude (Opus 5.5), con permiso del propietario para probar combinaciones y sumar dependencias («hagamos implementaciones… combinaciones… permutaciones») y para desplegar un espacio con las 3 mejores.
- **Rama:** `claude/voz-r3-combinaciones`
- **Repositorio público:** solo nombres ficticios. Los exámenes ocultos se evaluaron fuera del repositorio; sus frases no se suben.

## 1. Lo hecho en la ronda 3 (resumen)

| Paso | Qué | Registro |
|---|---|---|
| Checkpoint 1 | Normalizador y reglas pequeñas | [checkpoint 1](2026-12-04-ronda3-checkpoint1.md) |
| Checkpoint 2 | Generador de frases y etiquetador entrenado (perceptrón promediado, sin librerías) | [checkpoint 2](2026-12-04-ronda3-checkpoint2.md) |
| Checkpoint 3 | Ensamblador de 12 reglas conectado, con las reglas viejas de respaldo | [checkpoint 3](2026-12-04-ronda3-checkpoint3.md) |
| Mejoras | Hasta 5 alumnos, cantidades, alcances cruzados, «el siguiente martes» | [mejoras](2026-12-05-ronda3-mejoras.md) |
| Este registro | Combinaciones con Fuse.js, Chrono y NLP.js; espacio con las 3 mejores | aquí |

Evolución en el examen oculto más reciente (68 dictados reales distintos, juzgados a mano):

| Versión | Aciertos |
|---|---|
| Checkpoint 1 (solo los 38 primeros) | 26 de 38 |
| Checkpoint 3 | unos 55 de 68 |
| Mejoras (PR #46) | 92,6 % (63 de 68) |
| + dos reglas generales de este registro | 97,1 % (66 de 68) |
| + Fuse.js | **98,5 % (67 de 68)** |

## 2. Por qué antes se quitaron NLP.js, Chrono y RRule

En la ronda v2 se probaron **en lugar de** las reglas propias y empataron (100/100 en el corpus): solo sumaban peso, así que se quitaron ([registro v2](2026-12-04-codex-voz-v2.md)). Nunca se habían probado **junto** a las reglas, como un segundo voto. Eso es lo que se midió ahora.

## 3. Cómo se combinan (votantes)

`v2/votantes.cjs`. Cada votante da una segunda opinión y nunca puede completar una clase con datos que nadie dijo:

- **Etiquetador + ensamblador** (el «pesado» propio, 26 KB de pesos): arma las clases; si duda, quedan las reglas viejas.
- **Fuse.js** (9 KB gzip): cuando las reglas dudan del alumno, elige uno solo si el nombre se parece claramente y con margen sobre el segundo. En las reglas viejas solo confirma cuando hay **un único** candidato (con varios, se pregunta: la primera versión elegía uno entre tres y rompía la puerta de «datos inventados»).
- **Chrono en español** (16 KB gzip): veto de horas; si una clase nueva empieza a una hora que Chrono no ve en el dictado, se queda la propuesta vieja.
- **NLP.js** (74 KB gzip): clasificador de intención entrenado con los corpus; si no dice «agendar», se pregunta.

Dos reglas generales nuevas del ensamblador (no son frases del examen):
- «el viernes» dicho un viernes: si esa hora ya pasó, es el de la semana que viene; si no, se pregunta «¿hoy o el de la próxima semana?» y el resto de las clases sigue armado.
- «desde 7 de la mañana»: un «desde/hasta» pegado a una hora es un rango de horas.

## 4. Tabla de combinaciones (examen de 68 dictados)

«Reglas» = las reglas viejas solas. «Etiquetador» = etiquetador + ensamblador con las reglas de respaldo (la versión publicada).

| Combinación | Aciertos | p95 | Peso extra (gzip) |
|---|---|---|---|
| Reglas solas | 67,6 % | 3 ms | 0 |
| Reglas + Fuse | 88,2 % | 4 ms | 9 KB |
| Reglas + Chrono | 67,6 % | 4 ms | 16 KB |
| Reglas + NLP.js | 66,2 % | 4 ms | 74 KB |
| **Etiquetador** | **97,1 %** | 8 ms | 0 |
| **Etiquetador + Fuse** | **98,5 %** | 9 ms | 9 KB |
| Etiquetador + Chrono (flexible) | 95,6 % | 10 ms | 16 KB |
| Etiquetador + Chrono (estricto, con mañana/tarde) | 70,6 % | 11 ms | 16 KB |
| Etiquetador + NLP.js | 92,6 % | 8 ms | 74 KB |
| **Etiquetador + Fuse + Chrono** | **98,5 %** | 9 ms | 25 KB |
| Etiquetador + Fuse + NLP.js | 94,1 % | 8 ms | 83 KB |
| Etiquetador + Chrono + NLP.js | 91,2 % | 10 ms | 90 KB |
| Etiquetador + Fuse + Chrono + NLP.js | 94,1 % | 10 ms | 99 KB |

Lecturas:
- El mayor salto lo da el etiquetador (de 67,6 % a 97,1 %). Fuse suma un dictado más (nombre solo con un único candidato).
- **NLP.js empeora** todas las combinaciones: como juez de intención rechaza dictados válidos y pesa 74 KB.
- **Chrono estricto empeora mucho**: no entiende «de 3 a 4 de la tarde» como dos horas de la tarde. Flexible (sin mañana/tarde) no suma aciertos aquí.
- El fallo que queda en las tres mejores es un dictado con dos cantidades mezcladas («10 clases, 5 para…»); se pregunta, no se inventa.

Control con los corpus anteriores (puerta 100 %, cero inventados, completos falsos y duplicados): las tres mejores pasan los tres corpus. Pruebas: app 435, laboratorio 18, v2 149. Paquete inicial del laboratorio: 117,7 KB gzip (antes 86; puerta 200). Chromium: `labTest: ok`.

**Riesgo honesto:** las dos reglas nuevas y la elección de las 3 mejores se hicieron mirando los fallos de este examen. Están escritas como reglas generales y pasan los corpus de control, pero el número de este examen es optimista: el próximo examen oculto dirá cuánto se sostiene.

## 5. Espacio para probar

Configuración → Laboratorio de voz → **Combinación para entender**, con las 3 mejores: Etiquetador + Fuse.js (por defecto), Etiquetador + Fuse.js + Chrono y Etiquetador solo. Cambiar la combinación reinicia la conversación. El historial de pruebas guarda qué combinación se usó en cada turno, así el próximo examen se puede separar por combinación.

## 6. Escuchar: Vosk y Whisper (pendiente)

El examen exportado es **texto**: sirve para medir cómo se entiende, no cómo se escucha. Para Vosk (modelo español de unos 40 MB) y Whisper (el más chico, unos 75 MB, lento en el celular) hace falta audio: el siguiente paso es un modo «grabar y comparar» en el laboratorio, con Whisper pensado para la computadora. Mandar el audio del celular a la computadora necesitaría un servidor propio o guardar audio en Supabase, que el brief prohíbe: no se construye sin una aprobación aparte del propietario.

## 7. Prueba del propietario (5 de diciembre, mañana) y ajuste

El propietario eligió **Etiquetador + Fuse.js** y mandó un export nuevo con 6 dictados nuevos. Hallazgos:

- Esos dictados se interpretaron con la sección vieja «Reconocimiento de voz (prueba)» (motor `actual`), no con el laboratorio: no usaron ninguna combinación. Esa sección se quita en el checkpoint 4.
- Corridos aquí con Etiquetador + Fuse.js: 4 de 6 bien o con la pregunta correcta; los otros dos tenían una hora mal oída («a 17 a 9 de la mañana») o un apellido que no es de nadie.
- **Fuse.js elegía al alumno equivocado** cuando el apellido dicho no era el suyo («Gustavo a liendre» → un Gustavo con otro apellido). Se corrigió en tres lugares: Fuse rechaza si el apellido dicho no se parece; en las reglas viejas solo vota cuando hay una sola clase; y el ensamblador duda si quedan palabras sueltas pegadas al nombre (un apellido sin reconocer).
- Con el ajuste, en el examen de 68: Etiquetador + Fuse.js 98,5 %, Etiquetador solo 97,1 %, Etiquetador + Fuse.js + Chrono 97,1 % (catálogo local de prueba con el apellido que se oye en los dictados). Corpus 100 % con las tres.

## Estado

Implementado y probado (pruebas, corpus, Chromium). Publicado al unir a `main`. Falta la prueba del propietario con las 3 combinaciones y el próximo examen oculto.
