## Modelo de datos (heredado del Sheet)

> Las reglas de esta sección (qué significa cada columna, cómo se generan
> y mueven las clases) siguen valiendo tal cual: el backend se pasó a
> `js/backend/` sin cambiar comportamiento. Lo que cambió es dónde se
> guardan (tablas de Supabase, ver arriba). Las partes sobre formato de
> celdas, columnas agregadas al final, `asegurarEstructura` y ordenar la
> hoja son historia del Sheet.

### Hoja `Areas`
4 filas fijas al arrancar (sin fila para "Reunión": no es un área, es un
tipo de bloque):

| nombre | color |
|---|---|
| Universidad | `#245A8D` |
| Academia Fractal | `#8A5A00` |
| Startup | `#6650A4` |
| Personal | `#476A54` |

### Hoja `Bloques`
Columnas: `id`, `título`, `área`, `tipo` (`fijo` / `variable` / `reunión`),
`fecha`, `inicio`, `fin`, `etiqueta`, `notas`, `creado`, `actualizado`,
`archivado`, `alumno_id`, `lugar`, `estado`, `fecha_original`,
`inicio_original`, `fin_original`, `motivo`.

- **Fecha y hora se guardan como TEXTO**, formato `YYYY-MM-DD` y `HH:mm`
  (ej. `2026-09-22`, `14:30`). Motivo: si se guardan como tipo Fecha/Hora,
  Google Sheets las autoconvierte según el locale y rompe el formato al leer
  desde Apps Script o al editar manualmente en la hoja. Guardarlas como texto
  evita esa conversión silenciosa.
- **Zona horaria:** `America/La_Paz` en dos lugares — configuración regional
  del Google Sheet (Archivo → Configuración) y configuración del proyecto de
  Apps Script (`appsscript.json` → `timeZone`). Debe coincidir en ambos o los
  cálculos de fecha/hora en Apps Script quedan desfasados.
- **Ordenada por `fecha` y `inicio`** (Checkpoint 6.5): `generarHorario`
  escribe la grilla ordenada (en memoria, sin llamadas extra), y
  `crearBloque`/`actualizarBloque` (si cambió fecha u hora) llaman a
  `ordenarHojaBloques()` — una sola operación de Sheets. Motivo: las
  lecturas (`leerFilasEntreFechas`) leen primero solo la columna `fecha` y
  después solo el tramo de filas entre la primera y la última fecha
  pedida; con la hoja ordenada ese tramo es exactamente la semana. **La
  corrección no depende del orden**: si la hoja se desordena a mano, el
  tramo es más largo (más lento) pero sigue incluyendo todo.
- **Archivar, no borrar:** `archivado` es `TRUE`/`FALSE` (o vacío).
  Excepciones, pedidas por Gerardo (Checkpoint 12): `borrarRegla` (un
  alumno fijo de Fractal, con sus clases de hoy en adelante; las pasadas y
  las dictadas quedan), `borrarBloque` (solo una clase suelta `b…` no
  dictada) y `borrarSerie` (limpieza de pruebas).
- **`etiqueta`** (Checkpoint 4): texto libre, opcional. Para Startup se
  sugieren "Nerak", "Data cocha" y "otro" — sugieren, no restringen: la
  celda tiene una lista desplegable de Sheets con "permitir inválido"
  activado (`SpreadsheetApp` → `DataValidationBuilder.setAllowInvalid(true)`),
  así que se puede escribir cualquier otra cosa. Cambiarla nunca requiere
  regenerar nada: el generador del horario (ver más abajo) nunca toca
  `etiqueta` ni `notas` en un bloque que ya existía, solo las completa al
  crearlo por primera vez.
- **Columna agregada en el Checkpoint 4 a una hoja que ya tenía datos:**
  `asegurarHojaBloques()` (Code.gs) detecta si falta `etiqueta` en el
  encabezado y, si falta, inserta la columna justo antes de `notas` con
  `insertColumnBefore` — corre las columnas existentes sin tocar ninguna
  fila. Si la hoja ya tiene `etiqueta`, no hace nada (idempotente).

- **`alumno_id`** (Checkpoint 7): ids de la hoja `Alumnos` separados por
  coma (una clase puede tener varios alumnos). Va **al final** (columna
  13), agregada sola con `migrarColumnaAlFinal()` para no mover ninguna
  columna existente. Con alumnos, el `título` es opcional y guarda solo un
  tema ("Física"): **el nombre del alumno no vive en el título**, se arma
  desde el vínculo (ver "Alumnos").
- **`lugar`** (cierre del Checkpoint 7): dónde es la clase (en la UMSS, el
  aula: "Aula E511"). Texto libre, opcional, **al final** (columna 14),
  agregado con `migrarColumnaAlFinal()`.
- **Estado de la clase** (Checkpoint 8), columnas 15–19 al final:
  `estado` (`programada` | `dictada` | `movida` | `cancelada`; **vacío =
  programada**, así los bloques de antes no hubo que tocarlos),
  `fecha_original`/`inicio_original`/`fin_original` (dónde estaba antes de
  moverse) y `motivo` (solo si está cancelada, opcional, hasta 200
  letras). Reglas:
  - Un bloque nuevo (y un duplicado) empieza programado. Las clases
    pasadas **siguen programadas hasta que Gerardo las marque**: nada se
    marca dictado solo.
  - `movida` no se elige: la pone `moverBloque` (el botón "Mover" de la
    ficha) y guarda el original **una sola vez** (moverla otra vez no lo
    pisa). Si vuelve exactamente a su fecha y hora originales, deja de
    estar movida. Una dictada o cancelada que se mueve conserva su
    estado. Desmarcar una dictada que se había movido la deja `movida`.
  - "Editar" puede cambiar la fecha sin marcarla movida: es para
    corregir un error, no para reprogramar.
  - **El generador del horario no toca una clase movida** (igual que una
    archivada): si no, al regenerar la devolvería a su día original.
  - Cancelada no suma horas ni monto, y su horario queda libre: no lleva
    borde de superposición ni casilla "ocupado" en otras capas.
  - **`dictada` solo existe en Academia Fractal** (sirve para cobrar; en
    Universidad, Startup y Personal no se dicta nada). `cambiarEstadoBloque`
    rechaza `dictada` en otra área (`dictada_solo_fractal`); **cancelar y
    mover valen en todas las áreas**. Si una dictada pasa a otra área
    (con "Editar" o porque su regla cambió de área), vuelve a programada
    (o a movida si se había movido) — `quitarDictadaFueraDeFractal()` en
    Bloques.gs. En el navegador, `KodamaClases.estado()` aplica la misma
    regla, así un dato viejo o una semana guardada en el dispositivo nunca
    muestra ✓ ni suma fuera de Fractal.
  - **Corrección de datos (una vez):** las dictadas de otras áreas que
    había en la hoja vuelven a programada (o movida) con
    `corregirDictadasFueraDeFractal()`, que corre dentro de
    `asegurarEstructura()`. `VERSION_DATOS` (Code.gs) es parte de la
    firma de la estructura: subirla en 1 hace que una corrección nueva
    corra sola en la primera petición después del despliegue.

### Hoja `Horario` (Checkpoint 4)
Columnas: `id`, `título`, `área`, `días`, `inicio`, `fin`, `desde`, `hasta`,
`etiqueta`, `notas`, `archivado`. Cada fila es una **regla** ("esta clase se repite estos
días, entre estas fechas"), no una clase puntual.

- **`id`**: lo asigna siempre `generarHorario()` y lo escribe de vuelta en
  la hoja. **Tiene forma fija: `h` + 8 caracteres hexadecimales**
  (`PATRON_ID_SERIE` en Horario.gs). Cualquier valor que no tenga esa forma
  —celda vacía, un texto pegado a mano, un resto de una prueba— se
  reemplaza por uno nuevo. Una vez asignado es estable: no cambia al
  regenerar. Motivo de la forma fija: sin ella no había manera de
  distinguir un id puesto por el generador de basura en la celda, y un
  ejemplo de la documentación (`(vacío)`) terminó copiado literalmente,
  generando bloques con id `(vacío)-2026-09-22`. La unicidad se verifica
  contra los otros ids de la hoja antes de asignar.
- **`días`**: abreviaturas en español separadas por lo que sea (coma,
  espacio, guion, barra) — `Lun`, `Mar`, `Mié`, `Jue`, `Vie`, `Sáb`, `Dom`,
  con o sin tilde, mayúscula o minúscula (`parseDias()` en Horario.gs solo
  mira las primeras 3 letras sin tilde). Un día no reconocido tira un error
  que nombra el token y la fila, no falla en silencio.
- **`inicio`/`fin`**: `HH:mm`. **`desde`/`hasta`**: `YYYY-MM-DD`. Mismo
  formato de texto que en `Bloques`, mismo motivo (Sheets no debe
  autoconvertirlas).
- **`alumno_id`** (Checkpoint 7): igual que en `Bloques`, al final
  (columna 12). El generador lo copia a cada bloque que crea y lo refresca
  en los que actualiza, igual que el título. Una fila sin título pero con
  alumnos es una regla válida.
- **`lugar`**: al final (columna 13). El generador lo copia a cada bloque y
  lo **refresca** en los futuros que actualiza, igual que título y hora: si
  cambia el aula en la regla, cambia en todas las clases futuras (un
  cambio puntual de aula en un solo bloque se pisa al regenerar).
- **`archivado`** (Checkpoint 5): `TRUE` o vacío. Una regla archivada deja
  de generar bloques, y sus bloques futuros se archivan en la próxima
  corrida. Se agregó **al final** de la hoja (no en el medio) para no mover
  ninguna columna existente; `migrarColumnaArchivadoHorario()` en Horario.gs
  lo hace solo y es idempotente.

**`generarHorario()` (Horario.gs) — cómo genera:**

1. Por cada fila de `Horario` con título, calcula todas las fechas entre
   `desde` y `hasta` cuyo día de semana está en `días`.
2. **Nunca toca el pasado**: de esas fechas, solo procesa las que son de
   hoy en adelante (`fecha >= hoy`, comparación de texto `YYYY-MM-DD`, que
   ordena igual que una fecha real). Aunque `desde` sea anterior a hoy, esas
   fechas pasadas simplemente no se generan ni se tocan.
3. El `id` de cada bloque generado es `idDeLaRegla + '-' + fecha` — estable
   entre corridas, así una fecha ya generada se **actualiza** (no se
   duplica) la próxima vez.
4. Si el bloque para esa fecha **ya existe y está archivado** (Gerardo
   canceló esa clase puntual archivándola), no se toca — ni se actualiza ni
   se "revive".
5. Si el bloque ya existe y no está archivado, se refrescan `título`,
   `área`, `tipo` (siempre `fijo`), `inicio`, `fin`; **nunca** se tocan
   `etiqueta`, `notas` ni `archivado` (son del bloque puntual, no de la
   regla).
6. Si el bloque no existe, se crea con `etiqueta` copiada de la regla,
   `notas` vacío.
7. Si una fecha futura **ya existía** de una corrida anterior pero la regla
   editada ya no la genera (se acortó `hasta`, se sacó un día), esa fila se
   **archiva** — nunca se borra (regla del proyecto).
8. Todo el cálculo se hace en memoria y se escribe con una sola lectura y
   una sola escritura de toda la hoja `Bloques` (no una llamada a Sheets por
   fila), para que no sea lento con varias reglas.

Devuelve `{ creados, actualizados, archivados }`. El botón "Generar horario
del semestre" en `config.html` llama a la acción `generarHorario` y muestra
ese resumen.

**Cancelar una clase puntual** (un feriado, una clase que no fue): desde
el Checkpoint 8, "Cancelar clase" en la ficha (estado `cancelada`, con
motivo opcional); sigue visible, tachada, y cuenta en las estadísticas
como cancelada. Archivar queda para lo que no debería existir (un error,
una prueba). Nunca se edita `Horario` para eso — `Horario` son las reglas
generales, no el detalle de cada semana.

### Hoja `Alumnos` y catálogos `Cursos` / `Colegios` (Checkpoint 7)

`Alumnos`: `id`, `nombre`, `apellido`, `curso`, `colegio`, `tarifa_hora`,
`forma_calculo`, `forma_pago`, `notas`, `archivado`, `lugar`. Todo en
formato texto. `lugar` es el **lugar habitual** de sus clases (al final,
agregado después).

- **`id`**: `a` + 8 hexadecimales, lo pone el backend. **Un alumno
  cargado a mano en el Sheet sin id** (fila con nombre y `id` vacío)
  recibe uno la primera vez que el backend lee la hoja (`leerAlumnos()` →
  `asignarIdsFaltantes()`, solo escribe la columna `id`). Una fila sin
  nombre se ignora. Motivo: antes esas filas quedaban invisibles para la
  app y para toda vinculación (incidente de la auditoría, 2026-09-24).
  Las vistas previas (importar, migrar) ponen el id solo en memoria.
- **`curso` y `colegio` guardan el nombre COMPLETO** del catálogo; la app
  muestra el código corto ("Agustín Aliendre — 4to SA"). Al guardar se
  acepta cualquiera de los dos ("SA" o "Unidad Educativa San Agustín", sin
  importar tildes ni mayúsculas) y se guarda el completo.
- **`forma_calculo`** es siempre `hora` (cómo se calcula lo que se debe).
  **`forma_pago`** es `hora` o `mensual` (cuándo se cobra). Son cosas
  distintas: un alumno puede calcularse por hora y pagar por mes.
- **La tarifa es por alumno, nunca por grupo:** si dos hermanas comparten
  una clase, el bloque tiene los dos ids y cada una suma su propia tarifa.
- **Duplicados:** no puede haber dos alumnos con el mismo nombre y
  apellido (sin tildes/mayúsculas). **Archivar, nunca borrar.**

### Hoja `Pagos` (Checkpoint 8)

`id` (`p` + 8 hexadecimales), `alumno_id` (uno solo), `desde`, `hasta`
(el periodo que se cobra), `monto`, `fecha_pago`, `estado` (`pendiente` |
`pagado`), `notas`, `creado`, `archivado`. Todo en texto.

- **El monto se guarda fijo.** La app lo propone (horas dictadas del
  periodo × tarifa del alumno) y se puede corregir antes de guardar; si
  después cambia la tarifa, un pago ya registrado no cambia.
- Marcar `pagado` sin fecha de pago pone la de hoy.
- Archivar, nunca borrar (un pago archivado deja de contar).

### Hoja `Plantillas` (Checkpoint 9)

`id` (`t` + 8 hexadecimales), `nombre`, `area`, `tipo`, `titulo`,
`alumno_id`, `duracion` (minutos, 5–720), `lugar`, `etiqueta`, `creado`,
`archivado`. Lo que se repite de un bloque, **nunca la fecha ni la hora**.
Fuera de Academia Fractal no guarda alumnos. Vive en el Sheet (no solo en
el celular) para no perderla al cambiar de dispositivo; en el dispositivo
queda una copia de lectura (`kodama.cache.plantillas`). Archivar, nunca
borrar.

`Cursos` y `Colegios`: columnas `nombre`, `corto`. Se crean con valores
iniciales (secundaria 1ro–6to y universidad 1er–5to año; San Agustín = SA,
Colegio Poveda = Poveda, UCB) y se editan desde la pantalla de Alumnos. Si
cambia el nombre completo, `guardarCatalogo` lo cambia también en todos
los alumnos que lo tenían.
