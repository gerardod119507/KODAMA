# 2026-12-03 — Historial local de pruebas de voz

El propietario pidió conservar dictados para analizar errores. Historial local optativo, desactivado inicialmente. No audio, envíos de red, datos de backend completos ni publicación de transcripciones. Exportación JSON manual, revisar antes de compartir. Texto reconocido no equivale necesariamente a lo pronunciado; se permite anotar la frase esperada.

Registra intentos de dictado (texto reconocido, segmentos finales recuperados si falla, cancelación, duración) y turnos de ambos intérpretes (entrada, respuesta, estado, pregunta, decisión, comparación y clases propuestas sin IDs de alumnos). LocalStorage separado por cuenta o sin sesión; no cifrado. Límite 500 eventos y espacio limitado, no elimina registros viejos silenciosamente. Activación, anotación, exportación y borrado en Configuración → Historial de pruebas de voz. No guarda resultados tardíos después de borrar/desactivar o en otra cuenta. En APK se registra el dictado nativo; el laboratorio continúa exclusivo de web. Sin modificaciones nativas ni escrituras de clases/pagos. Service worker v15.

Pruebas de consentimiento, persistencia, aislamiento, límites, error de almacenamiento y captura parcial; smoke Chromium ampliado. No declarar pruebas ni despliegue aprobados hasta verificarlos.
