# 2026-12-04 — Agente D, composición e integración web

El laboratorio web carga el intérprete v2 al abrir el panel. El código del
micrófono sigue entregando el texto reconocido y el laboratorio usa v2 cuando
el usuario envía la instrucción. La comparación con el intérprete anterior
vive en la evaluación de Node. El historial voluntario sigue registrando
dictado, respuestas y revisiones por cuenta.

El actor espera la interpretación asíncrona y aplica el mismo validador de
agenda antes de revisar o confirmar una simulación. Identifica cambios de
catálogo antes de interpretar otro turno y descarta la respuesta de una
ejecución cancelada. Los ID locales sobreviven a correcciones posicionales y
retiros de otras filas. La interfaz descarta el borrador al cambiar de sesión.

El empaquetado web verifica conjuntamente los bytes gzip del iniciador, el
intérprete, XState, el actor y el validador. El service worker incorpora los
módulos opcionales al instalar su caché. La prueba Chromium intercepta un
posible acceso al intérprete legado y comprueba el diálogo, el dictado
simulado, la revisión y la confirmación con datos ficticios y un adaptador
que admite únicamente las dos lecturas previstas.

| Verificación local | Resultado |
|---|---:|
| Suite de la aplicación | 435/435 |
| Suite del actor y decisiones | 18/18 |
| Pruebas de composición con los cuatro módulos integrados | 7/7 |
| Suite v2 en Node 22.23.5, con las dependencias candidatas | 50/50 |
| Smoke en Chromium 156 y Node 22.23.5, incluido el caché de los cuatro módulos | `labTest: ok` |
| Carga inicial de ensayo con NLP.js, Chrono y RRule | 153 630 bytes gzip |

La cifra de tamaño incluye 128 714 bytes gzip del lenguaje. La selección de
dependencias mediante el corpus congelado corresponde a la evaluación del
coordinador.

La [primera ejecución de GitHub Actions](https://github.com/gerardod119507/KODAMA/actions/runs/47267837908)
terminó antes de que Chromium abriera DevTools. El lanzador ahora espera hasta
30 segundos y comprueba que el inspector responda por HTTP. En local, Chromium
156 y Node 22.23.5 completaron el smoke tanto con el arranque habitual como con
8 segundos de retraso introducido antes de abrir Chromium. Ambas ejecuciones
devolvieron `labTest: ok` y código 0.
