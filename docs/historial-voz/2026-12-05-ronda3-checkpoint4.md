# Ronda 3, checkpoint 4: se quita lo viejo, queda una sola combinación

- **Fecha:** 5 de diciembre de 2026 (Bolivia, UTC−04:00)
- **Quién:** Claude (Opus 5.5), con la orden del propietario: «Borra el otro. Solo el que tengo, con el que tengo que hacer pruebas tiene que estar disponible».
- **Rama:** `claude/voz-r3-cp4`

## Por qué

En la prueba del 5 de diciembre el propietario dictó en la sección vieja «Reconocimiento de voz (prueba)» (motor `actual`), creyendo que probaba la versión nueva: por eso «no le entendía». Dejar una sola puerta de entrada evita esa confusión.

## Qué se quitó

- **Configuración → «Reconocimiento de voz (prueba)»** (botón «Probar micrófono», texto reconocido y el intérprete con alumnos reales).
- **El intérprete viejo de `js/voz.js`** (unas 700 líneas). Queda solo el micrófono (`KodamaVoz.dictar`, `disponible`, `cancelar`, `finalizar`, `mensaje`), que usa el laboratorio.
- **El intérprete v1 del laboratorio** (`experiments/voz-conversacional/lenguaje.cjs`, `gramatica.cjs`) y la comparación contra él en `v2/evaluar.cjs` (la puerta «ventaja», que medía cuánto superaba v2 al viejo).
- **El selector de combinaciones:** el laboratorio usa siempre **Etiquetador + Fuse.js**, la que eligió el propietario. Las otras dos siguen en el código (`v2/votantes.cjs`) para medir, pero no se ven en la app.
- **Pruebas del intérprete viejo** (`tests/voz-interprete`, `voz-lotes`, `voz-flexible`, `voz-duracion-dictado`, `voz-singular-multiple`, `voz-laboratorio-lenguaje`): 115 pruebas de código que ya no existe. Se quedan las del micrófono (`tests/voz.test.js`) y del historial.

## Qué queda de respaldo (a propósito)

Las reglas viejas **dentro de v2** (`temporal.cjs`, `asociacion.cjs`): cuando el etiquetador duda, responden ellas y preguntan. Sin ellas muchas frases dejarían de funcionar.

## Cambios de soporte

- `motor.cjs` ya no acepta otro intérprete: siempre v2. Su prueba (`motor.test.cjs`) usa v2.
- `benchmark.cjs` mide v2 (Etiquetador + Fuse.js): p95 1,1 ms.
- `.github/workflows/pages.yml` instala las dependencias de v2 antes de las pruebas del laboratorio (las necesita `motor.test.cjs`). Es un cambio de publicación (nivel 3), dentro de la orden del propietario de quitar lo viejo y publicar.
- La prueba en Chromium ahora exige que la sección vieja y el selector **no** estén en la página.

## Pruebas

| Qué | Resultado |
|---|---|
| App (`npm test`) | 320 pasan (antes 435: se fueron las 115 del intérprete viejo) |
| Laboratorio | 18 pasan |
| v2 | 150 pasan |
| Corpus (3) | 100 %, sin inventados, completos falsos ni duplicados |
| Paquete del laboratorio | 117,8 KB gzip |
| Chromium | `labTest: ok` |

**Estado:** implementado y probado; publicado al unir a `main`. Falta que el propietario pruebe en Configuración → Laboratorio de voz.
