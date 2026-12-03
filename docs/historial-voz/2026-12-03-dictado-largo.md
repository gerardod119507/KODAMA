# 2026-12-03 — Nombres encadenados, duración y dictado largo

Tres incidencias del propietario: nombres consecutivos con un error de transcripción y horario común; varios alumnos con inicio simultáneo; duración oral interpretada como otra hora al terminar el navegador la escucha. Se corrige el intérprete publicado de `1265fed`, manteniendo las reglas anteriores y las operaciones en simulación.

- Separa nombres mediante fragmentos del catálogo y rescata un nombre compuesto reconocible si queda un fragmento no reconocido. No atribuye automáticamente ese fragmento a un alumno. Las pruebas usan nombres ficticios.
- Reconoce «siguiente semana», conserva el orden hablado y aplica el rango compartido. Acepta aclarar colectivamente AM/PM incluso cuando hay alumnos pendientes.
- Señala alumnos con mismo inicio y pregunta si la intención era grupal. No se habilitan clases grupales, ni se desactiva el control de solapamiento de clases individuales.
- Reconoce una duración directamente posterior a la hora inicial, incluyendo minutos; calcula el fin de esa clase, no de las demás. Una frase terminada en una conjunción queda pendiente de completar.
- Dictado web continuo, con botones Finalizar dictado y Continuar dictado; los resultados finales de varios segmentos se concatenan. No se reinicia el micrófono automáticamente. El navegador aún puede detenerlo; no se garantiza escucha ilimitada. Ver https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition y https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/stop . Android nativo conserva su comportamiento.
- Caché PWA kodama-v13. Sin dependencias nuevas, escrituras, cambios de Supabase ni laboratorio XState.

Verificar la suite de regresión de voz y CI y publicación antes de probar en navegador. La precisión de la transcripción, pausa del micrófono, compatibilidad real y alumnos reales deben validarse en el equipo del propietario. No se guarda el contenido privado de las frases en documentación pública.
