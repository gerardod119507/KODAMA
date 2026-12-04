# Ronda 3, checkpoint 1: normalizador y reglas pequeñas

- **Fecha:** 4 de diciembre de 2026 (Bolivia, UTC−04:00)
- **Quién:** Claude (Opus 5.5), con el plan aprobado por el propietario.
- **Rama:** `claude/voz-r3-cp1`
- **Repositorio público:** solo nombres ficticios.

## Qué cambió

1. **Etapa 1 — `v2/normalizar.cjs`**, que corre al comienzo de `interpretar` (antes de las reglas de siempre):
   - la misma secuencia dicha dos veces seguidas cuenta una vez («el día el día»); los números no se tocan;
   - el mismo mes dicho dos veces cuenta una vez («en diciembre por diciembre», «para diciembre solo para el mes de diciembre»), salvo que una de las menciones sea una fecha concreta («del 5 de diciembre al 28 de diciembre»);
   - «este mes», «durante todo este mes» → el mes de hoy con su nombre (sin fecha de hoy no se agrega nada);
   - muletillas («o sea», «digamos») y cierres al final («y nada más», «todos», «otra vez», «por favor»);
   - «proclamemos» → «programemos»; «1:00» → «1»;
   - autocorrección de la hora: «a las 7 de la tarde 8 de la noche» → gana la última.
2. **Herencia de período** (`asociacion.cjs`): además de «también», «el mismo lunes / el mismo día» hereda la tarde o la noche de la clase anterior cuando la hora nueva no la dice.
3. El workflow del laboratorio corre también en las ramas `claude/voz-*`.

## Resultados (locales)

| Prueba | Resultado |
|---|---|
| Corpus `evaluacion.json` (164) | 100 %, todas las puertas |
| Corpus `desarrollo-v2.json` (350) | 100 % |
| Corpus `desarrollo-ronda2.json` (250) | 100 % |
| Pruebas del laboratorio v2 | 118 (10 nuevas en `normalizar.test.cjs`) |
| Pruebas de la app | 435 |
| p95 de `interpretar` | < 2 ms |
| Laboratorio publicado (gzip) | 51 KB |

## Pendiente para los siguientes checkpoints

- «martes y jueves de 1 a 2 y de 3 a 4» sigue preguntando (regla 11, checkpoint 3).
- Nombres mal oídos más allá de lo que ya tolera `alumnos.cjs` (checkpoint 2).
- Quitar los intérpretes viejos (`js/voz.js` salvo el micrófono, y el v1 del laboratorio): propuesto para el checkpoint 4, cuando ya no sirvan de comparación ni de respaldo. **Decisión del propietario:** en ese checkpoint también desaparece de la página la sección «Reconocimiento de voz (prueba)» de Configuración.

## Estado

Implementado y probado localmente. Publicación y prueba del propietario: ver el PR.
