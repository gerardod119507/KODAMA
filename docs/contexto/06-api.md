## API (acciones)

Desde el Checkpoint 13 cada pantalla pide **`KodamaApi.llamar(accion,
parametros)`** y la acción corre en la página (`js/backend/`), con sus
consultas a Supabase. Respuesta uniforme, igual que con el Web App:
`{ ok: true, data: ... }` o `{ ok: false, error: "..." }`; sin red, la
llamada falla. `KodamaApi.haySesion()` dice si hay sesión (reemplaza la
URL + token de antes).

**Fuente de verdad de los nombres:** el objeto `B.acciones` en
`js/backend/acciones.js` (antes `ACCIONES` en `apps-script/Code.gs`, con
los mismos nombres). Si el nombre que pide una pantalla no coincide
**letra por letra**, la respuesta es `accion_desconocida` con la acción
recibida y la lista de las válidas. Agregar una acción nueva es agregar una
entrada ahí, en un solo lugar.

Esta lista es una copia legible — si alguna vez no coincide con el código,
el código manda. (Las menciones al Web App, el token o "la hoja" son del
backend viejo: el comportamiento es el mismo.) `migrarAlumnosFractal` ya
no existe: era la herramienta para pasar a alumnos los nombres escritos en
los títulos, y antes de la mudanza no quedaba nada por vincular.

- `ping` — sin parámetros. Devuelve `{ mensaje, zonaHoraria }`; confirma que
  el Web App responde.
- `listarAreas` — sin parámetros. Devuelve un array de `{ nombre, color }`.
- `listarBloquesDia` — parámetro `fecha` (texto `YYYY-MM-DD`). Devuelve los
  bloques de ese día no archivados, ordenados por `inicio`. Cada bloque usa
  claves en ASCII —`titulo`, `area`, sin tildes— aunque en la hoja las
  columnas se llamen `título`/`área`, para que el JSON no dependa de
  codificación: `{ id, titulo, area, tipo, fecha, inicio, fin, etiqueta,
  notas, creado, actualizado, archivado }`.
- `listarBloquesRango` — parámetros `desde` y `hasta` (texto
  `YYYY-MM-DD`, ambos incluidos). Mismo formato de bloque que
  `listarBloquesDia`, sin archivados, ordenados por `fecha` y después
  `inicio`. Falla con `rango_invalido` si una fecha está mal escrita o
  `desde` es posterior a `hasta`. Lo usa la vista de semana.
- `generarHorario` — sin parámetros. Lee la hoja `Horario`, crea/actualiza
  bloques fijos en `Bloques` (ver "Modelo de datos" para el algoritmo
  completo) y devuelve `{ creados, actualizados, archivados }`.
- `crearBloque` — parámetro `bloque` con `{ titulo, area, tipo, fecha,
  inicio, fin, etiqueta, notas }`. Valida todo antes de escribir (área
  existente, tipo válido, formatos de fecha/hora, `inicio < fin`) y falla
  sin tocar la hoja si algo está mal. El id es `b` + 8 hexadecimales, **sin
  sufijo de fecha**, así el generador del horario nunca lo confunde con un
  bloque de serie. Devuelve el bloque creado.
- `actualizarBloque` — parámetros `id` y `cambios`. Solo toca los campos que
  vienen en `cambios`; el resto queda como estaba. Revalida el bloque
  completo antes de escribir.
- `archivarBloque` — parámetro `id`. Marca `archivado = TRUE`. Nunca borra.
- `cambiarEstadoBloque` — `id`, `estado` (`programada` | `dictada` |
  `cancelada`; `movida` no se elige) y `motivo` opcional (solo cuenta si
  es `cancelada`). `dictada` solo en Academia Fractal (si no,
  `dictada_solo_fractal`). Devuelve el bloque.
- `moverBloque` — `id`, `fecha`, `inicio`, `fin`. Guarda el original la
  primera vez y marca `movida` (ver "Estado de la clase"). Devuelve el
  bloque.
- `listarHorario` — sin parámetros. Devuelve todas las reglas de la hoja
  `Horario`, incluidas las archivadas (con `archivado: "TRUE"`), para el
  editor de la app.
- `crearRegla` — parámetro `regla`. Asigna el id de serie y valida con la
  misma función que usa el generador, así un error se ve al guardar y no
  recién al regenerar.
- `actualizarRegla` — parámetros `id` y `cambios`, misma lógica parcial que
  `actualizarBloque`.
- `archivarRegla` — parámetro `id`. La regla deja de generar bloques; sus
  bloques futuros se archivan en la próxima corrida de `generarHorario`.
- `crearRegla`/`actualizarRegla`/`archivarRegla` aceptan `regenerar: true`:
  después de guardar corren `generarHorario()` en la **misma petición** y
  devuelven la regla con `generado: { creados, actualizados, archivados }`
  (un solo viaje: la grilla y el Sheet quedan al día).
- `borrarRegla` — `id`. **Borra de verdad** la fila de `Horario` y sus
  bloques de hoy en adelante que no estén dictados; las pasadas (y las
  dictadas) quedan para el cobro. Devuelve `{ borradas, quedan }`. Es lo
  que usa "Alumnos fijos". Las clases pasadas quedan como una serie sin
  regla: "Limpiar bloques generados" (Configuración) las borraría, así
  que ahí no se tocan si cuentan para el cobro.
- `borrarBloque` — `id`. Borra de verdad una clase **suelta** (`b…`). Una
  de un horario fijo falla con `bloque_de_horario_fijo` (el generador la
  volvería a crear) y una dictada con `bloque_dictado`.
- `listarFijosSueltos` — las clases sueltas de Academia Fractal con tipo
  `fijo`, de hoy en adelante y sin archivar (las creadas con el + eligiendo
  "Fijo").
- `listarSeries` — sin parámetros. Devuelve
  `[{ idSerie, titulo, cantidad }]` con las series que hoy tienen bloques,
  incluidas las **huérfanas** (sin fila en `Horario`), que son las que hay
  que poder limpiar.
- `borrarSerie` — parámetro `idSerie`. **Borra de verdad** (no archiva) las
  filas de `Bloques` de esa serie, y devuelve `{ borrados }`. Es la única
  excepción a "archivar en vez de borrar": existe para limpiar datos de
  prueba sin editar el Sheet a mano. Sin `idSerie` falla; nunca borra
  bloques que no pertenezcan a una serie (reuniones, bloques manuales).
- `listarAlumnos` — sin parámetros. Devuelve `{ alumnos, cursos,
  colegios }` en una sola llamada (alumnos archivados incluidos).
- `crearAlumno` — parámetro `alumno` (`nombre`, `apellido`, `curso`,
  `colegio`, `tarifa_hora`, `forma_pago`, `notas`). Valida y rechaza
  duplicados por nombre+apellido.
- `actualizarAlumno` — `id` y `cambios` (solo los campos que vienen).
- `archivarAlumno` — `id`. Nunca borra.
- `guardarCatalogo` — `tipo` (`cursos`/`colegios`), `item: { nombre,
  corto }` y opcional `anterior` (nombre completo actual, para editar).
- `importar` — `modo` (`alumnos`/`horario`), `texto` (filas con
  tabulaciones) y `aplicar` (`false` = vista previa). Devuelve `{ resumen,
  filas: [{ numero, estado, detalle }], catalogosNuevos }`.
- `migrarAlumnosFractal` — `aplicar` y opcional `ids` (filas elegidas).
  Devuelve `{ alumnosNuevos, filas, sinResolver }`.
- `importar` con `modo: 'historico'` — clases pasadas ya dictadas (ver
  "Importar histórico"). Devuelve además `alumnosNuevos`.
- `listarPagos` — todos los pagos (archivados incluidos).
- `crearPago` — `pago: { alumno_id, desde, hasta, monto, fecha_pago,
  estado, notas }`. Valida todo y falla sin escribir.
- `actualizarPago` — `id` y `cambios` (solo los campos que vienen).
- `archivarPago` — `id`. Nunca borra.
- `listarPlantillas` — las plantillas activas (sin archivadas).
- `crearPlantilla` — `plantilla: { nombre, area, tipo, titulo, alumno_id,
  duracion, lugar, etiqueta }`. Valida y falla sin escribir.
- `archivarPlantilla` — `id`. Nunca borra.
- `crearBloque`/`actualizarBloque` y `crearRegla`/`actualizarRegla`
  aceptan además `alumno_id` (ids separados por coma); con alumnos, el
  título es opcional. Un id que no existe falla con `alumno_no_encontrado`.
  También aceptan `lugar` (texto libre), igual que `crearAlumno`/
  `actualizarAlumno` (lugar habitual). El importador reconoce las columnas
  `lugar`/`aula` (reglas) y `lugar`/`lugar habitual` (alumnos).

Se agrega una acción por checkpoint; esta lista se mantiene al día.
