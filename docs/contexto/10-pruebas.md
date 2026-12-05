## Pruebas automáticas

`tests/` + `.github/workflows/tests.yml`. Corren con `npm test` (que es
`node --test tests/*.test.js`) en cada push y cada PR. **Cero dependencias:**
usan el runner de pruebas que ya trae Node, no se instala nada.

**Backend nuevo (Checkpoint 13):**

- `tests/fake-supabase.js` — base de datos falsa en memoria con el mismo
  "transporte" que `js/db.js` usa contra la API REST (mismos filtros).
  Imita **a propósito** lo que la base real rechaza: clave repetida,
  columna obligatoria vacía, valor fuera de lo permitido, fecha imposible,
  área/curso/colegio/alumno inexistente, columna que no existe o que
  calcula la base (`serie_id`), y que todas las filas de un envío traigan
  las mismas columnas. También hace lo que la base hace sola: `serie_id`,
  `orden`, `actualizado`, valores por defecto y el cambio en cascada al
  renombrar un curso o colegio. Cada envío es todo o nada.
- `tests/entorno-backend.js` — carga `js/db.js` y `js/backend/` en un
  sandbox con esa base, un reloj fijo (en hora de La Paz) e ids previsibles
  (`b00000001`, …). `env.post({ action, … })` es lo que pide la app;
  `env.tabla('bloques')` muestra lo guardado como lo ve la app;
  `env.peticiones()` cuenta los viajes a la base.
- `tests/backend-*.test.js` — las pruebas que tenía el Apps Script,
  pasadas al backend nuevo: `escritura` (bloques y reglas, lectura por día
  y semana, ids, viajes a la base), `horario` (generador y series),
  `estados`, `fijos`, `alumnos` (y catálogos), `importar` (alumnos, reglas
  e histórico), `pagos` (y plantillas) y `lugar`.
- `tests/backend-recordatorio.test.js` — el recordatorio de un bloque:
  crear, cambiar, quitar, valores inválidos, y que regenerar no lo pise.
- `tests/notificaciones.test.js` — cuándo suena, que cargar la semana
  no llame al sistema de más, mover/quitar/cancelar, la PWA sin relojes
  repetidos y la subida única de lo que vivía en el dispositivo.
- `tests/backend-supabase.test.js` — la conexión, con un `fetch` falso que
  contesta como Supabase: inicio de sesión (y que la contraseña no se
  guarde), renovación del token (una sola vez con varias peticiones),
  reintento ante 401, sesión vencida, sin red, errores de la base con su
  prefijo, cómo se arman las consultas, páginas de 1000 filas, envíos en
  lotes, la traducción app ↔ base, y que cada pantalla cargue los scripts
  en orden.

**Probado además contra Postgres de verdad** (no queda en el repo: corre
en una máquina con Postgres): las mismas `backend-*.test.js` contra un
Postgres local con las migraciones de `supabase/migraciones/` y RLS, más
un recorrido de la app en Chromium (iniciar sesión, ver el día, crear,
marcar dictada, mover, día vacío, crear una materia, crear un alumno,
cobros, estadísticas, token vencido, cerrar sesión). Si se vuelve a hacer,
el esquema de la carpeta de migraciones es la fuente de verdad.

**Navegador y lógica pura:**

- `tests/frontend.test.js` — lógica pura del navegador: filtro de capas
  (qué se muestra completo y qué como "ocupado"). El reparto lado a lado y
  los huecos están en `semana.test.js`/`huecos.test.js`: la vista de día
  usa la misma grilla que la semana.

- `tests/velocidad.test.js` — Checkpoint 6.5: que una semana lea una
  fracción de la hoja (no la hoja entera), que `Bloques` quede ordenada
  tras generar/crear/mover, que una hoja desordenada a mano igual dé
  resultados correctos, que la estructura se verifique una vez (y de nuevo
  tras un error o un cambio de columnas), la caché por semana del
  navegador y "Duplicar".
- `tests/huecos.test.js` — ajustes de la semana: rango de días elegible,
  qué huecos se colapsan (más de 2 h, libres en todos los días visibles),
  que las alturas sigan proporcionales con huecos colapsados, y qué bloques
  llevan el borde de superposición.

- `tests/buscador.test.js` — el buscador del autocompletado (sin tildes
  ni mayúsculas, por nombre/apellido/colegio, "ag" → Agustín primero) y el
  nombre que se ve de un bloque armado desde sus alumnos.

- `tests/estadisticas.test.js` — **cálculo de montos** (tarifa por
  alumno, clase compartida, solo dictadas, sin tarifa, centavos; una
  "dictada" de otra área no suma, pero sí en horas por área),
  **estados** (qué suma y qué no, movida+dictada, textos de la ficha,
  "movida del jue 24 al sáb 26") y **rango de fechas** (extremos, área,
  periodo anterior cruzando mes/año, bisiesto), más el resumen mensual de
  Cobros.
- `tests/formas.test.js` — Checkpoint 9: duración por área, fin que se
  corrige solo, días de texto a botones y de vuelta, plantillas (qué se
  guarda de un bloque y cómo se arma uno nuevo desde una) y la hoja
  `Plantillas` (crear, listar, archivar, validaciones, token).
- `tests/pwa.test.js` — que el service worker guarde **cada** script,
  estilo e ícono que usan las páginas (si falta uno, esa pantalla no abre
  sin conexión), que todo lo listado exista, el manifest, y que cada
  página cargue el tema en el `<head>` y registre el service worker.
- `tests/contraste.test.js` — contraste WCAG AA de la paleta leída de
  `css/styles.css`, en claro y en oscuro: texto 4,5:1 (también sobre los
  diálogos y el botón principal), áreas y "ocupado" 3:1, y ninguna
  opacidad de texto por debajo de 0,75.
- `tests/lorenz.test.js` — Checkpoint 10: las ecuaciones de Lorenz,
  Runge-Kutta (paso grueso = pasos finos), que la trayectoria se quede en
  el atractor y recorra las dos alas, que cada carga arranque de un punto
  distinto y que la figura entre en pantalla. `tests/contraste.test.js`
  suma el sello de agua (el texto encima sigue en 4,5:1) y
  `tests/pwa.test.js` los archivos que usa el CSS (el símbolo).
- `tests/arranque.test.js` — pantalla de arranque: solo la primera
  pantalla de la sesión (y sin `sessionStorage` igual), barra del sistema
  en marino, fases y su duración, `suavizar`, `ajuste` (el trazo centrado
  y entero sobre el atractor del logo), el marino igual al del manifest,
  las partes marcadas del símbolo (3 puntos = 3 esferas) y que todas las
  pantallas la tengan antes del encabezado.

- `tests/materias.test.js` — Checkpoint 12, navegador: qué es una materia,
  "No hubo clase", el reparto en Materias / Alumnos fijos / Otros, los
  fijos de un mes (también los que cruzan de mes), límites del mes
  (bisiesto) y que las páginas tengan las secciones y la ficha nueva.
- `tests/navegacion.test.js` — navegación: destinos de abajo y de
  "Más" (con ícono y página existente), qué queda activo en cada pantalla,
  `#dia`/`#semana`, que cada página tenga arriba solo logo, fecha y tema
  y cargue la navegación justo después, título y fecha de hoy en las
  demás, y el área segura.
- `tests/medicion.test.js` — medición de rendimiento con reloj falso:
  red y servidor de una llamada, red/render/total/resto de una operación,
  dos llamadas en paralelo cuentan una vez, `cerrarRed`, "vista" de la
  apertura, resumen (promedio, peor, sin las fallidas), tope de 300,
  últimas 20, textos, sin almacenamiento, llamadas cortadas al irse,
  `KodamaApi.llamar`, el `ms` del backend y el resumen para copiar.
- `tests/semana.test.js` — Checkpoint 6: `listarBloquesRango` (extremos
  incluidos, orden, archivados, token), semana lunes–domingo cruzando mes y
  año, franja horaria, reparto lado a lado y recordar día/semana.

**Qué NO cubren:** nada que necesite un navegador o la base real (render
del DOM, CSS, la sesión y las reglas reales de Supabase, que el despliegue sirva la
versión nueva). Eso se verifica a mano, y si no se verificó hay que decirlo
como riesgo, no darlo por bueno.

**Al agregar comportamiento nuevo al backend o a la lógica del frontend, se
agrega su prueba en el mismo PR.**
