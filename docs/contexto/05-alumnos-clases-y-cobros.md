## Alumnos en la app (Checkpoint 7)

- **Pantalla `alumnos.html`** (`js/alumnos-pagina.js`): lista con
  buscador, "Mostrar archivados", crear/editar/archivar, y los catálogos
  de cursos y colegios.
- **`js/alumnos.js` (`KodamaAlumnos`)**: el directorio (alumnos +
  catálogos, una sola llamada `listarAlumnos`, guardado en el dispositivo
  y refrescado por detrás), el buscador y `tituloDeBloque()`: con alumnos,
  el nombre que se ve es "Agustín Aliendre — 4to SA" (uno) o "Camila
  Aliendre, Lucía Aliendre" (varios), más " · tema" si hay título. La
  grilla y la ficha usan ese nombre (`tituloMostrado`, armado en copias
  por `app.js`, nunca guardado).
- **Buscador:** cada palabra escrita tiene que aparecer en nombre,
  apellido o colegio (nombre completo o código), sin tildes ni
  mayúsculas; primero los que tienen una palabra que *empieza* con lo
  escrito ("ag" → Agustín), después los que solo la contienen. Los
  archivados no se sugieren.
- **Campo de alumnos** (`js/ui/selector-alumnos.js`), en el formulario de
  bloques y en el de reglas, solo cuando el área es Academia Fractal (el
  título pasa a "Tema (opcional)"): sugerencias mientras se escribe
  (flechas/Enter/Escape o tocando), varios alumnos por clase, y "+ Crear
  alumno" abre un mini formulario **dentro del mismo diálogo**. Si el
  área cambia a otra, la clase se guarda sin alumnos.
- **Importador** (Configuración, `js/importar.js` + `Importar.gs`): se
  pegan filas separadas por tabulación (copiadas de una tabla o un Sheet),
  modo Alumnos o Reglas del horario. Si la primera fila tiene nombres de
  columna conocidos, se usan (cualquier orden); si no, orden por defecto.
  Siempre **vista previa** (crear / actualizar / sin cambios / error, cada
  una con su motivo) y después "Importar N filas". Una fila mala no frena
  al resto. Duplicados por nombre+apellido: actualiza solo los campos que
  vienen con algo, nunca duplica; repetidos dentro de lo pegado se marcan.
  Un curso o colegio desconocido se propone para el catálogo (código corto
  = el mismo texto, editable). En reglas, los alumnos van por nombre y
  tienen que existir; fechas `dd/mm/aaaa` y horas `9:00` se aceptan. Los
  datos van solo al Sheet, nunca al repo.
- **Migración de lo existente** (Configuración → "Vincular alumnos en
  clases de Fractal", acción `migrarAlumnosFractal`): busca bloques y
  reglas de Fractal sin `alumno_id` con el nombre en el título, saca los
  nombres (`extraerNombresDeTitulo`: quita "Clase con/de…", separa por
  coma/"y"/"/", "Camila y Lucía Aliendre" comparten apellido, lo que va
  después de " - " queda como tema), reusa alumnos existentes, crea los
  que falten una sola vez, y vincula. Vista previa con casillas: solo se
  aplica a las filas marcadas. Lo único que se descarta del título es el
  prefijo ("Clase con").
- **Lugar** (cierre del Checkpoint 7): campo "Lugar" en el formulario de
  bloques y en el de reglas, y "Lugar habitual" en el de alumnos (y en el
  alta rápida desde el selector). En un bloque o regla **nuevos**, al
  elegir alumnos el lugar se completa con el lugar habitual del primero
  que tenga uno (`KodamaAlumnos.lugarDeAlumnos`), mientras no lo hayas
  escrito vos: si lo tocás, manda lo tuyo. Al **editar** nunca se completa
  solo. En la grilla (día y semana de escritorio) va junto al horario,
  "06:45–08:15 · Aula E511"; sin lugar no se muestra nada (ni un
  separador). En la semana compacta del celular no se ve (tampoco la
  hora). En la ficha, fila "Lugar" (oculta si está vacío) y las notas
  completas.
- **Migración y nombres ambiguos:** si el título trae solo un nombre que
  tienen varios alumnos ("Santiago" con Santiago Aliendre y Santiago
  Méndez), la migración de Configuración ya no crea un alumno nuevo: la
  fila queda "sin resolver", con el motivo a la vista y sin casilla.

## Estado de clases, cobros y estadísticas (Checkpoint 8)

- **Materias de la universidad ≠ clases de Fractal** (Checkpoint 12): un
  bloque de Universidad que sale de una regla (`KodamaClases.esMateria`:
  id `hxxxxxxxx-AAAA-MM-DD`) tiene **otra ficha**: "materia ·
  Universidad", horario y **Aula**; un solo botón **"No hubo clase"**
  (estado `cancelada`, un toque, sin motivo) o **"Sí hubo clase"** para
  deshacerlo, y el enlace "Cambiar la materia en Horario"
  (`horario.html#materias`). Sin editar, mover, duplicar, plantilla ni
  archivar: la materia se cambia entera en Horario. Un bloque suelto de la
  U (un examen creado con el +) sigue con la ficha general.
- **Ficha** (`js/ui/ficha.js`): muestra el estado ("✓ Dictada", "✕
  Cancelada · feriado", "↷ Movida"; "Marcar dictada" solo en Academia
  Fractal, "Cancelar clase" en todas las áreas) y, si se movió, "Movida del jue 24 al
  sáb 26" (o "Movida de 15:00 a 17:00 (jue 24)" si solo cambió la hora;
  `KodamaClases.textoMovida`). **"Marcar dictada" es un solo toque**: guarda
  y cierra la ficha. "Cancelar clase" abre un campo de motivo opcional y
  "Confirmar cancelación". Una dictada o cancelada muestra un solo botón
  para deshacerlo ("Desmarcar dictada" / "Reactivar clase").
- **Grilla**: una dictada lleva "✓" antes del título; una cancelada se ve
  tenue y tachada. Programada y movida se ven igual que siempre.
- **Cálculo** (`js/estadisticas.js`, lógica pura con pruebas): solo las
  **dictadas** suman clases, horas y monto. **Monto = horas dictadas ×
  `tarifa_hora` de cada alumno**: una clase compartida es 1 clase en los
  totales pero suma la tarifa de cada alumno. Sin tarifa → suma horas,
  no monto, y se avisa. Movidas = se movieron alguna vez y no se
  cancelaron (una movida que después se dictó cuenta en las dos).
  **Horas por área** cuenta todas las clases no canceladas (el tiempo que
  ocupó cada área), porque Universidad o Startup no se marcan dictadas.
  El monto usa la tarifa **actual** del alumno: para un periodo viejo,
  lo que manda es lo guardado en `Pagos`.
- **Estadísticas** (`estadisticas.html`): desde/hasta libres (por
  defecto, el mes en curso) y área. Totales (clases dictadas, horas,
  monto, movidas, canceladas) contra el **periodo anterior del mismo
  largo, justo antes** (1–30 sep → 2–31 ago); tabla por alumno; dos
  gráficas de barras en SVG propio (`js/ui/graficas.js`): horas dictadas
  por alumno y horas por área. Una sola llamada (`listarBloquesRango` del
  periodo anterior al actual); cambiar el área no pide nada. Nada de
  indicadores que Gerardo no pidió.
- **Gráficas**: barras finas que crecen desde una línea base, valor en la
  punta, nombre escrito al lado (el color nunca es lo único que dice qué
  es), nombre completo y valor al tocar (`<title>`). Colores de área de
  la paleta; los alumnos, todos del color de Fractal.
- **Cobros** (`cobros.html`, `js/cobros.js`): elegir el mes; "Pago
  mensual" lista a los alumnos con `forma_pago` mensual con lo acumulado
  en el mes y su situación (pagado / pendiente / sin registrar, según los
  pagos no archivados cuyo periodo se cruza con el mes). "Registrar pago"
  abre el formulario con el mes y el monto calculado; "Calcular"
  recalcula para cualquier periodo. "Pagos del mes" lista todos los pagos
  del mes (de cualquier alumno) para editar o archivar.
- **Importar histórico** (Configuración → importador, modo "Clases
  pasadas ya dictadas", `importarHistorico` en Importar.gs): columnas
  alumno (varios con coma), fecha, inicio, fin y opcionales tema, lugar,
  notas. Crea bloques de Fractal con estado `dictada` (id `b…`, el
  generador nunca los toca). Un alumno que no existe se crea (nombre =
  primera palabra, apellido = el resto) una sola vez; un nombre sin
  apellido que tienen varios alumnos es un error de la fila, nunca un
  alumno nuevo. Solo fechas de hoy o anteriores. La misma clase (mismos
  alumnos, fecha e inicio) no se duplica.
