# 2026-12-03 — Pruebas reales, disconformidad del propietario y reconstrucción del laboratorio

**Estado:** diagnóstico confirmado con el archivo de pruebas exportado por el propietario; reconstrucción iniciada, no validada ni desplegada. La versión operativa anterior sigue siendo `e3a68fbfd90a827e57d745f932805217f5a47566` (antes de esta actualización exclusivamente documental).

## 1. Disconformidad expresada por el propietario

El propietario pidió expresamente dejar constancia histórica de su molestia: «sinceramente me siento bastante molesto ahorita».

Su disconformidad tiene una causa concreta: después de varias rondas de investigación, planificación, implementación y despliegue, entendía que el laboratorio ya era un asistente independiente del intérprete rígido y que usaba efectivamente NLP.js, Chrono y RRule. Las pruebas reales mostraron que no era así. Se habían comunicado avances técnicos sin diferenciar suficientemente la aprobación de pruebas de software de la comprensión efectiva del lenguaje natural.

El asistente reconoció una decisión técnica equivocada: conservar el intérprete de reglas como núcleo del laboratorio para reducir regresiones. Aunque XState aportó una gestión de estados real, la nueva capa mantuvo las limitaciones lingüísticas anteriores. No se ha demostrado que la instrucción del propietario fuera incorrecta ni que incorporar las bibliotecas restantes fuera inviable.

El propietario pidió terminar la planificación y reconstruir el laboratorio existente directamente, sin crear otro intérprete para acumular versiones. Solicitó que este trabajo se haga correctamente y que su molestia quede documentada, no ocultada.

## 2. Evidencia del ensayo real

El historial local exportado el 3 de diciembre de 2026, aproximadamente a las 19:51 en Bolivia, contiene 28 eventos: 14 dictados y 14 interpretaciones en el laboratorio, modo real de solo lectura.

| Indicador | Resultado observado |
|---|---:|
| Dictados finalizados y registrados | 14/14 |
| Texto entregado al intérprete coincidente con el texto reconocido | 14/14 |
| Interpretaciones con estado de aclaración | 14/14 |
| Propuestas completas verificadas | 0/14 |
| Órdenes con respuesta explícita de instrucción no reconocida | 3/14 |
| Mediana de duración de los turnos de interpretación | 386,5 ms |

La coincidencia textual no verifica la fidelidad acústica: no se grabó audio. Algunas órdenes tenían ambigüedades legítimas o datos faltantes; no se considera automáticamente errónea toda aclaración. Sin embargo, se observaron fallos claros en expresiones corrientes, asociación de entidades, duraciones, límites temporales y recurrencias.

Ejemplos de patrones sin datos personales: una orden de tres clases produjo seis propuestas; el término colectivo «ambos» se trató como un alumno adicional; la gramática rechazó «dame una clase» y «tenemos clase»; no se interpretaron correctamente «durará una hora» ni «hasta las cuatro de la tarde»; se perdió el contexto de fecha al encadenar clases; una recurrencia de dos días por semana durante dos semanas produjo ocho propuestas en vez de cuatro; un período mensual se redujo a tres fechas. Una orden con cantidades contradictorias debe pedir aclaración, no inventar una distribución.

No se incorpora al repositorio público el JSON original, los nombres de alumnos, identificadores de eventos ni transcripciones con datos personales. El archivo privado entregado en el chat es evidencia de origen; el corpus futuro debe usar casos anonimizados.

## 3. Estado tecnológico comprobado antes de reconstruir

- XState 5.33.4 es la única dependencia del paquete del laboratorio desplegado. Su función es el diálogo y los estados, no el análisis del español.
- HassIL fue una referencia metodológica, no una biblioteca instalada.
- NLP.js, Chrono, Recognizers-Text y RRule no estaban instalados en el laboratorio.
- `lenguaje.cjs` llamaba a `parser.crearInterprete` de `js/voz.js`; `gramatica.cjs` añadía filtros y plantillas propios. El supuesto laboratorio independiente no lo era en comprensión lingüística.
- El historial sí se desplegó: ejecución de GitHub Pages [47220671657](https://github.com/gerardod119507/KODAMA/actions/runs/47220671657), con resultado exitoso; sus registros permitieron detectar estos problemas.

## 4. Corrección de rumbo autorizada

Reconstruir el núcleo del laboratorio existente, manteniendo el intérprete antiguo exclusivamente como herramienta separada y sin invocarlo para la comprensión del laboratorio. Integrar las bibliotecas reales: NLP.js para intención, Chrono y Recognizers-Text para entidades temporales y numéricas, RRule para recurrencias, XState para conversación. El código específico de KODAMA conserva la asociación de alumnos y entidades, contexto de agenda, validación independiente, permisos y confirmación de simulaciones. No imponer una lista de verbos iniciales como requisito para entender al usuario.

No contratar APIs de pago, servidores adicionales ni introducir escrituras de clases, pagos o alumnos en esta fase. Conservar el historial local voluntario y la exportación; mantener la aplicación operativa anterior hasta una validación comprobable. La mejora deberá medirse con casos representativos anonimizados de las pruebas reales y casos nuevos no usados para entrenar, separando errores legítimos de ambigüedad y errores del analizador. No presentar éxito de CI como prueba de comprensión general ni prometer equivalencia a un LLM.

## 5. Avance real al cierre de este registro

Ya se prepararon archivos preliminares en `experiments/voz-conversacional/v2/`: manifiesto de dependencias con versiones propuestas, corpus de entrenamiento, módulo de clasificación NLP.js, extracción temporal y recurrencias, y núcleo de lenguaje independiente del intérprete legado. Se comprobó sintaxis JavaScript; los archivos se preservan en la rama `chatgpt/voz-reconstruccion`.

**No están instaladas ni probadas esas dependencias en KODAMA todavía.** El entorno local no pudo acceder al registro npm en intentos anteriores. No existe lockfile v2 validado ni empaquetado de navegador; no se ha conectado el núcleo nuevo al actor XState, ni ejecutado la evaluación con casos anonimizados, ni publicado la reconstrucción. Las versiones del manifiesto son propuestas por verificar mediante instalación reproducible. El nuevo código es un borrador de implementación, no un entregable funcional confirmado.

Siguiente acción técnica: instalar y fijar las dependencias reales, comprobar compatibilidad y seguridad del bundle, integrar el núcleo sin llamadas al intérprete legado, ejecutar pruebas de comprensión y regresión, revisar resultados y desplegar únicamente cuando se cumplan los criterios. No reiniciar otra ronda de planificación ni confundir esta anotación con el cierre de la reconstrucción.
