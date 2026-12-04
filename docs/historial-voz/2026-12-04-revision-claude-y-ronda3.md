# Revisión con Claude, rondas de Codex y decisión de la ronda 3

- **Fecha:** 3 y 4 de diciembre de 2026 (Bolivia, UTC−04:00)
- **Participantes:** el propietario, Claude (revisión y diseño de prompts) y Codex (implementación con cuatro subagentes).
- **Repositorio público:** este documento no contiene nombres reales ni transcripciones.

## 1. Diagnóstico inicial (3 de diciembre)

- El laboratorio publicado (`e3a68fb`) envolvía el mismo intérprete de reglas de `js/voz.js`. XState ordenaba la conversación, pero no mejoraba la comprensión.
- En 14 dictados reales del propietario, el laboratorio viejo no armó ninguna propuesta completa.

## 2. Rondas con Codex

| Ronda | PR | Lo que Codex reportó | Examen oculto del revisor (Claude) |
|---|---|---|---|
| v2 | #39 | 100/100 en su corpus | **3/14** dictados reales y 3/12 frases nuevas. Sobreajuste: 136 de las 164 frases contenían «clase». |
| Corrección (patrones A–L) | #39 actualizado | 225/225 en el corpus nuevo, 535 pruebas | **12/14** reales y 14/19 frases nuevas |
| Ronda 2 (patrones M–V) | #40 (`ec5ab7e`) | 3 puertas en verde, 108 pruebas del laboratorio | **21/22** dictados del 4 de diciembre (mañana) y **16/20** dictados del 4 de diciembre (tarde) |

Puntos de cada ronda:

- Las librerías NLP.js, Chrono y RRule se midieron dos veces. Empataron con las reglas propias y quedaron fuera. Recognizers-Text quedó fuera por su peso (341 KB gzip).
- En la ronda 2 se agregaron dos invariantes en el código: cero duplicados y cero «completo falso».
- Retrocesos detectados en la ronda 2:
  - decir el mes dos veces («clases para diciembre… solo para el mes de diciembre») ya no arma la repetición;
  - «el siguiente martes y el siguiente viernes… y así por dos semanas seguidas» arma fechas y horas equivocadas.
- Fallos pendientes en la ronda 2:
  - «este mes»;
  - «durante todo este mes… los jueves»;
  - «en diciembre por diciembre»;
  - «martes y jueves de 1 a 2 y 3 a 4».

## 3. Incidente de despliegue

El PR #40 se fusionó a las 17:01 y el propietario probó a las 17:09, pero recibió la versión anterior. Causa: `sw.js` responde primero con lo guardado y actualiza por detrás, así que la versión nueva recién se ve al abrir la app por segunda vez después del despliegue (comportamiento documentado en `CLAUDE.md`).

**Regla nueva:** al publicar un cambio del laboratorio, confirmar que GitHub Pages terminó y avisar al propietario que abra la app dos veces antes de probar.

## 4. Decisiones del propietario (4 de diciembre)

- No usar un modelo de lenguaje externo. Se evaluó el nivel gratuito de Gemini y se descartó: Google usa los datos para mejorar sus productos, y el propietario quiere algo propio, sin depender de Google.
- Repetir el mismo mes o la misma palabra de forma seguida es trabarse; cuenta una sola vez.
- Una misma orden puede tener varias clases el mismo día para alumnos distintos («el lunes a las 4 para A y el mismo lunes de 5 a 6 para B»).
- **Cambio de arquitectura para la ronda 3:** pasar de cientos de condicionales a tres etapas:
  1. **normalizar:** quitar repeticiones, muletillas y errores típicos del dictado;
  2. **etiquetar:** un etiquetador de secuencias entrenable y local (perceptrón promediado o CRF lineal, sin dependencias ni red);
  3. **armar:** unas 12 reglas generales de ensamblaje.

  XState sigue a cargo de la conversación.
- La ronda 3 la ejecuta Claude (Opus 5.5) dentro de un proyecto, con el prompt `2026-12-04-prompt-ronda3.md`.

## 5. Estado al cierre

| Estado | Qué |
|---|---|
| Publicado | Laboratorio v2 con la ronda 2 (`ec5ab7e`), solo en la web |
| Pendiente | Probar la ronda 2 abriendo la app dos veces, ronda 3 y guardado real de clases (fuera de alcance por ahora) |
| Examen oculto | Lo conserva el propietario: 14 dictados del 3 de diciembre y 42 del 4 de diciembre, en archivos JSON exportados desde el historial local de pruebas. No se suben al repositorio. |
