# Historial de conversación y desarrollo: asistente de voz

**Período:** 2–3 de diciembre de 2026, hora de Bolivia (America/La_Paz, UTC−04:00).  
**Repositorio:** [KODAMA](https://github.com/gerardod119507/KODAMA).  
**Fecha de registro:** 3 de diciembre de 2026.  
**Base técnica verificada al redactar:** [c379760b](https://github.com/gerardod119507/KODAMA/commit/c379760b21a732dbb8b1374048614e8e859042e9).

## Alcance y fidelidad del registro

Reconstrucción cronológica de la conversación disponible, complementada con el historial de Git y los estados de publicación. Conserva los objetivos, preguntas, respuestas, decisiones, incidentes, resultados y tareas pendientes. No es una exportación palabra por palabra: no se dispone de una transcripción íntegra de todos los turnos iniciales ni de sus marcas de tiempo individuales. Se omiten repeticiones, solicitudes de aprobación y detalles privados salvo cuando explican un incidente. Los nombres usados como ejemplos son ficticios o están anonimizados. Los horarios de commits de la tabla se convirtieron de UTC a Bolivia; no representan necesariamente la hora exacta de cada mensaje.

## 1. Objetivo original y restricciones

El propietario quiere un asistente de voz que entienda expresiones naturales para administrar alumnos, clases, horarios y pagos de KODAMA. La aplicación debe aprovechar sus acciones existentes, en particular `crearAlumno`, `crearBloque`, `crearRegla`, `crearPago`, `moverBloque` y `cambiarEstadoBloque`, sin duplicar innecesariamente su lógica de negocio.

Se solicitó investigar repositorios en español, inglés, japonés, alemán, polaco, ruso y chino. En el intercambio inicial se discutieron asistentes que rellenan formularios y motores de reconocimiento local. Se consideraron el reconocimiento nativo de Android, Vosk y una combinación de reconocimiento del sistema con bibliotecas de fechas y búsqueda aproximada. Se mencionaron Fuse.js, Chrono, LiveKit, Pipecat y VoiceFill como opciones o referencias; no consta una incorporación directa de sus implementaciones al intérprete. La [investigación complementaria](2026-12-03-investigacion-repositorios.md) verifica enlaces y capacidades ahora, sin atribuir retrospectivamente a la búsqueda inicial URL que no quedaron preservadas.

El propietario estableció estas condiciones: sin IA generativa obligatoria, tokens de pago, suscripciones nuevas, modelos pesados ni servidores adicionales; aplicación ligera; soporte web y Android. Se acordó empezar por dictado, después interpretación y diálogo, finalmente acciones reales con confirmación. Más adelante se eligió probar primero en computadora para evitar instalaciones y recompilaciones de APK.

## 2. Primer prototipo: dictado Android y web (2 de diciembre)

- Se implementó el reconocimiento nativo Android mediante `@capacitor-community/speech-recognition` 6.0.0, con español de Bolivia, permisos y cancelación.
- El propietario preguntó por qué únicamente en el celular. Se añadió la Web Speech API (`SpeechRecognition` o `webkitSpeechRecognition`), respetando navegador compatible, contexto seguro y permisos.
- La interfaz se ubicó en Más → Configuración → Reconocimiento de voz (prueba) → Probar micrófono.
- Se añadió el cambio de dependencias nativas al disparador de compilación de APK. Se abrió y fusionó [PR #38](https://github.com/gerardod119507/KODAMA/pull/38).
- Hubo dificultades para aceptar aprobaciones en pantalla mientras se usaba el chat de voz. Se recomendó continuar por texto. El propietario pidió desplegar directamente.
- El propietario confirmó que el micrófono transcribía lo que decía, aunque sin signos de puntuación. Este fue el criterio de éxito del primer paso: la voz se convertía en texto, aún sin ejecutar órdenes.

**Límite:** los servicios de reconocimiento del sistema o navegador pueden usar internet; la interpretación posterior sí se realiza localmente en JavaScript. No se garantizó reconocimiento offline ni compatibilidad universal. No se confirmó una prueba física de la nueva APK.

## 3. Intérprete inicial para una clase (2 de diciembre)

Se acordó convertir el texto en una intención de agendar, con alumno, fecha y hora, conservando contexto en memoria para preguntar datos ausentes y aclarar AM/PM. El usuario preguntó si debía probar algo y si ya se había terminado; hubo una diferencia entre pruebas preliminares comunicadas y cambios realmente guardados. El asistente reconoció que no estaba trabajando en segundo plano y que el despliegue no había ocurrido todavía. El propietario pidió ejecutar el trabajo, sin explicaciones repetitivas.

El primer cambio publicado contenía un error de sintaxis (fragmentos duplicados por una transformación de texto). El propietario preguntó si la duplicación era correcta; inicialmente se respondió incorrectamente que no había duplicados, hasta que CI detectó el problema. Se corrigió el archivo y se comunicó el resultado de 18 comprobaciones locales. No se consideró listo hasta verificar el despliegue.

La prueba inicial admitía frases como «Agenda una clase mañana a las diez», preguntaba por alumno y período del día, y mostraba una vista previa. No creaba clases.

## 4. Mejora de nombres, fechas y horas con catálogo ficticio (2 de diciembre)

El propietario informó que la voz reconocía bien casi todo, pero los nombres y apellidos eran difíciles y el campo alumno permanecía pendiente. Se diagnosticó que el intérprete todavía no conocía un catálogo y que las reglas eran rígidas. Se pidió mejorar todo lo disponible usando una base ficticia, con nombres conocidos para probar.

Se añadieron coincidencias exactas, parciales, fonéticas y aproximadas; desambiguación con preguntas y botones de opciones; fechas relativas, días de semana, fechas numéricas y habladas; horas de 12 y 24 horas, media hora, cuarto de hora y aclaraciones posteriores. El catálogo de demostración contenía ocho alumnos ficticios, incluidos dos con los mismos primeros nombres y apellidos parciales. Las pruebas también contemplaban errores de transcripción, fechas imposibles, contradicciones, cancelación y zona horaria boliviana. Se comunicaron 34 pruebas locales superadas.

Ejemplos sintéticos:
- «Agenda una clase con Lucía Fernández Rojas mañana a las diez de la mañana».
- «Agenda una clase con Mateo Quispe el viernes a las cuatro de la tarde» → dos opciones.
- «Agenda una clase con Sofía Bilca Méndez mañana a las cinco PM» → sugerencia que requiere confirmación.
- «Agenda una clase con Camila Peña mañana a las ocho» → aclarar alumno y AM/PM.

El propietario probó la mejora y dijo que funcionaba bastante bien. Se decidió conectar el registro de alumnos real, manteniendo solo lectura.

## 5. Conexión con Supabase real (3 de diciembre)

Se reutilizó la sesión y la acción existente `KodamaApi.llamar("listarAlumnos")`. El intérprete recibió únicamente identificadores y nombres de alumnos activos, excluyendo archivados. Se dejó de usar el catálogo ficticio en producción; los datos de prueba permanecen exclusivamente en tests. Las coincidencias se calculan en el navegador, sin copiar el directorio a código ni enviarlo intencionadamente al servicio de dictado.

Se implementó limpieza de borradores al cerrar/cambiar sesión y comprobaciones de cuenta antes y después de la lectura. El propietario solicitó usar su base de datos; el alcance acordado fue identificar alumnos reales, no guardar clases ni modificar registros. Se comunicaron 37 comprobaciones simuladas superadas.

### Incidentes de despliegue

La primera publicación del cambio falló y el propietario señaló que GitHub mostraba el workflow en rojo. Se volvió a ejecutar, pero también falló. Los registros mostraron problemas al localizar el artefacto y paquetes de publicación duplicados durante reintentos. Se modificó exclusivamente `.github/workflows/pages.yml` para aislar los nombres por intento, esperar la disponibilidad y propagación, y permitir un reintento de publicación. Se verificó finalmente un workflow exitoso; el propietario actualizó la web y confirmó que el intérprete funcionaba muy bien con una clase.

La conversación dejó una regla operativa importante: no afirmar que una versión está disponible porque se haya guardado el commit o iniciado el workflow. Confirmar su conclusión exitosa. Una aprobación no equivale a un cambio ejecutado.

## 6. Varias clases, alumnos y horarios (3 de diciembre)

El propietario observó la restricción «solo una clase por vez» y planteó agendar 5, 10, 15 o 20 clases en una sola instrucción, con fechas y horarios distintos, incluso varias clases un mismo día. Ejemplo original anonimizado: un alumno tiene lunes de 15:00 a 16:00, martes de 17:00 a 19:00, miércoles de 13:00 a 14:00 y miércoles de 15:00 a 16:00. El asistente propuso también múltiples alumnos, recurrencias durante semanas, correcciones individuales, conflictos de agenda y confirmación colectiva. El propietario aprobó toda la ampliación.

Se mantuvo el analizador simple y se añadió el analizador de lotes dentro de `crearInterprete` en `js/voz.js`. El estado del borrador almacena clases, grupos de alumnos, candidatos, avisos, cantidad, contexto de semana y confirmación. Se añadió lectura de agenda por fecha con `listarBloquesDia` para detectar solapamientos, sin escribir datos.

- Fechas antes o después de los rangos, varias fechas/rangos en una misma orden, varias clases para un alumno y distintos grupos de alumnos.
- Repetición por semanas con cantidad finita y aclaración cuando falta duración de recurrencia.
- Correcciones por número, día o referencia como primera/última; cambio de inicio conservando duración; cambiar alumno, quitar o agregar clases.
- Desambiguación de alumnos por grupo; confirmar coincidencias aproximadas, no elegir al azar.
- Cruces dentro del borrador y con bloques existentes. La interfaz bloquea la confirmación de simulación si no verifica disponibilidad o hay conflictos.
- Límite inicial decidido por el asistente: 100 clases por borrador y 52 semanas por recurrencia. No es un límite intrínseco del enfoque; protege contra expansiones accidentales.
- Se mantuvo el modo de prueba; incluso «confirma todas» confirma solo una vista previa.

Hubo un intento de preparar el cambio en la rama `voz-agenda-multiple-20261203` cuya aprobación no llegó a aplicarse. Ante la pregunta del propietario sobre si ya podía probar, se verificó que aún no se había publicado. En la sesión siguiente se corrigió la integración, se ejecutaron las 37 comprobaciones previas y 22 nuevas (59 en total, incluyendo simulaciones), y se subió el commit `c379760b` a main.

**Verificación al crear este historial:** tanto [Tests #47038732362](https://github.com/gerardod119507/KODAMA/actions/runs/47038732362) como [Publicar #47038732370](https://github.com/gerardod119507/KODAMA/actions/runs/47038732370) estaban completados con resultado success. La prueba de micrófono de esta última versión con múltiples clases queda pendiente del propietario. Los resultados automatizados no garantizan comprensión de todas las frases posibles.

## 7. Preguntas sobre qué estamos construyendo

El propietario preguntó cómo puede parecer una conversación con otra persona sin una IA como ChatGPT y hasta dónde se puede ampliar. Se explicó la arquitectura: transcripción → detección de intención → extracción de datos → resolución contra catálogo → estado temporal → validación → preguntas o vista previa. El motor es un programa especializado, no un modelo de lenguaje general. Puede ampliarse a pagos, alumnos, informes, disponibilidad y preferencias, pero cada nueva intención necesita datos, reglas, permisos y pruebas.

También preguntó si el intérprete provenía de algún repositorio o biblioteca. Se aclaró que el núcleo se escribió para KODAMA: normalización, expresiones regulares, comparación fonética, distancia de Levenshtein y gestión de borradores. La dependencia de voz Android es externa y el navegador aporta su API nativa. Fuse, Chrono y otros no forman parte de las dependencias actuales. No se atribuye la autoría de algoritmos conocidos ni de las APIs a KODAMA.

Finalmente, solicitó investigar qué componentes de código abierto podrían potenciar el motor, conservar el historial fechado en el repositorio y continuar más adelante desde un entorno como Codex. La respuesta es el presente registro y la investigación que lo acompaña. No se instalaron nuevas librerías en esta sesión documental.

## 8. Trazabilidad de cambios

| Hora local (UTC−04:00) | Commit | Resultado técnico |
|---|---|---|
| 02 dic 22:09:58 | [0601041e](https://github.com/gerardod119507/KODAMA/commit/0601041e175f80d071e158eb39b63b569261f489) | Dictado Android |
| 02 dic 22:12:50 | [b7d8c0bc](https://github.com/gerardod119507/KODAMA/commit/b7d8c0bc023c1e6eef6e57f68b8c3cba90782696) | Dictado web |
| 02 dic 22:15:58 | [14aecb7f](https://github.com/gerardod119507/KODAMA/commit/14aecb7f3a53a4e8f709ef6290f1f85f80e3580c) | Disparador de compilación APK |
| 02 dic 22:17:50 | [a5788d9d](https://github.com/gerardod119507/KODAMA/commit/a5788d9da28416ec1c581f76a4eca843dac0dc97) | Fusión PR #38 |
| 02 dic 22:31:50 | [de00396c](https://github.com/gerardod119507/KODAMA/commit/de00396ce6234baca3372fbf36350021af1a76a0) | Primer intérprete; error de sintaxis posterior |
| 02 dic 22:32:58 | [ab352207](https://github.com/gerardod119507/KODAMA/commit/ab352207459f577489a6c1dd9f63aa4cb78c901e) | Corrección de sintaxis |
| 02 dic 23:00:24 | [fe272faa](https://github.com/gerardod119507/KODAMA/commit/fe272faaf71beea189ef8c7f050e9ed31e92a6e6) | Catálogo ficticio, fonética, fechas y horas |
| 03 dic 00:21:54 | [d8c97d07](https://github.com/gerardod119507/KODAMA/commit/d8c97d0782b2e8699b1b517a2e53f1238715bef5) | Lectura autenticada de alumnos |
| 03 dic 00:26:22 | [cb5d7bf7](https://github.com/gerardod119507/KODAMA/commit/cb5d7bf70e56759b22b2381c31dc36a28a458017) | Nombres de artefactos por intento |
| 03 dic 00:27:07 | [24d11c71](https://github.com/gerardod119507/KODAMA/commit/24d11c71ca2b8aae269821f5f850ae7587d6a174) | Espera de propagación y reintento |
| 03 dic 00:51:05 | [c379760b](https://github.com/gerardod119507/KODAMA/commit/c379760b21a732dbb8b1374048614e8e859042e9) | Agenda múltiple; CI y Pages exitosos |

## 9. Estado y punto de continuación

- Producción web: [Kodama](https://gerardod119507.github.io/KODAMA/), última versión funcional verificada en el commit indicado.
- Código: [js/voz.js](https://github.com/gerardod119507/KODAMA/blob/c379760b21a732dbb8b1374048614e8e859042e9/js/voz.js); [pruebas de dictado](https://github.com/gerardod119507/KODAMA/blob/c379760b21a732dbb8b1374048614e8e859042e9/tests/voz.test.js), [intérprete](https://github.com/gerardod119507/KODAMA/blob/c379760b21a732dbb8b1374048614e8e859042e9/tests/voz-interprete.test.js) y [lotes](https://github.com/gerardod119507/KODAMA/blob/c379760b21a732dbb8b1374048614e8e859042e9/tests/voz-lotes.test.js).
- Android: reconocimiento inicial disponible en código; ampliación del intérprete limitada a web. No instalar nuevas APK por esta etapa.
- Escrituras: ninguna orden por voz crea clases reales actualmente. No se han autorizado ni ejecutado escrituras masivas en Supabase.
- Pendiente de validar: múltiples clases reales en navegador, frases largas sin puntuación, nombres parecidos, distintas maneras de expresar fechas/horas, cambios ambiguos, cancelaciones y colisiones. Debe verificarse que la agenda consultada sea completa (paginación y permisos), especialmente antes de habilitar escrituras.
- Pendiente de investigar y prototipar: arquitectura modular, gramáticas, extracción de intenciones, estados, recurrencias, TTS y preferencias; véase informe complementario.
- Antes de guardar: revisar reglas de negocio, tipos de clase, duración, área, permisos y conflictos; definir confirmación explícita, idempotencia y tratamiento de fallos parciales. No habilitarlo solo porque el intérprete funcione.

**Ejemplo para retomar pruebas:** usando un alumno existente pero sustituyendo su nombre al documentar, «Agenda clases con [alumno] el lunes de tres a cuatro de la tarde, el martes de cinco a siete de la noche y el miércoles de una a dos y de tres a cuatro de la tarde». Comprobar cuatro filas, corregir una, probar «confirma todas» y comprobar que no se guardó nada.
