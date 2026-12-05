## Estructura de carpetas

```
KODAMA/
├── .github/
│   └── workflows/
│       ├── pages.yml                # publica la app + bundle.zip en GitHub Pages
│       ├── build-kodama.yml         # arma la APK (Capacitor)
│       └── tests.yml                # npm test en cada push y PR
├── .gitignore               # lo que arman los workflows (www/, android/, bundle.zip)
├── package.json             # sin dependencias: solo el comando de pruebas
├── tests/                   # pruebas con el runner de Node (ver "Pruebas automáticas")
├── index.html              # vista de día/semana + alta/edición de bloques
├── horario.html            # editor de las reglas del semestre
├── config.html             # inicio de sesión, rendimiento, horario, importador
├── alumnos.html            # alumnos de Fractal + catálogos de cursos y colegios
├── cobros.html             # pago mensual y pagos registrados (Checkpoint 8)
├── estadisticas.html       # totales, por alumno y gráficas (Checkpoint 8)
├── manifest.webmanifest    # PWA: nombre, colores, íconos
├── sw.js                   # service worker: la app abre sin conexión
├── css/
│   └── styles.css
├── js/
│   ├── app.js               # bootstrap de index.html (vista de día)
│   ├── api.js                # KodamaApi: corre la acción (js/backend/) y la mide
│   ├── supabase.js           # sesión (Supabase Auth) y peticiones REST, sin librerías
│   ├── db.js                 # tablas vistas como texto (app ↔ base), filtros, lotes
│   ├── backend/              # la lógica que antes era Apps Script (Checkpoint 13)
│   │   ├── comun.js            # reloj de La Paz, ids, validaciones, áreas
│   │   ├── bloques.js          # leer/crear/editar/mover/estado/archivar/borrar (Bloques.gs)
│   │   ├── horario.js          # reglas, generador y series (Horario.gs)
│   │   ├── alumnos.js          # alumnos y catálogos (Alumnos.gs)
│   │   ├── importar.js         # importador de filas pegadas (Importar.gs)
│   │   ├── pagos.js            # pagos y plantillas (Pagos.gs, Plantillas.gs)
│   │   └── acciones.js         # la lista de acciones (ACCIONES de Code.gs)
│   ├── medicion.js            # tiempos reales: llamadas y operaciones (red/servidor/render)
│   ├── config.js              # lógica de config.html
│   ├── horario.js              # lógica de horario.html: Materias, Alumnos fijos, Otros
│   ├── horario-secciones.js     # qué regla va en qué sección, fijos del mes (lógica pura)
│   ├── state.js               # semana por llamada + caché local (lectura)
│   ├── fecha.js                # fecha "hoy" y formato legible en America/La_Paz
│   ├── capas.js                 # selector de capa (día y semana): leer/guardar/filtrar
│   ├── vista.js                 # modo día/semana, recordado en el dispositivo
│   ├── alumnos.js               # directorio de alumnos, buscador, nombre visible de un bloque
│   ├── alumnos-pagina.js        # lógica de alumnos.html
│   ├── importar.js              # importador y vinculación (en config.html)
│   ├── clases.js                # estado de una clase y "movida del … al …"
│   ├── estadisticas.js          # cálculo de horas, montos y periodo anterior (lógica pura)
│   ├── estadisticas-pagina.js   # lógica de estadisticas.html
│   ├── cobros.js                # resumen mensual y situación de pago (lógica pura)
│   ├── cobros-pagina.js         # lógica de cobros.html
│   ├── formas.js                # duración por área, fin corregido, días (lógica pura)
│   ├── plantillas.js            # plantillas de bloques (+ copia en el dispositivo)
│   ├── tema.js                  # tema claro/oscuro, en el <head> de cada página
│   ├── pwa.js                   # registra el service worker (no en la APK)
│   ├── notificaciones.js        # recordatorios: los programa en el dispositivo
│   ├── lorenz.js                # ecuaciones del atractor de Lorenz (lógica pura)
│   ├── resumen.js               # el resumen del día en palabras (lógica pura)
│   └── ui/
│       ├── dia.js                # vista de día (grilla de una columna) y estados vacío/carga/error
│       ├── semana.js             # grilla de semana: días × horas
│       ├── formulario.js          # diálogo de alta/edición/mover/duplicar
│       ├── ficha.js               # ficha de solo lectura al tocar un bloque
│       ├── selector-alumnos.js    # campo de alumnos con autocompletado
│       ├── graficas.js            # barras horizontales en SVG propio
│       ├── rendimiento.js         # panel "Rendimiento" de Configuración
│       ├── horas.js               # conecta inicio/fin/área/tipo de un formulario
│       ├── dias.js                # botones Lun–Dom
│       ├── espera.js              # cargador fractal + aviso Guardando/Guardado
│       ├── resumen.js             # ícono Resumen: panel y voz
│       ├── carga.js               # pantalla de arranque: el atractor se asienta en el logo
│       ├── navegacion.js          # barra de abajo, hoja "Más" y navegación de arriba
│       ├── iconos.js              # formas SVG por tipo de bloque
│       └── espiritu.js            # bocetos SVG de la mascota
├── academia-fractal-logo.png  # el logo original (fuente del símbolo)
├── icons/                   # símbolo e íconos (los SVG son la fuente; los PNG salen de ahí)
├── supabase/
│   └── migraciones/          # el esquema de la base, en orden (001, 002, 003…)
├── capacitor.config.json     # APK: id, fondo marino, actualizador
├── resources/android/        # íconos y tema nativo que copia scripts/patch-android.js
├── scripts/                  # armar-web.sh (archivos de la app), patch-android.js
├── AGENTS.md                # reglas para todos los agentes
├── GEMINI.md                # apunta a AGENTS.md y al manual
├── docs/contexto/           # el manual del proyecto, por temas (empezar por LEEME.md)
└── CLAUDE.md                # carga AGENTS.md y lo básico del manual
```

Cada carpeta se crea cuando el checkpoint correspondiente la necesita, no
antes.
