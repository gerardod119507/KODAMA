# Ronda 3, checkpoint 2: generador y etiquetador entrenado

- **Fecha:** 4 de diciembre de 2026 (Bolivia, UTC−04:00)
- **Quién:** Claude (Opus 5.5), con el plan aprobado por el propietario («dale»).
- **Rama:** `claude/voz-r3-cp2`
- **Repositorio público:** solo nombres ficticios. El examen oculto se evaluó fuera del repositorio.

## Examen oculto del checkpoint 1

38 dictados reales distintos (sin vacíos ni repetidos), juzgados a mano: **26 bien** (clases correctas o la pregunta que correspondía). Ninguno dio «completo falso» ni duplicados.

| Fallo | Casos | Patrón nuevo del generador |
|---|---|---|
| Solo el nombre o apellido mal oído: pregunta cuál alumno aunque haya uno solo | 6 | nombre solo, apellido mal oído, sin mayúsculas |
| Cadenas largas (varios días con su hora y su alumno, sin «para» o sin conector; «el siguiente martes y el siguiente viernes… por dos semanas») | 5 | `cadena` sin conector y sin «para», `siguientes` |
| Año pasado sin «año» delante | 1 | año suelto antes de la fecha |

## Qué se agregó (nada cambia todavía en la app)

- `v2/etiquetador.cjs` (233 líneas, sin librerías): perceptrón promediado con decodificación de izquierda a derecha y restricción BIO. Rasgos: palabra, sin tildes, prefijo y sufijos, clase (número, reloj, año, día, mes, número en palabras), vecinas hasta ±2 (+3 adelante), si se parece a un nombre del catálogo y las dos etiquetas anteriores. 18 etiquetas en formato BIO.
- `v2/generador.cjs`: frases con etiqueta conocida al estilo del propietario, 7 patrones (`simple`, `cadena`, `repeticion`, `mismo`, `cantidad`, `reparto`, `siguientes`), orden libre, con y sin «para», autocorrecciones, festivos, años, alumnos nuevos. Reproducible por semilla.
- `v2/reglas-etiquetas.cjs`: etiqueta los corpus existentes con reglas (las mismas convenciones), solo para entrenar. Revisado por muestreo (unas 60 frases); coincide con el generador en el 94,9 % de las palabras.
- `v2/entrenar.cjs` (`npm run entrenar`, ~50 s en Node): 4000 frases generadas + 625 de los corpus para entrenar; prueba con 1000 frases generadas **con nombres que no vio** y 148 frases de los corpus. Guarda `v2/etiquetador-pesos.json`.

## Métricas

| Conjunto de prueba | Palabras bien | Frases exactas |
|---|---|---|
| Generador (1000, nombres nuevos) | 99,8 % | **96,5 %** (puerta ≥ 90 %) |
| Corpus etiquetados con reglas (148) | 99,3 % | 88,5 % |

| Etiqueta | F1 generador | F1 corpus |
|---|---|---|
| VERBO | 100 | 97,7 |
| ALUMNO | 99,5 | 98,5 |
| ALUMNO_NUEVO | 100 | 100 |
| CANTIDAD | 100 | 100 |
| DIA | 100 | 99,7 |
| FECHA | 98,5 | 98 |
| MES | 98,2 | 100 |
| ANIO | 98,7 | 100 |
| RELATIVO | 99,3 | 100 |
| FESTIVO | 100 | 88,9 |
| HORA | 99,7 | 100 |
| PERIODO | 99,9 | 99,7 |
| RANGO | 99,8 | 99,1 |
| DURACION | 100 | 100 |
| REPETICION | 99 | 97,5 |
| MISMO | 100 | 94,4 |
| CONECTOR | 99,7 | 95,2 |
| RELLENO | 100 | 100 |

- **Pesos:** 2759 rasgos, 91 KB, **25 KB gzip** (presupuesto ≤ 60 KB). Pesos enteros, sin los menores a 2.
- **Velocidad:** etiquetar una frase tarda menos de 1 ms en Node (prueba: p95 < 20 ms).
- Los tres corpus anteriores siguen en 100 % (el intérprete no cambió). Pruebas del laboratorio: 126.
- Las diferencias en el corpus son en parte errores de las reglas de etiquetado (por ejemplo «para los dos», «cada una», fechas `19/12/2026`), no del etiquetador.

## Siguiente

Checkpoint 3: el ensamblador de 12 reglas lee estas etiquetas y arma las clases dentro de `lenguaje.cjs`, con las reglas viejas como respaldo, y se miden las puertas.

## Estado

Implementado y probado localmente. Publicación: ver el PR.
