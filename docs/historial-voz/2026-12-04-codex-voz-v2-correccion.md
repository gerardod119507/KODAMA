# 2026-12-04 — Corrección del laboratorio de voz v2

## Estado de avance

- Coordinación inicial terminada. El corpus de desarrollo reúne 350 casos ficticios, 25 por patrón, incluidos D2 y D3. En 250 casos (71,43 %) no aparece «clase» ni «clases». El corpus congelado se conserva como regresión.
- Agentes A, B, C y D pendientes de integración. Los patrones A–L están pendientes de corrección.
- Versión inicial en desarrollo: 5/225 órdenes completas, 0/100 primeras preguntas correctas, 8 completos falsos, 18 casos con datos inventados, 52 con clases de más y 124/325 rechazos falsos. Regresión: 100/100 órdenes completas y 38/38 preguntas.
- Siguiente paso exacto. Crear los cuatro worktrees desde este commit, ejecutar los arreglos A–D en paralelo e integrar cada entrega con su medición de regresión. Ejecutar `node experiments/voz-conversacional/v2/evaluar.cjs --desarrollo --detalle` para reproducir la medición inicial.

El informe anterior describe la primera entrega del PR. El revisor obtuvo 3/14 en dictados reales y 3/12 en órdenes nuevas; el corpus de regresión anterior conserva su utilidad para detectar roturas en los casos cubiertos. El examen oculto queda bajo custodia del revisor. [PR #39](https://github.com/gerardod119507/KODAMA/pull/39)
