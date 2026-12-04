# 2026-12-04 — Agente A, intención del laboratorio v2

Agente real de Codex. Rama de trabajo `codex/voz-v2-a`, desde fase 0
`3832b87`.

El clasificador admite las doce intenciones del encargo. Las reglas de
alcance y los controles explícitos se evalúan antes de la evidencia de
agenda. La intención de agendar puede aparecer después del sujeto,
el horario o una mención de clase. La abstención devuelve `desconocida`.
La composición del diálogo usa la confianza para distinguir frases
ambiguas de instrucciones negadas y proporciona el texto de la pregunta.

El commit `a23053c` implementó el candidato de NLP.js con 117 frases
sintéticas, un umbral de 0,68 y una diferencia mínima de 0,12 entre
los dos primeros puntajes. Entrenaba en memoria durante el primer turno
que necesitaba el modelo. En la comprobación aislada de esbuild, el
módulo medía 77 630 bytes gzip con NLP.js y 2 553 al excluirlo.

La evaluación independiente del coordinador obtuvo 97 % de exactitud
con NLP.js y 97 % con las reglas, 38 de 38 preguntas correctas y
cero rechazos falsos en ambas variantes. Como el modelo no mejoró
las métricas de contenido, se retiraron el entrenamiento y la carga del
programa final. El corpus de entrenamiento y las pruebas de la variante
quedaron en el historial del commit `a23053c` para reproducir el ensayo.

Probado con `node --test nlu.test.cjs` en Node 24.22.3, 6 de 6 pruebas
aprobadas en la variante final. El módulo y las pruebas de A son
independientes del corpus congelado.
