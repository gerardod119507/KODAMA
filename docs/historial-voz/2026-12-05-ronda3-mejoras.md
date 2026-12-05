# Ronda 3: mejoras tras el segundo examen oculto

- **Fecha:** 5 de diciembre de 2026 (Bolivia, UTC−04:00)
- **Quién:** Claude (Opus 5.5), aprobado por el propietario («ya dale esas mejoras»), antes del checkpoint 4.
- **Rama:** `claude/voz-r3-mejoras`
- **Repositorio público:** solo nombres ficticios. El examen se evaluó fuera del repositorio y sus frases no se usaron para ajustar.

## Segundo examen oculto (antes de estas mejoras)

68 dictados distintos, 30 nuevos. Nuevos: 22 de 30 bien; total, unos 55 de 68. Cero «completo falso» y cero duplicados.

| Fallo | Casos | Cambio general |
|---|---|---|
| Varios alumnos, con el nombre después del día o la hora | 4 | generador: cadenas de hasta 5 alumnos, ordinales («la segunda para…») |
| Cantidades mezcladas («tres clases para uno y cuatro para otro») | 2 | R9: la cantidad tiene que cuadrar; con días que se repiten sin período, da las semanas |
| «todos los martes de diciembre, del 5 al 30» | 1 | dos alcances se cruzan (vale lo que está en los dos) |
| «este martes y el siguiente martes» | 1 | si el mismo día ya se dijo, «el siguiente» es el de la semana de después |

Además: «de 5 a 7 de la tarde 7 de la noche» se corrige a la última hora dicha, y un nombre propio que el etiquetador no reconoce detiene al ensamblador (si no, su clase quedaría con el alumno de al lado).

## Resultado

| Medida | Resultado |
|---|---|
| Examen oculto, frases nuevas | **27 de 30** (antes 22); quedan: días sin decir con un rango, «el viernes» dicho un viernes con otros alumnos, y «10 clases, 5 para…» |
| Corpus anteriores | 100 % los tres |
| Generador (frases exactas, nombres nuevos) | 96,1 % |
| Pruebas | app 435, laboratorio 18, v2 145 |
| Paquete del laboratorio | 86 KB gzip; pesos 26 KB gzip |
| Chromium | `labTest: ok` |

**Estado:** implementado y probado; publicado al unir a `main`. Falta la prueba del propietario.
