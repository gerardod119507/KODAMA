## Paleta y tema

Desde el Checkpoint 10 **predomina el azul marino del logo de Academia
Fractal** (antes era verde bosque `#16372B`).

| Uso | Claro | Oscuro |
|---|---|---|
| Marino (marca, `--marino`) — texto y acentos en claro | `#071743` | — |
| Hueso (marca, `--bone`) — fondo en claro, texto en oscuro | `#F5F1E8` | `#F5F1E8` |
| Fondo | `#F5F1E8` | `#070F28` (marino muy oscuro) |
| Fondo de diálogos | `#F5F1E8` | `#101A3A` |
| Universidad | `#245A8D` | `#5A9BE0` |
| Academia Fractal | `#8A5A00` | `#C98A1E` |
| Startup | `#6650A4` | `#9A88D0` |
| Personal | `#476A54` | `#6FA383` |
| Reunión (tipo, no área) | `#9D3D2E` | `#E07A68` |

El marino `#071743` se **midió** en el núcleo de los trazos del logo (los
bordes de las líneas son más claros por el suavizado). En oscuro, cada área
es el mismo tono más luminoso: todas pasan 5,5:1 sobre el fondo y sobre los
diálogos. Texto marino sobre hueso da 15,4:1; hueso sobre el fondo oscuro,
16,8:1.

Todo color de área/tipo debe combinarse con un **ícono o borde**, nunca ser
el único indicador (accesibilidad para daltonismo). Verificar contraste
texto/fondo con WCAG AA (mínimo 4.5:1 para texto normal) en ambos temas,
claro y oscuro.

## Dirección visual

Se aplica **desde el Checkpoint 3 en adelante** (el esqueleto del
Checkpoint 1 es intencionalmente básico).

- **Identidad (Checkpoint 10):** azul marino y el **atractor de Lorenz**
  del logo de Academia Fractal. Sobria, precisa, con el orden dentro del
  caos como idea. Esquinas redondeadas y tipografía, como estaban. Nada de
  componentes genéricos de "dashboard". (Hasta el Checkpoint 9 era de
  bosque, verde; el espíritu del bosque sigue solo en el estado vacío.)
- **Mascota:** un espíritu del bosque **original** de KODAMA — inspirado en
  el imaginario de espíritus del bosque, pero con diseño propio, sin copiar
  el estilo de Ghibli. Ilustración en **SVG propio** (nunca una imagen
  externa ni una librería de íconos de terceros, por la regla de no sumar
  dependencias sin justificar). 4 estados:
  - **Tranquilo** — estado por defecto, nada pendiente.
  - **Atento** — hay algo pendiente (ej. bloques sin confirmar).
  - **Contento** — feedback tras una acción completada (ej. guardar una
    reunión).
  - **Dormido** — día libre o vista vacía.
  - *Motivo de solo 4 estados:* cubren los momentos reales de la app sin
    convertir la mascota en un sistema de animación aparte que haya que
    mantener.
- **Dónde aparece:** estados vacíos, confirmaciones, carga y encabezado.
  **Nunca** debe estorbar la lectura del horario (ni superpuesta a bloques,
  ni compitiendo por atención en la vista principal).
- **Dinamismo:** transiciones cortas (150–250 ms), feedback inmediato al
  tocar (ej. cambio de estado visual al presionar un botón), animación suave
  de entrada para bloques nuevos en la vista. Todo dentro de
  `prefers-reduced-motion: reduce` desactivado o reducido — motivo: parte de
  la audiencia (incluido el propio Gerardo en algún momento) puede tener
  sensibilidad al movimiento, y es una media query nativa del navegador, sin
  librerías.
- **Tokens de diseño:** colores, tipografía, espaciado, radios y sombras
  viven como variables CSS (`:root`, ya empezado en `css/styles.css` con la
  paleta). Todo componente nuevo consume tokens, nunca valores sueltos
  (`padding: 13px` está prohibido si no sale de un token de espaciado).
  Motivo: sin esto, mantener consistencia visual sin un framework de CSS se
  vuelve inmanejable a medida que crecen las vistas.
- **Accesibilidad:** contraste WCAG AA verificado (ya definido arriba); el
  tipo de bloque se distingue por ícono o borde, nunca solo por color (ya
  definido arriba, se repite aquí porque aplica también a la mascota y sus
  estados).

**Símbolo e íconos (Checkpoint 10):** el logo que subió Gerardo está en
`academia-fractal-logo.png` (raíz). Se usa **solo el símbolo** (la
circunferencia abierta, el atractor, la línea y los puntos), sin las
palabras. Se vectorizó **midiendo** el PNG en Chromium, no a ojo: círculo
ajustado por mínimos cuadrados (centro, radio, dónde se abre), puntos y
línea por sus centroides, y los 4 lazos del ala izquierda siguiendo la
"cresta" oscura de cada trazo píxel a píxel. El ala derecha corre pegada a
la línea diagonal y no se puede seguir así: se armó con una transformación
(afín, por lazo, con el punto central fijo) del ala izquierda, ajustada a
los tramos que sí se leen (error mediano 1–2 px sobre 1254 px). Los trazos
llegan al punto central afinándose, como en el logo.
- `icons/simbolo.svg` — completo (sello de agua).
- `icons/simbolo-chico.svg` — **simplificado para 48 px o menos**: un lazo
  por ala y trazos 4–6 veces más gruesos (las curvas finas desaparecen).
  Es la marca del encabezado y el favicon.
- `icons/icono.svg` (favicon), `icono-grande.svg` (192/512 e iPhone) e
  `icono-maskable.svg` (con margen para la zona segura de Android): **en
  todos los tamaños, el símbolo simplificado** (el mismo de la marca del
  encabezado), trazo hueso sobre **marino sólido**, sin esquinas
  redondeadas (las pone el sistema). Motivo: con el símbolo completo, las
  curvas finas se veían borrosas en la pantalla de inicio. Los PNG
  (`favicon-16/32`, `icono-48/192/512`, `icono-maskable-512`,
  `apple-touch-icon`) salen de esos SVG con el Chromium de las pruebas. El
  símbolo completo queda solo para el sello de agua.
- **Marca del encabezado** (`.marca`) y **sello de agua** (`.sello`): el SVG
  como **máscara CSS** pintada con `--fg`, así cambian solos con el tema.
  El sello es fijo, grande (92 % del lado corto, hasta 44rem), `z-index:
  -1` (detrás de todo; los bloques tienen fondo opaco y lo tapan) y muy
  tenue (`--sello-opacidad`: 4,5 % claro, 6 % oscuro).

**Pantalla de arranque** (desde el Checkpoint 10 era una pantalla de
carga en cada pantalla; ahora es solo el arranque): `js/lorenz.js` (las
ecuaciones, Runge-Kutta 4, lógica pura con pruebas) + `js/ui/carga.js`
(`KodamaCarga`).

- **Solo al abrir la app:** `js/tema.js` decide en el `<head>`, antes de
  pintar, si es la primera pantalla de la sesión (`sessionStorage`
  `kodama.arranque`) y pone `html[data-arranque="si"]`: fondo marino desde
  el primer cuadro y la barra del sistema en marino. Moverse entre
  pantallas no la repite (con la barra de navegación sería un destello
  en cada toque).
- **Marino, en los dos temas:** el mismo `#071743` que el
  `background_color` del manifest (la bienvenida de Android), así el paso
  se siente continuo. Trazo y texto en hueso.
- **Secuencia** (`TIEMPOS`, 4,3 s + `PAUSA_FINAL` 0,4 s; antes 2,9 s,
  que Gerardo sentía brusca y cortada): el atractor se dibuja en
  tiempo real (avanza **por tiempo**, no por cuadro: igual en 60 y 120 Hz)
  desde un punto al azar con tres esferas y su estela; a los
  2 s **se asienta en el logo**: el MISMO trazo se transforma en el
  atractor del símbolo (noviembre 2026: cada punto de la trayectoria viaja
  a un punto de los trazos del logo, dibujado en el lienzo; al llegar, el
  SVG toma su lugar sin que se note). Antes se encogía y se apagaba
  mientras el logo aparecía encima, y se veían dos dibujos distintos.
  Además la línea se dibuja y las tres esferas
  vuelan a los tres puntos del símbolo (la más grande al centro); después
  se dibuja la circunferencia y aparece **Fractal** (grande) y, debajo,
  **KODAMA**. Quieto al final (no
  anima más: ahorra batería).
- El símbolo es `icons/simbolo.svg` (el mismo del sello), traído con
  `fetch` y `DOMParser` (sin `innerHTML`); sus partes están marcadas con
  `data-parte` (`circulo`, `linea`, `atractor`, `punto`). Si no llega a
  tiempo, sigue el atractor hasta que llegue o hasta `listo()`.
- **Completa en cada apertura** (noviembre 2026): se probó verla entera
  una vez al día y las demás veces solo el logo quieto, pero en la APK ese
  "pantallazo" se veía mal. Gerardo prefiere la animación entera siempre
  que abre la app: es la identidad.
- **Se ve entera una vez** (pedido de Gerardo, octubre 2026): cada
  pantalla llama a `KodamaCarga.listo()` cuando tiene algo que mostrar,
  pero se desvanece (450 ms) recién al terminar la secuencia. **Un toque
  la salta.** Si algo falla, se va sola a los 8 s. Solo pasa al abrir la
  app (una vez por sesión).
- **APK (Capacitor):** Android 12+ siempre muestra su propia pantalla de
  bienvenida (no se puede quitar); se disfraza de marino liso, sin ícono
  (`resources/android/res/values-v31/styles.xml`), y el WebView también
  arranca marino (`backgroundColor` en `capacitor.config.json`), así no
  hay destello blanco antes de la animación. La versión nueva que baja el
  actualizador se aplica la próxima vez que se abre (`updater.next`),
  nunca recargando en medio de la animación. En la APK no hay service
  worker (`js/pwa.js`): servía archivos viejos después de actualizar.
- **`prefers-reduced-motion`:** el logo completo, quieto.

**Mascota:** `js/ui/espiritu.js` (`dormidoA`), en el estado vacío de la
vista de día. Hasta el Checkpoint 13 el día vacío mostraba también el
boceto B con "Elige uno (A o B)": un resto de cuando se comparaban, que se
quitó (queda el A, el que ya se mostraba solo). Solo existe el estado
**dormido**; la mascota definitiva (el cuervo de bosque) es un trabajo
aparte.

**Forma por tipo de bloque** (`js/ui/iconos.js`): cuadrado = fijo, círculo =
variable, triángulo = reunión. La forma es el canal accesible para el tipo;
el color del ícono es el del área (o el color dedicado de Reunión cuando
`tipo` es `reunión`, ver paleta arriba) — dos canales distintos para dos
datos distintos, ninguno solo por color.

**Contraste de los colores de área en modo oscuro:** los 5 valores de la
paleta, usados como relleno de ícono, no llegan a 3:1 (mínimo WCAG para
elementos gráficos) sobre un fondo oscuro. `css/styles.css` define
variantes más claras (mismo matiz, más luminosidad) solo bajo
`[data-theme="dark"]`; desde el Checkpoint 10, sobre el marino oscuro
`#070F28`, todas por encima de 5,5:1 (ver la tabla de la paleta). En modo claro se usan los valores de la paleta sin cambios (ya dan
5.2–6.4:1 sobre `bone`). Desde el Checkpoint 9 el modo oscuro se activa
con el botón de tema de cada pantalla (ver "Formularios prácticos, tema y
PWA").
