# 2026-12-03 — Historial local de pruebas de voz

El propietario pidió conservar dictados para analizar errores. Historial local optativo, desactivado inicialmente. No audio, envíos de red, datos de backend completos ni publicación de transcripciones. Exportación JSON manual, revisar antes de compartir. Texto reconocido no equivale necesariamente a lo pronunciado; se permite anotar la frase esperada.

Registra intentos de dictado (texto reconocido, segmentos finales recuperados si falla, cancelación, duración) y turnos de ambos intérpretes (entrada, respuesta, estado, pregunta, decisión, comparación y clases propuestas sin IDs de alumnos). LocalStorage separado por cuenta o sin sesión; no cifrado. Límite 500 eventos y espacio limitado, no elimina registros viejos silenciosamente. Activación, anotación, exportación y borrado en Configuración → Historial de pruebas de voz. No guarda resultados tardíos después de borrar/desactivar o en otra cuenta. En APK se registra el dictado nativo; el laboratorio continúa exclusivo de web. Sin modificaciones nativas ni escrituras de clases/pagos. Service worker v15.

Pruebas de consentimiento, persistencia, aislamiento, límites, error de almacenamiento y captura parcial; smoke Chromium ampliado. No declarar pruebas ni despliegue aprobados hasta verificarlos.

La primera ejecución de CI (47189143294) aprobó 435 pruebas generales y 18 del laboratorio, pero Chromium agotó la espera de una propuesta. Se amplía el margen del navegador, se añade diagnóstico de etapa/estado y se desacopla la notificación de cambios del historial de la transición del actor. Se comprueba además que el consentimiento sea independiente por cuenta y se registre la confirmación en ambas modalidades. No se declara resuelto hasta CI.

CI 47202241755 identificó ReferenceError: origen is not defined antes del envío al actor. Se corrige la propiedad origen para recibir el parámetro origin. Comprobación dirigida de la función de envío con dobles: pasa el origen voz tanto al historial como al actor. Pendiente confirmar CI de la revisión.

CI 47203070204 superó las pruebas generales y el flujo ficticio hasta la exportación; falló en la activación para la cuenta simulada. La casilla conservaba el estado visual del ámbito anterior cuando se cambiaba de cuenta y modo. Se actualiza al cambiar el modo y se impiden acciones sobre controles de otro ámbito. Se amplía la prueba del navegador para verificar el consentimiento visible y que desaparezca la exportación anterior.
