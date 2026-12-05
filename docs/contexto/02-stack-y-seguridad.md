## Stack (100% gratuito, sin excepciones)

Desde el **Checkpoint 13** (octubre 2026):

- **Base de datos:** Supabase (Postgres), proyecto `kodama`, región São
  Paulo (`sa-east-1`, la más cercana a Bolivia), plan gratis. Las tablas
  son las mismas hojas que tenía el Sheet, con las mismas columnas (ver
  "Supabase").
- **Lógica ("backend"):** JavaScript que corre **en la página**
  (`js/backend/`), con los mismos nombres de acciones y las mismas reglas
  que tenía el Apps Script. Lee y escribe Supabase con `fetch` por su API
  REST (`js/supabase.js` + `js/db.js`). Sin librerías.
- **Frontend:** HTML + CSS + JavaScript vanilla. Sin frameworks, sin build
  step. Publicado en GitHub Pages.
- **PWA** instalable en el celular (manifest + service worker, Checkpoint 9).
- **Mobile-first.** Uso principal: celular. El dictado por voz usa el
  micrófono del teclado del móvil, así que basta con buenos campos de texto;
  no hace falta integrar reconocimiento de voz en la app.

Hasta el Checkpoint 12 la base era **Google Sheets** y la API un **Web App
de Apps Script**. Todo eso (`apps-script/`, su workflow y sus pruebas) se
borró en la limpieza de octubre 2026; queda en el historial de git.

**Publicación:** `.github/workflows/pages.yml` publica en GitHub Pages solo
los archivos de la app (`scripts/armar-web.sh`) más `version.json` y
`bundle.zip` (lo que baja el actualizador de la APK). Nunca se commitean.
Requiere *Settings → Pages → Source: GitHub Actions*.
**APK:** `.github/workflows/build-kodama.yml` (Capacitor), solo cuando cambia
la parte nativa o a mano ("Run workflow"); deja la APK como artefacto del
run. Cada APK lleva un `versionCode` nuevo (el número del run) y su
`www/version.json`. Los cambios de la app llegan solos por el
actualizador (`js/actualizador.js`): compara la versión que corre (el
`version.json` del paquete) con la publicada, baja el `bundle.zip` y lo
aplica con `set()` al irse la app a segundo plano o al tocar
"Actualizar" en el aviso. (Hasta noviembre 2026 anotaba la versión en
`localStorage` apenas pedía aplicarla, aunque no se aplicara, y con el
mismo número nativo en cada APK el plugin seguía con un paquete viejo:
los cambios no llegaban.) Configuración muestra "Versión de la app".

### Por qué este stack

Cero costo, cero servidor propio que mantener, y todo el código es
estático y cacheable por el navegador — ideal para una PWA simple sin
build tools.

**Por qué se dejó Sheets (Checkpoint 13):** cada lectura o guardado pasaba
por Apps Script, que tarda segundos en arrancar y responder: la app se
sentía lenta en el uso diario. Supabase responde en décimas de segundo, da
inicio de sesión de verdad (en vez de un token copiado a mano) y una base
con reglas que protegen los datos de los alumnos. GitHub Pages se quedó:
servir la página nunca fue lo lento.

**Por qué sin `supabase-js`:** el inicio de sesión y la API REST son
peticiones HTTP comunes; `js/supabase.js` hace lo que la app
necesita y se entiende entero. Así se cumple la regla de no sumar
dependencias, y no se carga en la página código de terceros que podría
leer los datos.

**Por qué la lógica en la página y no en funciones del servidor:** es un
solo usuario, y la base igual protege todo con RLS (nadie más que la
sesión de Gerardo ve o toca sus filas): validar en la página no abre
ningún hueco. Las funciones de servidor (Edge Functions) sumarían otro
despliegue, otro arranque lento y otra cosa que mantener.

## Seguridad (no negociable)

- El repo es **público** (requisito de GitHub Pages gratis en cuenta
  personal). **Nunca subir datos reales** (nombres de alumnos, teléfonos,
  pagos) al repo: ni en el código, ni en pruebas, ni en datos de ejemplo,
  ni en capturas.
- **Qué protege los datos:** cada tabla tiene Row Level Security con la
  regla `owner = auth.uid()` (`supabase/migraciones/001_esquema_inicial.sql`):
  solo la sesión de Gerardo ve y toca sus filas; sin sesión (`anon`) no hay
  acceso a ninguna tabla. Cada fila guarda su dueño (`owner`), que pone la
  base sola.
- **Lo que sí puede estar en el repo:** la URL del proyecto y la **clave
  pública** (`sb_publishable_…`, en `js/supabase.js`). Identifican el
  proyecto, no abren nada sin una sesión. **Lo que nunca va al repo ni a
  la página:** la clave secreta (`service_role` / `sb_secret_…`), que se
  salta RLS.
- **Registro cerrado:** en Supabase → Authentication → Sign In / Providers
  está apagado *Allow new users to sign up*. El único usuario es el de
  Gerardo, creado a mano en el panel.
- **La contraseña nunca se guarda.** `config.html` la manda una vez a
  Supabase Auth y guarda en el dispositivo (`localStorage`,
  `kodama.sesion`) solo la sesión: un token que vence en una hora y otro
  para renovarlo. "Cerrar sesión" los borra y avisa al servidor.
- **Riesgo residual de la sesión en `localStorage`:** quien tenga el celular
  desbloqueado, o un script de terceros comprometido (XSS), podría leerla.
  Se mitiga sin cargar scripts de terceros (por eso tampoco `supabase-js`)
  y con la sesión que vence sola. Suficiente para un proyecto personal.
- **Nunca usar `innerHTML` con contenido que venga del usuario o de la
  base** (notas, títulos, nombres). Usar `textContent` o creación de nodos
  DOM, para evitar XSS.
- **Permisos mínimos** (`003_permisos_minimos.sql`): `authenticated` solo
  puede leer, crear, editar y borrar filas (siempre bajo RLS); se le quitó
  `TRUNCATE`, que Supabase da por defecto y se salta RLS.
