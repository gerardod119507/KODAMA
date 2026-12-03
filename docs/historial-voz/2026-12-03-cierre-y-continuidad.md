# 2026-12-03 — Cierre de la sesión y preparación de cuatro agentes

**Fecha:** 3 de diciembre de 2026, Bolivia (America/La_Paz).  
**Alcance:** continuación del [historial inicial](2026-12-03-historial-conversacion.md). Registro técnico reconstruido; no es una transcripción literal. Se excluyen nombres y datos reales de alumnos por tratarse de un repositorio público.

## 1. Prioridades y decisiones

El propietario pidió incorporar de manera eficiente la arquitectura conversacional de seis capas, basada en herramientas reales, públicas y económicamente accesibles. Se acordó no introducir un LLM obligatorio, servicios pagos por tokens, nuevos servidores ni modelos pesados. Se eligió evaluar dependencias en vez de instalar todos los repositorios encontrados.

Se investigaron XState (MIT), HassIL (Apache-2.0; Python) y NLP.js (MIT; soporte de español). Se programó un laboratorio aislado con XState 5.33.4, gramática propia inspirada en HassIL, validaciones, catálogo ficticio y respuesta hablada opcional. No se instaló HassIL ni NLP.js. El laboratorio quedó separado de producción mientras el propietario probaba el intérprete vigente.

Después de probarlo, el propietario decidió priorizar la agenda de clases existente. Detectó rigidez en el orden de las palabras y nombres no reconocidos. Pidió aceptar listas de alumnos, fechas y horarios en cualquier orden y asociarlas respectivamente. Se mantuvo el orden de mención, no el orden cronológico, y se conservaron los datos ambiguos como pendientes.

## 2. Evolución del intérprete vigente

| Revisión | Resultado | Referencia |
|---|---|---|
| Agenda múltiple inicial | 59 comprobaciones de voz reportadas; varias clases, alumnos, horarios, recurrencias y conflictos; modo de simulación. | [c379760b](https://github.com/gerardod119507/KODAMA/commit/c379760b21a732dbb8b1374048614e8e859042e9) |
| Investigación e historial | Selección de herramientas y arquitectura modular documentadas. | [d4643089](https://github.com/gerardod119507/KODAMA/commit/d4643089fc1c75a078ae37a604d7b57d942c3696) |
| Listas en orden libre | Seis permutaciones de las tres categorías, cantidades, duración colectiva, nombres aproximados y búsqueda ponderada de complejidad polinómica. 89 comprobaciones simuladas reportadas. | [7ba70b24](https://github.com/gerardod119507/KODAMA/commit/7ba70b2449c89b74f870a6338a85403170e99440), [registro](2026-12-03-listas-y-nombres.md) |
| Órdenes singulares con varias clases | Detectar el lote por el contenido, no por el plural «clases»; mantener alternativas con «o». 99 comprobaciones simuladas reportadas. | [1265fed5](https://github.com/gerardod119507/KODAMA/commit/1265fed561416c31966d3acbe0533e8c398c9f0d), [registro](2026-12-03-singular-multiple.md) |
| Nombres consecutivos, duración y dictado continuo | Separación de nombres, aclaración colectiva de AM/PM en rangos, siguiente semana, duración oral, aviso de frase incompleta y controles de voz. 109 comprobaciones simuladas reportadas. | [68ed2e7b](https://github.com/gerardod119507/KODAMA/commit/68ed2e7b1c8914edf666de1bcf48108a2aff0144), [registro](2026-12-03-dictado-largo.md) |

Los conteos son los reportados durante las pruebas del entorno de edición, no una nueva ejecución del runner en esta sesión documental. La verificación de CI se registra separadamente.

## 3. Incidencias de pruebas del propietario

Se conservan los patrones sin identificar alumnos reales:

- Primer conjunto: una orden singular con tres nombres seguidos, tres días y tres horas sin repetir preposiciones; una orden con tres alumnos intercalados mediante «también para»; una orden con dos alumnos y fechas en orden no cronológico. Las tres se enviaban incorrectamente al analizador de una sola clase. Se reprodujeron y corrigieron. Los resultados esperados son 3, 3 y 2 propuestas, con nombres parciales y duraciones pendientes según corresponda.
- Segundo conjunto: nombres compuestos consecutivos con un error de dictado, tres días de la siguiente semana y rango común de 3 a 4; tres alumnos que comparten un horario de viernes a las 15:00; una clase de miércoles a las 15:00 «2 horas y» cuyo dictado se interrumpió. Se corrigieron la separación de nombres, el alcance de «siguiente semana», la aclaración de rangos colectivos y la detección de la duración. El último patrón debe producir una sola propuesta 15:00–17:00, todavía pendiente por frase truncada.
- El intérprete no debe elegir una identidad incorrecta ni asumir mañana/tarde, inventar duraciones o confirmar clases simultáneas de distintos alumnos. La posibilidad de grupos queda por verificar en el modelo de negocio; no se habilitaron grupos.
- El reconocimiento web pasó a continuo y se añadieron controles para finalizar, continuar y cancelar. Se conservan segmentos finales y se puede anexar texto tras una interrupción. El navegador aún puede detener la escucha; no se garantiza dictado ilimitado. Android nativo no se modificó.
- La caché PWA se renovó a kodama-v13 en la última revisión. La aplicación continúa en modo de simulación, con lecturas autenticadas de alumnos y agenda. No se realizaron escrituras de clases, pagos ni alumnos.

El propietario indicó que probaría la última corrección. No se dispone aún de sus resultados; no considerar validado el micrófono físico ni la interpretación de todos los nombres reales.

## 4. Laboratorio conversacional: estado confirmado

Rama: [experimento/voz-conversacional-xstate](https://github.com/gerardod119507/KODAMA/tree/experimento/voz-conversacional-xstate).  
Commit: [bab9ecbb](https://github.com/gerardod119507/KODAMA/commit/bab9ecbb03a3d6a476d129387c342248cda9a05b).  
Directorio: [experiments/voz-conversacional](https://github.com/gerardod119507/KODAMA/tree/bab9ecbb03a3d6a476d129387c342248cda9a05b/experiments/voz-conversacional).  
[Registro de creación del laboratorio](https://github.com/gerardod119507/KODAMA/blob/bab9ecbb03a3d6a476d129387c342248cda9a05b/docs/historial-voz/2026-12-03-laboratorio-xstate.md).

GitHub confirma Tests [47041898688](https://github.com/gerardod119507/KODAMA/actions/runs/47041898688) y Laboratorio de voz (XState) [47041898693](https://github.com/gerardod119507/KODAMA/actions/runs/47041898693) completados con éxito. La instalación de XState y el empaquetado se verificaron mediante CI tras el fallo DNS inicial del entorno de edición. No se ha incorporado el laboratorio a main. Su rama se creó antes de las últimas mejoras del intérprete; no debe fusionarse a ciegas ni restaurar una versión obsoleta de js/voz.js. Se deberá recuperar y adaptar el laboratorio sobre una base actualizada.

XState organiza los estados y el contexto; no comprende lenguaje por sí mismo. HassIL proporciona inspiración para gramáticas declarativas, sin instalar Python en la PWA. NLP.js sigue como candidato pendiente de prueba comparativa, no como dependencia de producción. El objetivo sigue siendo un motor especializado, no un modelo de conversación general.

Arquitectura acordada: reconocimiento de voz → interpretación del lenguaje → motor conversacional → motor de decisiones → acciones autorizadas de Kodama → respuesta visual y hablada.

## 5. Decisión de incorporar el laboratorio y orquestación

Tras las pruebas, el propietario propuso avanzar con el laboratorio para evitar que las mejoras del intérprete dependan de parches cada vez más rígidos. Se acordó añadirlo como segunda opción experimental dentro de Configuración, conservando el intérprete actual para comparación. La base ya probada con XState permite comenzar sin reescribir todo.

Se eligieron cuatro agentes, con coordinación común, ramas o worktrees independientes y un contrato de interfaces. El agente 4 integra y publica cuando las puertas de calidad se cumplan:

| Agente | Responsabilidad |
|---|---|
| 1 | Lenguaje: gramáticas, intenciones, entidades, asociación y nombres; ensayo comparativo de NLP.js. |
| 2 | Conversación: XState, contexto, estados, aclaraciones, correcciones y cancelación segura. |
| 3 | Decisiones: reglas de negocio, conflictos, fechas y adaptadores de lectura autenticada/sintética. |
| 4 | Interfaz, voz, respuestas habladas, empaquetado, integración, pruebas y despliegue. |

El propietario solicitó exclusivamente un archivo Markdown que pudiera abrir en Codex para iniciar la coordinación de los cuatro agentes, sin iniciar ningún agente desde ChatGPT. Se entregó KODAMA_ORQUESTACION_4_AGENTES.md. Su contenido completo queda conservado en [el documento de orquestación](2026-12-03-orquestacion-4-agentes.md), preparado para Codex, con contrato conceptual, tareas, pruebas de aceptación y puertas de calidad.

La orquestación permite usar subagentes reales de Codex cuando estén disponibles; si no, ejecutar las cuatro responsabilidades coordinadamente y declarar la limitación. No se iniciaron agentes ni ramas nuevas de trabajo en el momento de este registro.

## 6. Estado verificado y continuidad

- Producción: [Kodama web](https://gerardod119507.github.io/KODAMA/), última revisión funcional confirmada en [68ed2e7b](https://github.com/gerardod119507/KODAMA/commit/68ed2e7b1c8914edf666de1bcf48108a2aff0144). Tests [47048145483](https://github.com/gerardod119507/KODAMA/actions/runs/47048145483) y Pages [47048145488](https://github.com/gerardod119507/KODAMA/actions/runs/47048145488): completados con éxito al redactar.
- El laboratorio tiene CI exitoso en la rama aislada; su integración, pruebas de navegador y publicación dentro de Configuración siguen pendientes.
- Mantener lectura autenticada, simulación sin escrituras, datos sintéticos en GitHub y pruebas, y el funcionamiento del intérprete vigente. No incorporar servicios pagos ni ampliar Android nativo en este encargo.
- Antes de publicar el laboratorio: verificar contrato, lockfile, licencias, tamaño, latencia, regresiones, recursos del service worker, sesión y conflictos. Los objetivos de p95 menor a 150 ms e incremento de hasta 100 KB gzip son objetivos de evaluación, no resultados medidos.
- Siguiente acción: abrir el Markdown de orquestación en Codex, comprobar el HEAD real y seguir las instrucciones. No iniciar trabajos paralelos que modifiquen los mismos archivos compartidos.

Este cierre añade únicamente documentación; no modifica código, dependencias, configuración, workflows ni datos.
