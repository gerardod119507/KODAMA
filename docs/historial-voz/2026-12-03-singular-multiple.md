# 2026-12-03 — Regresión de órdenes múltiples en singular

El propietario informó tres instrucciones de varias clases que comenzaban por «programa una clase», con listas de nombres, días y horas sin repetir preposiciones, o alumnos intercalados mediante «también para». Los tres casos se reprodujeron contra el código publicado de `7ba70b2`; las pruebas y Pages de esa revisión habían terminado correctamente, pero el analizador simple rechazaba varias fechas, horas y nombres juntos.

Causa: la selección del analizador dependía de la palabra plural «clases», una recurrencia o un rango de inicio/fin. Una orden singular con varios inicios se enviaba al analizador de una sola clase, independientemente del resto de sus datos.

Corrección: antes de seleccionar el analizador simple, inspeccionar toda la orden de agenda. La presencia de varias horas, fechas distintas o varios alumnos identificables habilita el analizador de lotes, incluso si se dice «una clase». No transformar alternativas expresadas con «o» en clases diferentes. Mantener la asociación posicional para listas agrupadas y la gramática existente para instrucciones intercaladas. Mostrar candidatos únicos y nombres dictados en las filas pendientes sin elegirlos automáticamente.

El propietario no dio duración en sus tres ejemplos: conservar el fin pendiente y permitir «todas de una hora» u otra duración explícita. Los nombres parciales necesitan confirmación, especialmente si hay homónimos. Se actualizaron los recursos de caché PWA (kodama-v12) para que la web deje de servir el intérprete anterior.

Pruebas: `tests/voz-singular-multiple.test.js` conserva los tres patrones con identidades sintéticas y añade comprobaciones de órdenes simples, alternativas, fechas equivalentes, dos horarios, días compartidos, homónimos y cantidades incompatibles. Se ejecutaron 99 comprobaciones de voz en un entorno JavaScript de prueba antes de guardar el cambio; ninguna falló. Las tres frases reportadas se reprodujeron además con un catálogo simulado, sin acceder a Supabase. Verificar la suite completa de Node y el despliegue de Pages antes de considerar la versión publicada. Falta comprobar el micrófono y el catálogo auténtico en el navegador del propietario.

No se cambió el backend, el laboratorio XState, las dependencias ni la configuración nativa de Android. La confirmación continúa siendo exclusivamente una simulación; no se escriben clases. Se omitieron los nombres del reporte original en este repositorio público.
