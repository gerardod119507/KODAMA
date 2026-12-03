# 2026-12-03 — Fase 4, integración del laboratorio

Secuencia de trabajo directa desde ChatGPT: la automatización se pausó para evitar escrituras simultáneas tras su bloqueo de permisos. No se usó Codex ni se crearon subagentes independientes. Se recuperó el commit de fase 1 y se completaron las fases 2 y 3 en ramas acumulativas.

Evidencia anterior:
- Lenguaje: 1005ad29cb1fec3150bca63f06e935a93f8d3d38, Tests [47142644800](https://github.com/gerardod119507/KODAMA/actions/runs/47142644800) aprobado.
- Conversación: a2bcb4335d42a4d48457e25ac072d1f91889e87e, [47145935217](https://github.com/gerardod119507/KODAMA/actions/runs/47145935217) aprobado.
- Decisiones: cce6b3f470c1ffbd13c808e9c2f8f4a13ed84b6d, [47151281124](https://github.com/gerardod119507/KODAMA/actions/runs/47151281124) aprobado: 18 pruebas del laboratorio, 428 del repositorio, cero fallos. XState 5.33.4: UMD 47.486 bytes, gzip 14.601 bytes. Se recuperó el lockfile exacto del log de ese job.

## Interfaz y distribución

Configuración → Laboratorio conversacional (experimental) → Abrir laboratorio. El panel anterior permanece intacto. El laboratorio se abre con alumnos y agenda ficticios; el usuario puede seleccionar Mi agenda (solo lectura). Solo llama a listarAlumnos y listarBloquesRango mediante KodamaApi. Confirmar no escribe. El catálogo y el borrador permanecen en RAM; al cambiar sesión o modo se descartan. Los nombres no se mandan a servicios nuevos. El dictado del navegador puede procesar audio externamente; se ofrece texto editable y dictado continuo con finalizar, continuar y cancelar. Lectura opcional exclusivamente con voz española local cuando exista. Comparación opcional del mismo turno mediante el intérprete actual (solo análisis local, sin volver a consultar agenda).

Se cargan los cinco recursos del laboratorio desde el propio sitio solo al abrirlo; el service worker los cachea por la estrategia existente cuando se solicitan. La primera carga necesita conexión. El script de la interfaz está en la precaché v14. El paquete web de Pages incluye los recursos y la licencia MIT de XState; bundle.zip de Android no incluye los nuevos módulos y la interfaz se oculta en plataforma nativa. No se modificó la configuración nativa, Supabase, RLS ni las mutaciones.

El workflow comprueba el lockfile, pruebas generales, pruebas del actor y decisiones, auditoría de dependencias, tamaño gzip, latencia y una prueba Chromium con dictado y lecturas simulados; esta prueba no se publica. HassIL: solo inspiración. NLP.js: no incorporado; no se comprobó una mejora. No se garantiza comprensión abierta ni reconocimiento completamente offline.

## Pruebas pendientes en esta revisión

No declarar la fase ni el despliegue aprobados hasta leer las conclusiones de CI. La prueba Chromium usa datos sintéticos y no prueba el micrófono físico ni la cuenta del propietario. La comparación es de interpretación, no una medición de calidad lingüística universal.

Reversión: retirar los cambios de integración en un commit normal, mantener el intérprete actual y los registros de fases; no usar force push ni revertir trabajo ajeno.
