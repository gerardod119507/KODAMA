# Manual de KODAMA: índice y orden de lectura

El manual del proyecto está partido por temas para que cualquier agente pueda leer cada
archivo entero: ninguno pasa de 24 KB, el límite de Antigravity/Gemini. El contenido es
el mismo que antes estaba todo junto en `CLAUDE.md`; no hay otra copia.

Las reglas de trabajo están en `AGENTS.md` (raíz). Léelas siempre primero.

## Orden de lectura

**Siempre, al empezar cualquier tarea:**

1. `../../AGENTS.md` — las reglas.
2. `01-quien-soy-y-que-es.md` — quién es Gerardo, cómo trabajar con él, qué es KODAMA y el plan de checkpoints.
3. `02-stack-y-seguridad.md` — con qué está hecho, cómo se publica y la seguridad.

**Después, solo los que toque la tarea:**

| Si la tarea toca… | Lee |
|---|---|
| La base de datos, la sesión o los errores de Supabase | `03-supabase.md` |
| Bloques, horario, alumnos, pagos o plantillas (qué significa cada dato) | `04-modelo-de-datos.md` |
| Alumnos, estado de las clases, cobros o estadísticas | `05-alumnos-clases-y-cobros.md` |
| Las acciones que piden las pantallas (`KodamaApi.llamar`) | `06-api.md` |
| Crear o editar bloques, la vista de día o semana, capas o navegación | `07-pantallas.md` |
| Formularios, tema, PWA, caché, avisos de espera, resumen del día o medición | `08-formularios-y-comportamiento.md` |
| Colores, íconos, logo, mascota o pantalla de arranque | `09-diseno-visual.md` |
| Pruebas automáticas (qué cubren y qué no) | `10-pruebas.md` |
| Dónde está cada archivo | `11-estructura-de-carpetas.md` |

Si no sabes cuál toca, lee del 03 al 11 en orden.

## Mantenimiento

- Cuando cambie algo del proyecto, se actualiza **el archivo del tema**, no se copia en otro lado.
- Si un archivo se acerca a 20 KB, se parte en dos y se agrega aquí.
