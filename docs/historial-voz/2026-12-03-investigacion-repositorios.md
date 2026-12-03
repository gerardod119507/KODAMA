# Investigación: motor conversacional ligero de KODAMA

**Fecha:** 2026-12-03 (Bolivia).  
**Estado:** investigación documental; no se han instalado, ejecutado ni medido las bibliotecas propuestas en KODAMA.  
**Contexto:** [historial de conversación](2026-12-03-historial-conversacion.md).

## 1. Pregunta y conclusión

¿Cómo convertir el intérprete de voz actual en un asistente conversacional especializado, sin un LLM obligatorio, sin nuevas suscripciones, sin servidores adicionales y sin aumentar innecesariamente el tamaño de la aplicación?

La mejor dirección no es sustituir el motor que el propietario ya validó, sino modularizarlo, incorporar ideas de proyectos abiertos y adoptar bibliotecas de forma selectiva tras medir mejoras. Para diálogo especializado, un sistema de gramáticas, extracción de datos, memoria de estados y validaciones de negocio puede resolver órdenes muy complejas de forma determinista. No será equivalente a un interlocutor de inteligencia general. Los clasificadores tradicionales y el reconocimiento de voz pueden usar técnicas de aprendizaje automático sin depender de un modelo generativo ni cobrar por tokens.

La investigación se realizó consultando repositorios públicos y documentación primaria. Los proyectos de distintos países/idiomas se evalúan por compatibilidad con español boliviano, no por el idioma del README. Vosk documenta los siete idiomas de interés de la búsqueda inicial (español, inglés, japonés, alemán, polaco, ruso y chino); ello no implica que nuestro intérprete comprenda automáticamente esas lenguas. Se verificaron capacidades publicadas, no calidad real de reconocimiento, latencia, coste ni compatibilidad de todos los proyectos con la PWA.

## 2. Tecnología que existe hoy en KODAMA

Verificado en [package.json](https://github.com/gerardod119507/KODAMA/blob/c379760b21a732dbb8b1374048614e8e859042e9/package.json) y [js/voz.js](https://github.com/gerardod119507/KODAMA/blob/c379760b21a732dbb8b1374048614e8e859042e9/js/voz.js):

| Componente | Implementación vigente |
|---|---|
| Dictado web | Web Speech API, es-BO, mediante SpeechRecognition/webkitSpeechRecognition |
| Dictado Android | @capacitor-community/speech-recognition 6.0.0 |
| Intención y extracción | Reglas y expresiones regulares en JavaScript propio |
| Nombres | Normalización, equivalencias fonéticas y distancia de edición de Levenshtein; búsqueda contra alumnos activos |
| Tiempo | Reglas de fechas, horas, AM/PM y zona America/La_Paz mediante Intl |
| Diálogo | Borrador temporal con candidatos, aclaraciones y correcciones |
| Agenda | Lotes de clases y lectura autenticada de bloques |
| Confirmación | Vista previa, sin escrituras |
| IA generativa | Ninguna requerida por el intérprete |
| Dependencias propuestas | Ninguna de las investigadas abajo instalada aún |

La voz del navegador no es necesariamente local: [MDN SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) advierte que algunas implementaciones envían el audio a un servicio remoto y no funcionan offline por defecto. La opción processLocally es dependiente de soporte y paquetes de idioma; no asumir es-BO disponible. Supabase sigue requiriendo conexión para leer la agenda real. "Sin APIs pagas" no equivale a "todo funciona offline".

## 3. Comparación de repositorios

### A. Diálogo, gramáticas e intención: prioridad principal

| Proyecto / fuente | Qué aporta | Encaje y limitación | Decisión |
|---|---|---|---|
| [XState](https://github.com/statelyai/xstate), [documentación](https://stately.ai/docs) | Máquinas de estados, transiciones y actores en JS/TS. MIT; el paquete declara cero dependencias de ejecución. | Separar espera de orden, alumno pendiente, fecha/hora, selección, corrección, revisión y confirmación. No interpreta español por sí solo. | Primer candidato para un prototipo de gestor de diálogo; comparar con máquina de estados propia antes de instalar. |
| [HassIL](https://github.com/OHF-Voice/hassil), [intenciones multilingües](https://github.com/OHF-Voice/intents) | Plantillas de frases, alternativas, slots y contexto; Apache-2.0 en HassIL. | Excelente referencia de una gramática declarativa y corpus versionado. HassIL usa Python/PyYAML; no es una dependencia directa para la PWA actual. | Adoptar el diseño de las plantillas y la metodología de pruebas, no añadir Python ni servidor. |
| [NLP.js](https://github.com/axa-group/nlp.js), [slot filling](https://github.com/axa-group/nlp.js/blob/master/docs/v3/slot-filling.md) | Clasificación de intención, entidades, contexto y preguntas por datos faltantes; soporte documentado de español y licencia MIT en el paquete NLU. | Puede aportar generalización a variantes de una orden mediante NLP clásico. Debe comprobarse la versión exacta, tamaño, empaquetado en navegador y API de slot filling actual (la referencia enlazada es de v3). No asumir que todos sus módulos están listos para el navegador vanilla. | Ensayo aislado para detectar intenciones (agendar, pagar, consultar, cancelar), nunca como autoridad de escritura. |
| [Chevrotain](https://github.com/Chevrotain/chevrotain) | Kit de lexer y parser JS para gramáticas explícitas; Apache-2.0. | Útil si crecen las reglas de rangos, referencias y listas; no es un NLP español listo para usar. | Considerar cuando las expresiones regulares comiencen a ser difíciles de mantener. |
| [es-compromise](https://github.com/nlp-compromise/es-compromise) | Etiquetado gramatical español basado en reglas, números, verbos y lematización. | El propio repositorio describe el proyecto como en desarrollo. Puede reconocer variantes verbales, no resolver agenda por sí solo. | Experimental, medir errores y licencia del paquete antes de adoptar. |
| [Rhasspy](https://rhasspy.readthedocs.io/en/latest/intent-recognition/) / [rhasspy-speech](https://github.com/rhasspy/rhasspy-speech) | Referencia de reconocimiento por plantillas y gramáticas, FST y tratamiento de palabras desconocidas. | Interesante para comandos acotados; su pila de voz incorpora componentes nativos y modelos, más compleja que la web actual. | Inspiración de gramáticas y estrategias de rechazo; no desplegar su pila. |

XState y HassIL resuelven problemas distintos: el primero organiza la conversación; el segundo describe qué expresiones pueden representar una intención. NLP.js es opcional si hace falta clasificar frases menos previsibles. No se propone instalar los tres de forma simultánea.

### B. Entidades y calendario

| Proyecto / fuente | Uso concreto | Encaje y decisión |
|---|---|---|
| [Fuse.js](https://github.com/krisk/Fuse), [algoritmo](https://www.fusejs.io/fuzzy-search.html) | Buscar nombres parciales y errores tipográficos. | Apache-2.0, ligero y local. Comparar con nuestro sistema fonético, conservar nombres canónicos e identificadores. Una puntuación no es una probabilidad de identidad; exigir aclaración para coincidencias dudosas. |
| [Chrono / chrono-node](https://github.com/wanasit/chrono), [locale español](https://github.com/wanasit/chrono/tree/master/src/locales/es) | Extracción de fechas y horas en texto, con parser/refinadores. | Probar únicamente el locale necesario, comprobar rangos, fechas relativas y horas coloquiales bolivianas. No asumir que comprende varias clases o todas las variantes de español. Conservar la zona horaria y reglas del negocio. |
| [RRule](https://github.com/jkbrzt/rrule) | Recurrencias de calendario según reglas iCalendar; expansión de días/semanas, fin y excepciones. | Muy útil para recurrencias finitas, vacaciones y exclusiones. No sustituye el intérprete en español. Validar zona horaria y límites de expansión; revisar licencia del paquete concreto antes de incorporarlo. |

Propuesta: primero mantener la extracción propia, preparar un banco de casos y ejecutar en paralelo los candidatos para comparar resultados. Si una biblioteca mejora únicamente algunas expresiones, usarla como extractor secundario que propone candidatos, no como sustituto incondicional.

### C. Voz sin conexión y voz de respuesta

| Proyecto / fuente | Qué aporta | Decisión |
|---|---|---|
| [Capacitor Speech Recognition](https://github.com/capacitor-community/speech-recognition) | Plugin de reconocimiento nativo. | Ya utilizado en Android. Conservar. |
| [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) | Dictado del navegador sin una API de pago contratada por KODAMA. | Ya utilizado. Mantener durante la fase web; informar de procesamiento remoto posible. |
| [SpeechSynthesis](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis) | Texto a voz del navegador. | Próxima prueba barata para respuestas, sin instalar modelos; disponibilidad de voces y funcionamiento local dependen del dispositivo. |
| [Vosk](https://github.com/alphacep/vosk-api), [modelos](https://alphacephei.com/vosk/models) | ASR offline, 20+ idiomas; modelo pequeño español vosk-model-small-es-0.42 de 39 MB, Apache 2.0. | Buena opción futura de privacidad/offline. El peso del modelo no incluye toda la ejecución; requiere probar precisión con acento y nombres bolivianos, RAM, arranque y empaquetado web/Android. |
| [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) | ASR, TTS, VAD y herramientas de audio locales con ONNX, Apache-2.0 para código. | Alternativa offline más amplia; modelos y licencias pueden variar. No incorporar hasta medir tamaño y rendimiento en dispositivos reales. |
| [whisper.cpp](https://github.com/ggml-org/whisper.cpp) | ASR Whisper en C/C++ con inferencia local; MIT para código. | Comparación futura de calidad de dictado; utiliza modelos de reconocimiento, no una IA de conversación. Peso y rendimiento pueden ser excesivos para nuestra prioridad actual. |

Una alternativa de voz local no resuelve el acceso offline a Supabase. Eso exigiría un diseño de caché/sincronización separado y protección de datos locales; no forma parte de la decisión actual.

### D. Referencias iniciales de asistentes completos

| Proyecto / fuente | Idea que sirve | Por qué no incorporarlo directamente |
|---|---|---|
| [LiveKit Voice Agent Form Filler](https://github.com/kylecampbell/livekit-voice-agent-form-filler) | Conversación por voz que rellena y permite enviar formularios; el usuario puede editar campos. | Demostración Next.js + backend LiveKit Agents, MIT; necesita otra arquitectura, configuración y servicios. |
| [LiveKit Agents](https://github.com/livekit/agents) | Orquestación de voz en tiempo real y gestión de turnos. | Framework Apache-2.0, los modelos pueden tener otras licencias. No aporta una solución determinista ligera completa para la PWA. |
| [Pipecat](https://github.com/pipecat-ai/pipecat) | Separación de audio, transcripción, diálogo y síntesis en una canalización. | Framework Python BSD-2-Clause; usar el patrón de diseño, no incorporar infraestructura. |
| [VoiceFill Core](https://github.com/voice-fill/voicefill-core) | Salida estructurada, esquemas y separación de herramientas permitidas. | MIT, Node servidor y modelos para extracción; su flujo actual no encaja con la restricción de no introducir LLM/servidor obligatorio. |

Se recuperaron ahora los enlaces de LiveKit Form Filler y VoiceFill. No se puede certificar que fueran exactamente las revisiones o forks vistos en el primer intercambio. Otros proyectos mencionados de forma ambigua (por ejemplo, AI Form Fill) quedan sin atribución hasta identificar el repositorio correcto.

## 4. Arquitectura objetivo (propuesta, no implementada)

Mantener el intérprete actual como referencia de regresión. Dividirlo progresivamente en módulos con interfaces pequeñas y pruebas:

```text
Voz o texto
    -> adaptador de dictado
    -> normalización y segmentación
    -> detector de intención + gramática
    -> extractores de alumno/fecha/hora/importe/recurrencia
    -> gestor de conversación y aclaraciones
    -> plan de acciones estructurado
    -> validación de negocio + lecturas autenticadas
    -> vista previa y confirmación explícita
    -> ejecutor autorizado (futuro)
    -> respuesta visual / voz
```

- Adaptadores: web y Android intercambiables; no alterar la entrada de texto manual.
- Gramáticas: diccionario local versionado con alternativas, expresiones regionales, sinónimos, variables y pruebas. Ejemplos: agenda/agéndame/programa; a las/para las; quita/elimina del borrador; la segunda/la del martes.
- Gestor de estados: escuchar, interpretar, aclarar, seleccionar, revisar, confirmar simulación, cancelar; en el futuro ejecutar, verificar resultado y tratar errores. La voz no debe escucharse durante TTS sin control explícito.
- Memoria: solo contexto necesario de la conversación; preferencias persistentes opcionales y asociadas a la cuenta, con edición y eliminación. No almacenar audio ni nombres/transcripciones en el repo. No aprender automáticamente una acción peligrosa de una frase mal reconocida.
- Contrato común de intención: intención, campos, identificadores, fecha, inicio/fin, recurrencia, alternativas y advertencias; distinguir ausencia de dato de valor inferido. Validación de tipos y rangos.
- Acciones: registro permitido y reutilización de las acciones existentes de Kodama, no eval ni SQL generado. Separación entre interpretación, propuesta y mutación; el cliente no puede concederse permisos.
- Validación: sesión, RLS y permisos existentes; verificar catálogos y agenda completa en el momento de confirmar. Para escrituras futuras, idempotencia, prevención de duplicados, atomicidad cuando sea posible y resultados de error inequívocos.
- Respuestas: plantillas naturales en español boliviano, mensajes cortos, una pregunta clara a la vez y confirmaciones que indiquen exactamente qué ocurrió.

Ejemplo de conversación objetivo (datos sintéticos): «Agenda cuatro clases para Mateo Quispe esta semana» → aclarar apellido, días y horarios; «La opción dos, lunes y miércoles a las tres de la tarde» → pedir hora de fin o duración y las clases faltantes; «Mejor cambia la segunda para las cinco» → identificar únicamente esa clase; «Confirma todas» → solo vista previa en la versión actual.

## 5. Cuánto puede ampliarse sin LLM

| Capacidad | Estrategia | Límite o requisito |
|---|---|---|
| Agenda compleja | Gramática, fechas, recurrencia, catálogo y estados | Ya existe una primera versión de lotes; falta probar órdenes reales largas. |
| Conversar y corregir | Contexto del borrador, referencias, preguntas y sinónimos | Referencias ambiguas siempre necesitan aclaración. |
| Registrar alumnos | Formularios con campos obligatorios y validación | Futuro: consentimiento/confirmación y permisos. |
| Registrar pagos | Importes, moneda, alumno, fecha, método y recibo | Futuro: reglas financieras y confirmación estricta. |
| Consultar saldos, ingresos y reportes | Consultas conocidas y plantillas | Solo campos autorizados; cálculos reproducibles. |
| Buscar horarios libres | Cálculo de intervalos y restricciones | Agenda completa y reglas de duración/disponibilidad. |
| Sugerir horarios | Algoritmo determinista de búsqueda/optimización | Mostrar razones, no reservar automáticamente. |
| Preferencias | Reglas explícitas editables, alias y horarios habituales | Consentimiento, aislamiento por cuenta, no confundir alias con identidad. |
| Hablar y escuchar | ASR/TTS y gestión de turnos | La fluidez depende de navegador/dispositivo; no garantiza conversación libre. |
| Conversación abierta de cualquier tema | No es objetivo | Un motor por reglas no tiene el conocimiento o generalización de un LLM. |

## 6. Plan de investigación experimental

1. **Congelar una referencia de calidad**: ejecutar `npm test`, conservar las 37 pruebas originales y 22 de lotes, sumar corpus sintético con órdenes largas, variaciones sin puntuación y apellidos bolivianos. Registrar errores reportados por el propietario sin datos reales.
2. **Separar el diálogo**: crear un prototipo mínimo con estados propios vs XState y plantillas inspiradas en HassIL. Medir complejidad, legibilidad y tamaño. No reemplazar el flujo actual sin comparación.
3. **Comparar extractores**: Fuse vs fonética propia, Chrono español vs fechas propias, RRule para recurrencias. Ejecutar fuera de producción, con los mismos casos y resultados esperados. Evaluar NLP.js para intención general después de confirmar su empaquetado en web.
4. **Respuesta por voz y ritmo**: probar SpeechSynthesis con voz disponible en español; ofrecer texto alternativo, detener micrófono al hablar y permitir cancelar. No agregar servicios externos.
5. **Nuevos dominios**: introducir una intención por vez: consultar agenda, alumnos, pagos, informes, optimización. Comenzar con lectura/vista previa. Solo habilitar escrituras cuando el propietario autorice expresamente y se prueben permisos, duplicados y concurrencia.
6. **Android**: reutilizar módulos JS y adaptar micrófono/TTS tras validación web; considerar offline ASR únicamente si se demuestra necesidad y se acepta el peso.
7. **Registro**: escribir un nuevo historial fechado con resultados medidos, dependencias aprobadas, pruebas, commit y estado de despliegue.

### Criterios de decisión propuestos

- Cero regresiones en el corpus anterior.
- Cero selecciones automáticas de un alumno equivocado en pruebas de ambigüedad y cero escrituras en modo simulación.
- No inventar fechas, horarios, importes o recurrencias faltantes; preservar todos los campos interpretados y los pendientes.
- Probar órdenes de 1, 5, 10, 15, 20 y hasta 100 clases, con varios alumnos, diferentes días, varias clases el mismo día, recurrencias y correcciones. Comprobar límites y errores, no solo casos felices.
- Medir precisión de intención/campos, rechazo seguro, porcentaje de aclaraciones, latencia p50/p95 de interpretación (sin ASR/red), tamaño JS comprimido, RAM y carga en computadora y Android. Como objetivo inicial sujeto a medición, p95 menor a 150 ms para interpretación local normal y un presupuesto incremental de 100 KB gzip; no son mediciones actuales.
- Evaluar privacidad, dependencia de internet, licencia del código y de modelos, mantenimiento, versiones fijadas y dependencias transitivas. Conservar avisos/licencias al redistribuir código. No descargar librerías desde CDN en producción sin control de versión e integridad.
- No decidir por estrellas de GitHub o popularidad. Mantener aquello que aporta una mejora medible con menor complejidad.

## 7. Handoff para Codex u otro agente

Antes de actuar: leer el historial, `README.md`, `CLAUDE.md`, `js/voz.js`, las acciones del backend y las pruebas. Verificar HEAD y CI. Trabajar en una rama aislada, no duplicar el intérprete, ni modificar producción, Supabase o Android en la investigación. El primer entregable técnico recomendado es un corpus de regresión y una comparación de estrategias de gramática/estado. Proponer un cambio pequeño con pruebas y justificación de tamaño. Mantener todas las operaciones por voz en simulación y documentar los resultados. No marcar una propuesta como instalada o verificada hasta comprobarla.

## 8. Fuentes y alcance de verificación

Los enlaces primarios se incluyen en cada fila. Fecha de consulta: 2026-12-03. No se descargó ni ejecutó código externo, no se compararon benchmarks de rendimiento en el equipo del propietario y no se auditaron dependencias. Los tamaños, licencias y lenguajes indicados proceden de documentación pública; se deben verificar versiones exactas y licencias de modelos y dependencias antes de distribución. No se afirma que el producto pueda entender cualquier frase ni funcionar completamente offline.

Referencia adicional de arquitectura: [Rhasspy whitepaper](https://github.com/rhasspy/rhasspy/blob/master/docs/whitepaper.md), [reconocimiento de intenciones](https://rhasspy.readthedocs.io/en/latest/intent-recognition/). Referencias del entorno actual: [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API), [SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition), [SpeechSynthesis](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis).
