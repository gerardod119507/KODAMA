## Supabase (Checkpoint 13)

- **Proyecto:** `kodama` (`jpceexuzagfyiqvoxmud`), región São Paulo, plan
  gratis. Panel: supabase.com → el proyecto. **Si pasa más de una semana
  sin usarse, el plan gratis lo pone en pausa**: no se pierde nada, se
  reactiva desde el panel (la app avisa con `servidor_no_disponible`).
- **Esquema:** `supabase/migraciones/`, numeradas y en orden. Son la fuente
  de verdad: un cambio de tablas o columnas es **una migración nueva** (un
  archivo `00N_…sql`) que se aplica en Supabase (SQL Editor, o la
  herramienta de Claude) y se sube en el mismo PR. Nunca editar una
  migración ya aplicada.
- **Tablas:** `areas`, `cursos`, `colegios`, `alumnos`, `horario`,
  `bloques`, `pagos`, `plantillas`: las mismas hojas del Sheet, con las
  mismas columnas y sin tildes en los nombres (`titulo`, `area`, `dias`).
  Cambios respecto del Sheet:
  - `alumno_id` (texto "a1,a2") es `alumno_ids` (lista `text[]`).
  - `archivado` es sí/no (`boolean`); fechas `date`; tarifa, monto y
    duración números. Las horas siguen siendo texto `HH:mm`.
  - `estado` nunca está vacío: lo que era vacío es `programada`.
  - `bloques.serie_id` lo calcula la base desde el id (`h1234abcd-fecha` →
    `h1234abcd`); `actualizado` lo pone un trigger en cada cambio.
  - Cada tabla tiene `owner` (el dueño, para RLS) y `orden` (un número que
    crece con cada fila nueva: el orden de las filas del Sheet, porque
    Postgres no garantiza ninguno sin `ORDER BY`).
  - Enlaces: `area` → `areas`; `curso` → `cursos` y `colegio` →
    `colegios` (renombrar un curso o colegio cambia solo a sus alumnos);
    `pagos.alumno_id` → `alumnos`.
  - `bloques.recordatorio` (migración 004): minutos antes de empezar que
    avisa el celular (0 = al comenzar, `null` = ninguno). Lo programa
    `js/notificaciones.js` (`KodamaAlarmas`) en la APK con notificaciones
    nativas, y en el navegador mientras la página esté abierta. Se elige en
    el formulario y en la ficha. El generador del horario nunca lo pisa.
  - `alumnos` tiene columnas nuevas, vacías por ahora: `materias`,
    `tutor_nombre`, `tutor_parentesco`, `tutor_telefono`, `fecha_inicio`
    (para la ficha completa del alumno, un checkpoint futuro).
- **Traducción app ↔ base** (`js/db.js`, `KodamaDB`): la app sigue viendo
  objetos de texto como las filas del Sheet (`archivado: "TRUE"`,
  `alumno_id: "a1,a2"`, vacío = `""`, `creado: "2026-09-25 16:32"` en La
  Paz). Así ninguna pantalla cambió. Las escrituras completas mandan todas
  las columnas (la API REST exige las mismas claves en un envío de varias
  filas); las ediciones, solo las que cambian.
- **Filtros** (`KodamaDB.leer(tabla, filtros)`): lista de `[columna,
  operador, valor]` con nombres y valores **de la base** (`alumno_ids`,
  `['archivado', 'is', false]`). Operadores: `eq`, `neq`, `gt`, `gte`, `lt`,
  `lte`, `in`, `is`, `not_null`, `like`. Se lee de a 1000 filas (el tope de
  Supabase) hasta que vienen menos; se escribe en lotes de 500. Editar o
  borrar sin filtro se niega.
- **Sesión** (`js/supabase.js`, `KodamaSupabase`): `iniciarSesion(correo,
  clave)`, `cerrarSesion()`, `haySesion()`. El token se renueva solo un
  minuto antes de vencer (una sola vez aunque haya varias peticiones a la
  vez) y, si el servidor igual dice 401, se renueva y se reintenta una vez.
  Si la renovación es rechazada, se borra la sesión
  (`sesion_vencida: vuelve a iniciar sesión en Configuración.`).
- **Errores:** sin red, el error lleva `red = true` y se deja pasar (la
  pantalla muestra lo guardado con "Sin conexión", igual que con el Web
  App); un 5xx de Supabase cuenta igual. Los de la base llevan prefijo:
  `duplicado`, `referencia_invalida`, `dato_invalido`, `no_autorizado`,
  `servidor_no_disponible`, `error_base_datos`. Lo normal es no verlos: el
  backend valida todo antes de escribir.
- **Editar a mano:** Supabase → Table Editor (como era abrir el Sheet). Si
  se cambian reglas de `horario` a mano, después "Regenerar todo el
  horario". La app nunca necesita el panel para el uso diario.
