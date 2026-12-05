## Quién soy y cómo trabajar conmigo

Soy Gerardo, Product Owner de KODAMA. Es mi primera app y soy principiante en
desarrollo.

- Explica brevemente el **porqué** de cada decisión técnica, no solo el qué.
- Responde siempre en español.
- Avanza por **checkpoints pequeños**: cada uno debe terminar en algo que yo
  pueda probar en el navegador o el celular.
- Al final de cada checkpoint, dime: qué cambió, qué debo hacer (pasos
  exactos, incluidos los de Google), qué debo observar, cómo confirmar que
  funcionó.
- **Primero planificamos juntos** (qué se hace, situaciones posibles,
  dificultades) y nada se construye sin ese plan aprobado. Lo aprobado,
  Claude lo une a `main` y lo publica apenas pasan las pruebas: no hace
  falta que yo revise cada PR al detalle.
- Commits pequeños con convención `feat:` / `fix:` / `docs:` / `chore:`, en
  una rama por checkpoint, con su PR (queda como registro).
- No agregues librerías ni herramientas nuevas sin justificarlo primero.
- **La app me habla de tú, nunca de vos** ("Elige", "Toca", "puedes"; no
  "Elegí", "Tocá", "podés"), en pantallas, errores del backend y
  registros del editor.
- Nunca hagas force push ni reescribas historial compartido.

## Qué es KODAMA

Sistema personal para organizar tiempo y trabajo en 4 áreas:

- **Universidad**
- **Academia Fractal** (clases particulares)
- **Startup**
- **Personal**

Además existen las **reuniones imprevistas**, que no son un área: son un
**tipo** de bloque que cruza todas las áreas (ver "Modelo de datos").

## Código anterior (abandonado)

Hubo un intento previo en React + Vite + Dexie/IndexedDB. **Vivía en la PC
de Gerardo, nunca llegó a este repo.** No hay nada que preservar ni migrar.
Se parte de cero.

## Alcance del MVP

1. Hojas `Areas` y `Bloques` (ver modelo de datos).
2. Vista de día (celular) y de semana (escritorio), color por área + ícono/
   borde por tipo.
3. Crear cualquier bloque (incluida una reunión) desde el `+`, siempre
   visible en día y en semana; el tipo se elige en el formulario.
4. Horario fijo del semestre generado desde la hoja `Horario` (filas
   individuales, sin recurrencia).
5. Editar y archivar bloques (nunca borrar).
6. Tema claro/oscuro con la paleta de arriba, contraste WCAG AA
   (Checkpoint 9, con PWA instalable).

7. Alumnos de Academia Fractal (Checkpoint 7): ficha de cada alumno,
   vínculo con clases e importador.

8. Estado de cada clase, pagos y estadísticas (Checkpoint 8).

**Fuera de alcance por ahora:** kanban, buscador global, drag & drop,
cola offline. (Los recordatorios de clases sí existen desde octubre 2026.)

## Plan de checkpoints

1. **Esqueleto + CLAUDE.md + GitHub Pages** — este checkpoint.
2. **Sheet + Apps Script base con token** — hojas `Areas`/`Bloques`, Web App
   con validación de token por POST.
3. **Vista de día + lectura** — frontend pide bloques del día y los pinta.
4. **Generador del horario fijo del semestre** — hoja `Horario` → filas en
   `Bloques`.
5. **Captura rápida de reunión + editar/archivar.**
6. **Vista de semana (escritorio).**
7. **Alumnos de Academia Fractal (CRM) + importador.**
8. **Estado de clases, pagos y estadísticas.**
9. **Tema claro/oscuro + PWA + contraste WCAG AA + formularios prácticos**
   (duración automática, días con botones, Hoy/Mañana, duplicar con solo
   la fecha, plantillas) y la app de tú.
10. **Identidad visual**: marino del logo, símbolo de Academia Fractal
    (íconos, favicon, encabezado, sello de agua) y pantalla de carga con el
    atractor de Lorenz.
11. **Medición, navegación y arranque**: tiempos reales en el dispositivo
    (Configuración → Rendimiento), barra de navegación abajo con hoja
    "Más", y pantalla de arranque que se asienta en el logo.
12. **Materias ≠ clases de Fractal**: Horario en tres secciones (Materias,
    Alumnos fijos por mes con borrado, Otros), ficha de materia con "No
    hubo clase", clases sueltas marcadas "fijo" (pasar a variable o
    borrar) y copiar el resumen de rendimiento.
13. **Mudanza a Supabase**: la base pasa de Google Sheets a Supabase
    (Postgres con RLS), la lógica del Apps Script pasa a la página
    (`js/backend/`) sin cambiar comportamiento, inicio de sesión con correo
    y contraseña, y el día vacío sin los bocetos A/B. Después: limpieza
    (borrar `apps-script/`), aviso al guardar, ficha completa del alumno,
    y APK con Capacitor y notificaciones.
14. **Limpieza y recordatorios** (octubre 2026): se borró el backend
    viejo, la app y el bundle de la APK se publican con Pages (sin
    commits automáticos en main) y el recordatorio se guarda en Supabase.

Cada checkpoint: rama corta → PR pequeño → Gerardo prueba y aprueba → merge.
