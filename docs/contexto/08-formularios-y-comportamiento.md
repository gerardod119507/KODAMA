## Formularios prácticos, tema y PWA (Checkpoint 9)

- **Duración y fin** (`js/formas.js`, lógica pura; `js/ui/horas.js` la
  conecta a los campos, en bloques y en reglas): al elegir el inicio, el
  fin se completa con la duración — 90 min en **clases** (Universidad y
  Academia Fractal), 60 en el resto. Si cambiaste el fin a mano (o al
  editar un bloque), se conserva **tu** duración. Un fin antes o igual al
  inicio se corrige solo y lo avisa ("lo cambié a 16:30"); guardar nunca
  manda un horario invertido. Nada cruza la medianoche (tope 23:59).
- **Valores por área** (en un bloque o regla nuevos, mientras no los
  toques): Universidad → tipo `fijo`, 90 min; Fractal → `variable`, 90 min
  (desde el Checkpoint 12: con el + se agenda una clase suelta; los fijos
  van en Horario → Alumnos fijos); Startup y Personal → `variable`, 60 min.
- **Días de la semana** en las reglas: 7 botones Lun–Dom
  (`js/ui/dias.js`); marcado = relleno + línea gruesa abajo (no solo
  color). En la hoja sigue siendo el texto "Lun, Mié".
- **Fecha**: botones "Hoy" y "Mañana" junto al selector (también al mover
  y al duplicar).
- **Duplicar** (ficha): solo pide la fecha nueva (vacía a propósito, para
  no duplicar sin querer el mismo día); todo lo demás, hora incluida, se
  copia. Modo `duplicar` del formulario: oculta `.oculto-al-mover` y
  `.oculto-al-duplicar`.
- **Plantillas** (`js/plantillas.js`): "Guardar como plantilla" en la
  ficha (pide solo el nombre). Al tocar "+", arriba del formulario
  aparecen las plantillas; un toque llena área, tipo, tema, alumnos,
  lugar, etiqueta y el fin según su duración, con la fecha y el inicio
  que ya estaban. ✕ al lado la archiva (con confirmación).
- **Tema** (`js/tema.js`, en el `<head>` de cada página para que no haya
  destello): botón "☾ Oscuro / ☀ Claro" en el encabezado de todas las
  pantallas. Sin elegir, sigue al sistema; lo elegido se recuerda en el
  dispositivo (`kodama.tema`). Tokens `--acento-fondo/--acento-texto`
  (botón principal: marino en claro, **hueso en oscuro**, porque un botón
  marino casi no se ve sobre el fondo marino oscuro), `--fondo-dialogo` y `color-scheme` para que los
  controles nativos (fecha, hora, listas) también se vean oscuros. La
  mascota usa `--fg`/`--bg`, así se invierte con el tema.
- **Contraste**: verificado de dos formas. `tests/contraste.test.js` sobre
  los tokens, y una auditoría en Chromium que mide el contraste real de
  cada texto visible (con sus opacidades y fondos) en las 6 pantallas, la
  ficha y el formulario, en claro y en oscuro: todo ≥ 4,5:1. Para
  lograrlo: ninguna opacidad de texto < 0,75 (con 0,7 no llega en claro)
  y el rojo de reunión en oscuro pasó de `#CB5E4D` a `#D86C5A` (sobre los
  diálogos daba 4,1:1).
- **PWA**: `manifest.webmanifest` (standalone, colores de la paleta,
  íconos 192/512/maskable en `icons/`, dibujados en SVG propio —
  `icons/icono.svg`— y pasados a PNG una vez con el Chromium de las
  pruebas; no es una dependencia de la app). `sw.js` guarda todos los
  archivos de la app y responde **primero con lo guardado y actualiza por
  detrás**: abre al instante y sin conexión; una versión nueva se ve al
  abrir la app por segunda vez después del despliegue. Los datos no pasan
  por el service worker (van a otro dominio, Supabase): offline se ve lo último
  cargado (caché por semana, alumnos, plantillas) con "Sin conexión".
  `VERSION` en `sw.js` solo cambia si cambia la lista de archivos;
  `tests/pwa.test.js` avisa si una página usa un archivo que no está.

## Caché local

Solo para **lectura**: lo último guardado se muestra **al instante** al
abrir la app o cambiar de semana, y se actualiza por detrás (indicador
discreto "actualizando" junto a la fecha). Si la actualización falla, queda
lo guardado con el aviso "Sin conexión".

- Se guarda **por semana** (`kodama.cache.semana.<lunes>`), siempre la
  semana completa: tanto la vista de día como la de semana piden la semana
  entera en una sola llamada (`listarBloquesRango`), así cambiar de día
  dentro de la semana o pasar de Día a Semana no pide nada.
- Como mucho 12 semanas guardadas; las más viejas se borran. Las cachés de
  versiones anteriores (`kodama.cache.bloques.*`, `kodama.cache.rango.*`) se
  borran al abrir la app.
- **Precarga** (noviembre 2026): después de mostrar una semana,
  `KodamaState.precargar` pide por detrás la anterior y la siguiente (una
  después de otra), salvo las guardadas hace menos de 10 min: ‹ y › se ven
  al instante. Cada página además abre la conexión con Supabase
  (`<link rel="preconnect">`) mientras cargan los scripts.
- Al guardar, mover, duplicar o archivar, el cambio se aplica **en la
  lista local primero** (se ve al instante) y después se vuelve a pedir la
  semana para confirmar. Cada carga lleva un número; una respuesta vieja
  que llega tarde se descarta.

Crear o editar un bloque **requiere conexión** — si falla el
POST, se muestra error y no se guarda nada localmente. No hay cola offline
ni sincronización diferida en el MVP: se agrega complejidad (conflictos,
reintentos) que no se justifica para un uso personal.

## Esperas visibles (noviembre 2026)

Ninguna acción que escribe deja la pantalla "congelada". `js/ui/espera.js`
(`KodamaEspera`), cargado justo antes de `js/api.js` en cada página:

- **Cargador:** el símbolo en chico (trazos de `icons/simbolo-chico.svg`),
  tenue, y un punto que recorre la mariposa de Lorenz, un ala y después la
  otra (`<animateMotion>`, sin JS por cuadro). Toma el color del texto. Con
  "reducir movimiento", el punto queda quieto en el centro.
- **Automático desde `KodamaApi.llamar`:** cada acción que escribe (crear,
  actualizar, guardar, cambiar, mover, archivar, borrar, generar,
  importar) pone el cargador en el **último botón tocado** (lo desactiva y
  después lo deja como estaba) y muestra un aviso abajo: "Guardando…" →
  "Guardado ✓", o "No se pudo" / "Sin conexión: no se guardó". Las
  lecturas (`listar…`, `ping`) no avisan. Por eso una pantalla nueva no
  tiene que hacer nada para tenerlo.
- `tests/espera.test.js`: palabras por acción, que toda acción de
  `acciones.js` sea o lectura o escritura con aviso, el enganche en
  `KodamaApi.llamar` y el orden de los scripts.

- **Deshacer:** archivar un bloque deja el aviso "Archivado · Deshacer"
  5 s (acción `desarchivarBloque`). Un toque corto de vibración al
  terminar bien cada acción (si el celular lo permite).
- **Carga de pantalla** (noviembre 2026): una pantalla que espera datos y
  no tiene nada guardado muestra el cargador grande al centro (la mariposa
  con su punto) y "Cargando" debajo (`KodamaEspera.cargando`,
  `.carga-centro`), en Día/Semana, Alumnos, Horario, Cobros y
  Estadísticas. Con algo guardado se ve eso. (Los bloques grises
  `.esqueleto` se quitaron.) Al llegar, los bloques entran con un fundido
  corto (`.vista--entrando`).

## Resumen del día (noviembre 2026)

Ícono junto al botón de tema, solo en la vista principal
(`js/ui/resumen.js`, `KodamaResumenUI`): el símbolo en chico con el punto
quieto; mientras habla, el punto recorre la mariposa. **Sin texto a la
vista**: la etiqueta "Resumen" aparece tras 5 s con el mouse o el dedo
encima (Gerardo no quiere "Mi día" ni etiquetas fijas).

- **Texto** (`js/resumen.js`, lógica pura con `tests/resumen.test.js`):
  reglas fijas, sin IA de pago — saludo según la hora, lo que queda de
  hoy en orden (con lugar), lo que está en curso, "lo próximo empieza en
  N minutos" si falta menos de 1 h, y el hueco libre más largo (≥ 2 h).
  "Próximos días": una frase por cada uno de los 3 días siguientes. Usa
  lo que ya está en el dispositivo (la semana en pantalla y las guardadas,
  que la precarga mantiene al día); sin datos de un día, lo dice.
- **Escrito para escucharse:** números en palabras ("a la una de la
  tarde", "una sola cosa", "media hora"), nunca cifras (la voz leía "1
  cosa" como "uno cosa"), y en frases ("Empiezas… Después… Y cierras el
  día…"), no en lista. `tests/resumen.test.js` verifica que no haya
  ninguna cifra.
- **Voz:** en la APK, el plugin `@capacitor-community/text-to-speech`
  con `es-US` (la voz de Google que Gerardo instaló y eligió en su
  celular: Ajustes → buscar "Velocidad de voz" → Motor preferido: Google →
  Instalación de archivos de voz → Español (Estados Unidos)); en el
  navegador, `speechSynthesis`, frase por frase, también es-US primero. Sin voz,
  queda el texto. Si algún día suena muy robótica: voces neuronales de
  Google Cloud (piden tarjeta aunque no cobren).

## Medición de rendimiento

Sin mediciones, optimizar es adivinar. `js/medicion.js` (`KodamaMedicion`)
registra tiempos **reales del dispositivo** en `localStorage`
(`kodama.medicion`, como mucho 300; los más viejos se borran) y
Configuración → **Rendimiento** (`js/ui/rendimiento.js`) los muestra: por
operación, promedio, peor caso y en qué se fue el tiempo (la parte más
pesada en negrita), y las últimas 20 mediciones. **"Copiar para enviar"**
(`KodamaMedicion.resumenEnTexto`) copia el resumen en texto (solo tiempos,
acciones y navegador) para pegarlo en el chat: las mediciones viven solo
en el celular y Claude no las ve de otra forma.

- **Cada llamada** la mide `KodamaApi.llamar`: **red** = la acción
  completa, con todas sus consultas a Supabase. Hasta el Checkpoint 12
  había además **servidor** (el `ms` que mandaba el Apps Script); las
  mediciones nuevas no lo traen (`null`), las viejas guardadas en el
  celular lo conservan. Un error de la acción (`ok: false`) igual cuenta
  como viaje completo; "falló" es solo sin red. Una llamada que el navegador corta al
  irse de la página (`pagehide`) no se anota.
- **Operaciones** (`empezar` … `terminar`): `apertura` (index.html, desde
  que el navegador empieza a abrir la página hasta pintar la semana recién
  llegada; además **vista** = cuándo se vio algo, con la semana guardada
  antes de la red), `guardar` (crear/editar/mover, desde "Guardar" hasta
  ver el bloque), `generar` (horario, en Horario y en Configuración) y
  `estadisticas` (abrir la pantalla hasta ver las gráficas). Cada una
  separa **red** (tramo con alguna llamada en curso: dos en paralelo
  cuentan una vez; `cerrarRed()` deja afuera la recarga que sale después
  de guardar), **render** (armar la pantalla + hasta que el navegador la
  pintó: `requestAnimationFrame` + `setTimeout`) y **resto** (cargar la
  página y sus scripts, o esperar).
- Los promedios y el peor caso no cuentan las que fallaron.
