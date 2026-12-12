# Historial del asistente de voz de KODAMA

Este directorio conserva las decisiones, investigaciones, resultados de pruebas y trabajo pendiente del asistente conversacional. Es el punto de entrada para continuar el proyecto desde ChatGPT, Codex, Claude Code u otro entorno de desarrollo.

| Fecha (Bolivia, UTC−04:00) | Registro |
|---|---|
| 2026-12-12 | [Ronda 4, checkpoint 3: preguntas sobre la agenda](2026-12-12-ronda4-checkpoint3.md) |
| 2026-12-12 | [Ronda 4, checkpoint 2: memoria de la conversación](2026-12-12-ronda4-checkpoint2.md) |
| 2026-12-12 | [Ronda 4, checkpoint 1: examen de conversaciones de 3, 5 y 10 turnos](2026-12-12-ronda4-checkpoint1.md) |
| 2026-12-05 | [Ronda 3, checkpoint 4: se quita lo viejo, queda una sola combinación](2026-12-05-ronda3-checkpoint4.md) |
| 2026-12-05 | [Ronda 3: combinaciones de herramientas e informe hasta ahora](2026-12-05-ronda3-combinaciones.md) |
| 2026-12-05 | [Ronda 3: mejoras tras el segundo examen oculto](2026-12-05-ronda3-mejoras.md) |
| 2026-12-04 | [Ronda 3, checkpoint 3: ensamblador conectado, con las reglas viejas de respaldo](2026-12-04-ronda3-checkpoint3.md) |
| 2026-12-04 | [Ronda 3, checkpoint 2: generador y etiquetador entrenado](2026-12-04-ronda3-checkpoint2.md) |
| 2026-12-04 | [Ronda 3, checkpoint 1: normalizador y reglas pequeñas](2026-12-04-ronda3-checkpoint1.md) |
| 2026-12-04 | [Revisión con Claude, rondas de Codex y decisión de la ronda 3](2026-12-04-revision-claude-y-ronda3.md) |
| 2026-12-04 | [Prompt de la ronda 3 para Claude](2026-12-04-prompt-ronda3.md) |
| 2026-12-04 | [Laboratorio de voz v2 con Codex, evaluación y PR](2026-12-04-codex-voz-v2.md) |
| 2026-12-02 a 2026-12-03 | [Historial de conversación y desarrollo](2026-12-03-historial-conversacion.md) |
| 2026-12-03 | [Investigación de repositorios y estrategia técnica](2026-12-03-investigacion-repositorios.md) |
| 2026-12-03 | [Mejora de listas y nombres](2026-12-03-listas-y-nombres.md) |
| 2026-12-03 | [Corrección de órdenes múltiples en singular](2026-12-03-singular-multiple.md) |
| 2026-12-03 | [Nombres, duración y dictado largo](2026-12-03-dictado-largo.md) |

| 2026-12-03 | [Cierre de sesión y estado del laboratorio](2026-12-03-cierre-y-continuidad.md) |
| 2026-12-03 | [Orquestación de cuatro agentes para Codex](2026-12-03-orquestacion-4-agentes.md) |

| 2026-12-03 | [Fase 1 secuencial — lenguaje](2026-12-03-fase1-lenguaje.md) |

| 2026-12-03 | [Fase 2 secuencial — conversación](2026-12-03-fase2-conversacion.md) |

| 2026-12-03 | [Fase 3 secuencial — decisiones](2026-12-03-fase3-decisiones.md) |

| 2026-12-03 | [Fase 4 secuencial — integración web](2026-12-03-fase4-integracion.md) |

| 2026-12-03 | [Historial local de pruebas de voz](2026-12-03-historial-pruebas-voz.md) |

| 2026-12-03 | [Pruebas reales, disconformidad y reconstrucción del laboratorio](2026-12-03-reconstruccion-laboratorio.md) |

## Reglas para continuar

La comprensión del laboratorio v2 es independiente de `js/voz.js`. La reconstrucción conservó las reglas locales y el actor XState después de comparar las bibliotecas candidatas. [Informe de evaluación](2026-12-04-codex-voz-v2.md)

- Leer primero el historial, después la investigación y después el código vigente de `js/voz.js` y sus pruebas.
- Conservar lo que funciona; no reescribir ni incorporar dependencias sin demostrar una mejora con pruebas.
- Mantener la versión web como entorno inicial de prueba. Android será una fase posterior.
- No contratar APIs de IA, pagar por tokens ni introducir servidores nuevos como requisito.
- Hasta una autorización expresa para guardar, todas las acciones por voz son vistas previas; solo se permiten lecturas autenticadas. Nunca usar el texto como código ejecutable ni como consulta arbitraria.
- Registrar cada nueva sesión en un archivo fechado, enlazar commits y ejecuciones de CI, distinguir implementado / publicado / probado por el usuario / propuesto y anotar errores pendientes.
- El repositorio es público: no registrar nombres reales de alumnos, datos de pagos, credenciales, sesiones, grabaciones ni transcripciones con datos personales. Usar ejemplos ficticios.
- No confundir un commit, una solicitud de aprobación o un workflow iniciado con un despliegue exitoso.

Estos archivos son documentación técnica, no una transcripción oficial exportada del chat. No se incluyen en el paquete de la aplicación según el script actual `scripts/armar-web.sh`.
