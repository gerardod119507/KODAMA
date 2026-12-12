---
name: cerrar-checkpoint
description: Cierra un checkpoint de KODAMA. Úsala solo cuando la persona pida "cierra el checkpoint" o "cerrar-checkpoint".
---

# Cerrar un checkpoint

Sigue estos pasos en orden. No te saltes ninguno; si uno no se puede hacer, dilo.

1. **Pruebas.** Corre `npm test` y pega el total real (pruebas,
   pasan, fallan). Si algo falla, corrige con el tope de 3 intentos de `AGENTS.md`.
2. **Revisión propia.** Relee el diff completo con `docs/formato-de-revision.md`. Quita
   lo que no tenga que ver con la tarea.
3. **Ver el cambio.** Levanta `python3 -m http.server 8000` y abre la pantalla cambiada,
   en tamaño celular y computadora, tema claro y oscuro, sin errores en la consola. Sin
   sesión no hay datos: no inicies sesión en la base real. Si no puedes verlo (celular, base real), anótalo como NO VERIFICADO.
4. **Nota de traspaso** en la descripción del PR (AGENTS.md, sección 5, punto 11).
5. **Explicación para la persona**, en español simple y en este orden:
   - Qué cambió (2 o 3 frases, sin jerga).
   - Qué debes hacer: pasos exactos, numerados.
   - Qué debes observar.
   - Cómo confirmar que funcionó.
   - Qué no se pudo probar.
6. **Nivel de riesgo.** Si el cambio es de nivel 3, no lo unas: pide el sí de la persona.
