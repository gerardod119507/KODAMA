# Laboratorio conversacional XState — 2026-12-03

Prototipo aislado en la rama `experimento/voz-conversacional-xstate`. No modifica `js/voz.js`, producción, APK, Supabase ni el pipeline de Pages. Solo usa cuatro alumnos sintéticos y un adaptador de agenda ficticio que carece de funciones de escritura. No es una migración a producción.

## Selección verificada
- XState **5.33.4**, licencia MIT, versión v5 estable. Fuente: https://www.npmjs.com/package/xstate y https://github.com/statelyai/xstate . API v5: https://stately.ai/docs/xstate/v5/quick-start . Usamos realmente createMachine, createActor, assign y fromPromise del paquete npm. No se necesita Stately Studio, ni servicio IA de pago.
- HassIL: https://github.com/OHF-Voice/hassil (Apache-2.0, Python >=3.9). Se adopta el patrón de plantillas declarativas y se escriben expresiones originales; no se instala HassIL, no se copia su código o corpus.
- NLP.js: https://github.com/axa-group/nlp.js (MIT). Módulos españoles documentados; https://www.npmjs.com/package/@nlpjs/lang-es muestra 5.0.0-alpha.5 y una versión estable 4.26.1 anterior. Se difiere su instalación: hace falta comprobar versión de todos los módulos, compatibilidad con browser, tamaño, precisión en corpus independiente y rechazo de órdenes desconocidas. No usar el clasificador como autoridad para guardar.

## Seis capas
1. Reconocimiento: reutiliza KodamaVoz.dictar, o texto manual.
2. Interpretación: gramática de control propia, más el intérprete vigente de una y varias clases.
3. Conversación: actor XState con estados esperando, escuchando, procesando, aclaracion, revision, confirmado, hablando y error; reinicio cancela operaciones pendientes.
4. Decisión: valida identificadores, fechas y rangos completos y consulta cruces; nunca confirma si hay incertidumbre.
5. Acciones: adaptador con solo listarAlumnos y listarBloquesDia sintéticos; confirmar solo una simulación.
6. Respuesta: texto y lectura opcional con SpeechSynthesis si hay una voz local de español. No inicia escucha durante la lectura.

## Cómo probar
Desde esta carpeta, Node 22 y npm:
```sh
npm install --package-lock-only --ignore-scripts --no-audit --no-fund
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run build
python3 -m http.server 8765 --directory dist
```
Abrir http://localhost:8765. Para dictar, el navegador debe permitir micrófono; no usar nombres reales, pues el reconocimiento puede enviar audio al proveedor. El paquete final no usa CDN de ejecución. Se copia la licencia de XState. CI genera el lockfile y mide tamaño de la distribución UMD; antes de integrar en main, revisar y versionar el lockfile obtenido y auditar dependencias.

## Alcance y puertas de calidad
El laboratorio prueba el flujo con alumnos ficticios. Las pruebas automáticas simulan micrófono/TTS y agenda; no comprueban hardware. El entorno de edición no pudo acceder al registro npm (DNS EAI_AGAIN), por lo que la instalación real se delega al workflow de esta rama. No se declaran pruebas aprobadas hasta observar el resultado. Debe compararse con el intérprete actual, probar en navegador y validar privacidad, latencia, regresiones y tamaño antes de integrar la UI de producción. El piloto pide rangos completos para confirmar y no habilita pagos, creación de alumnos ni escrituras. Las reglas lingüísticas siguen siendo acotadas.