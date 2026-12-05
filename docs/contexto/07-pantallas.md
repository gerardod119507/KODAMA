## Escritura desde la app (Checkpoint 5)

Desde el Checkpoint 5 **no hace falta abrir el Sheet para nada de uso
diario**. La hoja sigue siendo la base de datos, pero se escribe por la API.

- **Un solo botón `+`**, siempre visible, para crear cualquier bloque; el
  tipo (fijo, variable, reunión) se elige adentro. Hasta el Checkpoint 6.5
  había además un botón "Reunión" con un formulario reducido; se quitó por
  redundante. Tocar un bloque abre su **ficha** (ver abajo).
  `js/ui/formulario.js` es un solo diálogo con dos modos: completo (crear,
  editar, duplicar) y mover (oculta `.oculto-al-mover`: quedan solo fecha y
  hora). El modo oculta campos por CSS en vez de duplicar el formulario.
- **Ficha de bloque** (`js/ui/ficha.js`, Checkpoint 6.5): solo lectura —
  tipo y área (con el ícono), título, fecha y horario, etiqueta y notas
  (las vacías no se muestran) — con **Editar** (formulario completo),
  **Mover** (solo fecha y hora), **Duplicar** (desde el Checkpoint 9 solo
  pide la fecha nueva; el duplicado es un bloque suelto con id `b…`, así
  que el generador nunca lo toca aunque venga de una clase fija),
  **Guardar como plantilla** y **Archivar**.
  Tocar fuera de la ficha la cierra.
- **La app nunca cambia de página sola.** Antes, sin URL/token guardados,
  `index.html` y `horario.html` saltaban a `config.html`; ahora muestran
  "Falta configurar la conexión" con un enlace. Motivo: Gerardo reportó que
  tocar un bloque lo mandaba a Configuración. No se pudo reproducir en
  Chromium (se tocaron todos los bloques, día y semana, sin ningún salto);
  la única navegación automática del código era esa redirección al cargar,
  así que se eliminó.
- **Horario** (`horario.html` + `js/horario.js` + `js/horario-secciones.js`,
  Checkpoint 12): las reglas en **tres secciones** (botones arriba; la
  elegida queda en la dirección, `#materias`/`#fijos`/`#otros`), cada una
  con sus palabras y su formulario (el mismo diálogo en modo
  `modo-materia`/`modo-fijo`/`modo-otro`):
  - **Materias** (Universidad): materia, días y horario, inicio y fin del
    semestre, aula, notas (docente, paralelo). Sin área, alumnos ni
    etiqueta. Se **archivan**, no se borran.
  - **Alumnos fijos** (Academia Fractal), **por mes** (selector de mes):
    los que tienen clases ese mes, aunque crucen de mes. Nuevo = alumnos,
    días, horario, del 1 al último del mes (editable), lugar. Se **borran**
    de verdad (`borrarRegla`). Debajo, **clases sueltas marcadas como
    fijo** (`listarFijosSueltos`): "Pasar a variable" (una o todas) o
    "Borrar" (`borrarBloque`).
  - **Otros** (Startup y Personal): como antes, con área y etiqueta.
  - Guardar, archivar o borrar **regenera en la misma petición**
    (`regenerar: true`): no hace falta tocar "Regenerar". Ese botón queda
    abajo ("Regenerar todo el horario") para cuando se edita la hoja a
    mano en el Drive.
- **Valores por defecto**: fecha = el día que se está viendo; inicio = la
  próxima media hora en `America/La_Paz`; área = la capa activa, o
  Universidad si la capa es General; tipo y fin según el área (ver
  "Formularios prácticos").
- **Celular primero**: `type="date"` y `type="time"` para que salga el
  selector nativo, `type="text"` y `<textarea>` en título y notas para que
  funcione el dictado por voz del teclado, y `font-size: max(1rem, 16px)` en
  los campos del diálogo porque iOS hace zoom automático con menos de 16px.
- **Escribir requiere conexión** (igual que dice "Caché local"): si el POST
  falla, **el diálogo queda abierto con todo lo escrito** y muestra el error
  del backend. Nunca se cierra ni se limpia un formulario que no se guardó.

## Vista de semana (Checkpoint 6) y de día

**La vista de día usa la misma grilla horaria que la semana**, con una sola
columna (`KodamaDia.render` → `KodamaSemana.render` con `unDia: true`):
cada bloque en su hora y con alto proporcional a su duración, las mismas
casillas "ocupado", el mismo colapso de huecos en el celular y el mismo
borde de superposición. Diferencias: no tiene encabezado de día (la fecha
ya está arriba), usa la escala normal también en el celular (una columna
ancha tiene lugar para el texto) y cada bloque muestra horario · área ·
etiqueta. Si el día no tiene ningún bloque, se ve el estado vacío con la
mascota. Antes (hasta el Checkpoint 6.5) el día era una lista de tarjetas
apiladas, sin eje de horas.

`index.html` tiene dos modos, **Día** y **Semana** (`js/vista.js`), que se
eligen en la navegación (ver "Navegación"). La elección se guarda en `localStorage` (`kodama.vista`); si nunca se eligió,
una pantalla de 900px o más arranca en semana y el celular en día.

- **Navegación:** `‹` / `›` mueven 1 día en modo día y 7 días en modo
  semana; "Hoy" vuelve a la fecha actual. La semana va de lunes a domingo.
- **Rango de días elegible** (selector "Días del … al …", solo en modo
  semana): por defecto lunes a domingo; se puede elegir, por ejemplo, solo
  jueves a sábado y la grilla muestra esas columnas (`--dias` en CSS). Es
  un rango de días **de la semana** (índices 0–6 en `KodamaVista`), así
  que `‹`/`›` siguen moviendo de a 7 días y muestran jueves a sábado de la
  otra semana. "Hoy" vuelve a lunes–domingo. No se guarda en el
  dispositivo: al abrir la app siempre es la semana completa. Elegir días
  no pide nada al Web App (la semana entera ya está en memoria).
  Las fechas se calculan en UTC puro (`KodamaFecha.sumarDias`,
  `diasDeSemana`) por el mismo motivo que el generador: una fecha es un día
  de calendario, no un instante.
- **Grilla** (`js/ui/semana.js`): días en columnas, horas en filas. Cada
  bloque se posiciona con variables CSS (`--min-inicio`, `--min-duracion`)
  multiplicadas por el token `--escala-semana` — la escala vive en CSS, no
  en el JS. Franja base **06:30–21:00** (el horario real va de 6:45 a
  21:00); si un bloque cae afuera, la franja se estira sola a la media hora.
- **Lado a lado, sin avisos:** los bloques que se pisan (misma regla de
  cadena que la vista de día) se reparten el ancho; cada uno toma la
  primera columna libre, así en A–B–C, C reusa el lugar de A si A ya
  terminó.
- **Celular en modo semana — semana compacta** (Checkpoint 6.5, `@media
  (max-width: 699px)`): los 7 días entran en el ancho de la pantalla, sin
  desplazamiento lateral. Horas más bajas (`--escala-semana` menor), columna
  de horas angosta (solo "07", sin ":00"), encabezados "lun / 22" en dos
  líneas, bloques con fondo del color del área (tenue, con `color-mix`),
  borde e ícono de tipo, y el título sin el horario. El título completo
  está en la ficha. En pantallas de 700px o más la semana queda igual que
  en el Checkpoint 6.
- **Texto que no entra (celular, día y semana):** se recorta en una línea
  con puntos suspensivos (`text-overflow: ellipsis`), nunca se parte letra
  por letra. (Se probó cortar en sílabas con `hyphens`, pero depende del
  diccionario del navegador y en columnas angostas igual partía letras.)
- **Huecos colapsados (solo celular, `max-width: 699px`, en día y en
  semana):** si una franja está vacía en **todos** los días visibles y dura **más de 2 horas**, se
  colapsa en una línea fina ("3 h libres · 12:00–15:00") que se toca para
  expandirla. Se colapsa el hueco menos 30 min a cada lado, para que un
  bloque corto pegado al hueco nunca quede tapado. La posición vertical la
  calcula `crearEscala()` en JS: fuera de los huecos cada minuto mide lo
  mismo (una clase de 1 h mide la mitad que una de 2 h) y cada hueco
  colapsado mide un alto fijo. Por eso las líneas de hora son elementos y
  no un fondo repetido. Un hueco expandido sigue expandido mientras la app
  esté abierta. En escritorio no se colapsa nada.
- Tocar un bloque abre su ficha (ver "Escritura desde la app"). Un bloque
  nuevo desde la semana toma hoy si hoy está entre los días visibles; si
  no, el primero visible.

## Capas (vista de día y de semana)

Selector en la vista de día y de semana (`js/capas.js`): **General**, Universidad,
Academia Fractal, Startup, Personal. Filtra client-side sobre los bloques
que ya trajo `listarBloquesDia` o `listarBloquesRango` — no pega otra vez al Web App, así que
cambiar de capa es instantáneo. `General` muestra todo, sin filtrar. La
capa elegida se guarda en `localStorage` (dispositivo), no en el Sheet.

**Bloques de otras áreas → "ocupado"**: en una capa filtrada, cada bloque
de otra área se dibuja como una casilla **en la misma posición y del mismo
tamaño** que el bloque real (el reparto lado a lado se calcula con todos los
bloques del día, igual que en General), que dice "ocupado" y su horario:
se ve **cuándo** está ocupado, nunca **qué** es (sin título, área ni
etiqueta), y no se puede tocar. Se ve con rayado
diagonal tenue (`--ocupado-raya`) y una barra vertical saturada
(`--ocupado-barra`, gris azulado para no confundirse con ningún color de
área) en claro y en oscuro. En `General` no hay casillas "ocupado". La
franja horaria de la semana se calcula con todos los bloques, así la
grilla no salta al cambiar de capa.

**Superposición: sin avisos, solo un borde.** Si dos bloques de la capa que
se está viendo (en General, cualquiera) se pisan de verdad —uno empieza
antes de que el otro termine; tocarse no cuenta—, los dos llevan un borde
con el color de reunión (`--tipo-reunion`, `#9D3D2E`) arriba, a la derecha
y abajo; a la izquierda sigue la barra del área. `KodamaDia.idsSolapados()`
decide cuáles, en día y en semana. No hay texto, ícono ni alerta. Los
bloques que se pisan se siguen dibujando lado a lado (`distribuir()` en
`js/ui/semana.js`, igual en día y en semana).

## Navegación

Arriba (`<header class="cabecera">`, igual en las 6 páginas) queda **solo
el logo, la fecha y el botón de tema**. En la principal la fecha es el
día o la semana que se ve (con "actualizando"); en las demás, la de hoy
(`data-fecha-hoy`). Cada pantalla que no es la principal lleva su título
(`h1.titulo-pagina`) al comienzo de `<main>`.

`js/ui/navegacion.js` (`KodamaNavegacion`) se carga **justo después del
encabezado** (sin esperar al resto de la página, para que no haya salto)
y arma la navegación con una sola lista de destinos:

- **Celular (menos de 700px):** barra fija abajo con **Día, Semana,
  Alumnos y Más**. "Más" abre una **hoja que sube desde abajo** con
  Horario, Cobros, Estadísticas y Configuración; se cierra tocando
  afuera, con ✕, con Escape o deslizándola hacia abajo (un toque de
  menos de 8px sigue siendo un toque). El botón `+` queda arriba de la
  barra.
- **Pantallas anchas (700px o más):** la misma lista arriba, en dos grupos
  (Día, Semana, Alumnos | Horario, Cobros, Estadísticas, Configuración);
  entre 700 y 1099px va en su propia fila, debajo del logo.
- **Activo:** `aria-current="page"` y, a la vista, píldora rellena (abajo)
  o subrayado grueso (arriba) + letra gruesa; nunca solo el color. En las
  pantallas de "Más", "Más" queda encendido.
- **Día y Semana:** en la principal cambian el modo sin recargar
  (`app.js` registra `alElegirModo`); desde otra pantalla van a
  `index.html#dia` / `#semana` (`KodamaVista.desdeHash`), que se guarda y
  se limpia de la dirección. Por eso ya no hay botones Día/Semana en la
  barra de la vista.
- **Área segura:** `viewport-fit=cover` en todas las páginas y
  `env(safe-area-inset-*)` en el encabezado (arriba), la barra y la hoja
  (abajo), el `+` y los costados (celular acostado).
- Íconos en SVG propio, trazos simples con el color del texto.
