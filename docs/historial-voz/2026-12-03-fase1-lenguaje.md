# 2026-12-03 — Fase 1, lenguaje (ChatGPT)

El propietario sustituyó el paralelismo por el orden secuencial: lenguaje, conversación, decisiones, integración/despliegue. Rama exclusiva `chatgpt/voz-lenguaje` creada desde main `5d4abda95fb95319799aebe398980594869da6de`; laboratorio previo `bab9ecbb03a3d6a476d129387c342248cda9a05b` únicamente como referencia. No se modifican main, producción, Supabase, APK, dependencias, workflows ni el intérprete vigente.

## Entrega

- [Contrato v1](../../experiments/voz-conversacional/CONTRATO.md) con las interfaces, límites y responsabilidades.
- `experiments/voz-conversacional/gramatica.cjs`: plantillas de control del prototipo adaptadas a variantes de órdenes, correcciones ordinales y rechazo de instrucciones ajenas.
- `experiments/voz-conversacional/lenguaje.cjs`: adaptador único sobre `KodamaVoz.crearInterprete()`, entradas limitadas, entidades estructuradas, candidatos por fila, IDs locales, conservación de contexto, duración, pendientes y distinción de intención de confirmar/validación. Sin llamadas de red ni persistencia.
- `tests/voz-laboratorio-lenguaje.test.js`: regresiones nuevas sobre el parser real en Node, incluidos nombres, seis permutaciones, recurrencias, ambigüedad, límites y cambios de borrador.

HassIL es inspiración, no dependencia. No se incorpora NLP.js: el contenedor local dispone de Node 22 pero no resuelve github.com; no se ha comprobado acceso al registro npm ni se han medido precisión y tamaño. Se utiliza el workflow Tests existente al publicar la rama. No se afirma que las pruebas pasen hasta comprobar la conclusión real. La rama no activa Pages ni el workflow de APK. No se ejecuta XState en esta fase.

Decisiones: usar la ruta de lotes del parser existente para todas las órdenes nuevas; no hacer otro motor de entidades. Conservar alternativas como una aclaración explícita, no elegir por el usuario. No afirmar procedencia exacta de entidades del legado; exponer `no_expuesta`. Si una modificación no permite demostrar identidad estable, mantener el borrador. El alcance sigue siendo limitado al asistente de agenda, no un motor de lenguaje general. No se probaron micrófonos, hardware, agenda real ni navegador.

Fase 2 debe partir de esta entrega únicamente tras verificar CI; recuperar XState del prototipo sin fusionar su rama antigua sobre main. No se inicia ninguna fase posterior ni se realiza despliegue en esta tarea.
