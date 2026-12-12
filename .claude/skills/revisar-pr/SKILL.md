---
name: revisar-pr
description: Revisa un PR de KODAMA con el formato de revisión. Úsala solo cuando la persona pida "revisa el PR" o "revisar-pr".
---

# Revisar un PR

1. Lee las reglas del proyecto (`AGENTS.md`) y el formato de revisión
   (`docs/formato-de-revision.md`).
2. Sigue sus reglas:
   - código y pruebas primero, descripción del PR después;
   - cada problema con archivo y línea; sin evidencia, es una duda comprobable;
   - si ya hay otra revisión, no la leas hasta terminar la tuya.
3. Corre las pruebas y pega el resultado real.
4. Revisa los límites de `AGENTS.md`: ¿toca algo protegido? ¿datos reales? ¿`innerHTML` con
   texto de usuario? ¿librerías nuevas?
5. Devuelve: veredicto, problemas con gravedad, evidencia, dudas y nivel de confianza.
6. No apruebes, no unas ni publiques nada.
