# 2026-12-04 — Agente A, intención del laboratorio v2

Agente real de Codex. Rama de trabajo `codex/voz-v2-a`, desde fase 0
`3832b87`.

El clasificador admite las doce intenciones del encargo. Las reglas de
alcance, los controles explícitos y la evidencia de agenda se evalúan antes del
modelo. La intención de agendar puede aparecer después del sujeto, el
horario o una mención de clase. El modelo usa 117 frases de entrenamiento,
un umbral de 0,68 y una diferencia mínima de 0,12 entre los dos primeros
puntajes. Las intenciones de agenda y de control requieren indicios de la
petición antes de aceptarse. La abstención devuelve `desconocida` y conserva
hasta tres predicciones para quien llama. El texto de la pregunta lo
proporciona la composición del diálogo.

NLP.js se entrena en memoria durante el primer turno que necesita el modelo
y reutiliza el entrenamiento después. La tubería procesa la entrada sin
caché de transcripciones. Desactivé la carga y el guardado automáticos del
modelo. La opción `{nlp:false}` permite comparar contra las reglas. Cuando
el manifiesto excluye NLP.js, Node usa las reglas y la compilación puede
eliminar las importaciones con `KODAMA_CON_NLP=false`.

Probado con `node --test nlu.test.cjs` en Node 24.22.3, 6 de 6 pruebas
aprobadas con NLP.js instalado. La comprobación aislada de esbuild ejecutó
ambas variantes sin las API de red indicadas en el encargo. Esta comprobación
mide el módulo de intención por sí solo. La evaluación independiente, el
presupuesto del laboratorio completo y la decisión sobre dependencias
corresponden a la integración coordinada. El módulo y las pruebas de A son
independientes del corpus congelado.
