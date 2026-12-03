# KODAMA — Orquestación de cuatro agentes para el laboratorio conversacional

## 1. Instrucción principal para Codex

Actúa como **orquestador técnico de cuatro agentes de desarrollo**. Lee este documento completo y ejecútalo, no te limites a explicar cómo lo harías ni a devolver otros cuatro prompts.

Tu objetivo es integrar y desplegar un laboratorio conversacional funcional dentro de Kodama, accesible desde su configuración web, como alternativa al intérprete de voz actual. Aprovecha el trabajo existente y ejecuta las tareas independientes en paralelo cuando el entorno lo permita.

Utiliza las capacidades reales de subagentes de Codex, si están habilitadas, y asigna a cada agente su responsabilidad y espacio de trabajo. Si no están disponibles, ejecuta las cuatro responsabilidades de forma coordinada en la sesión actual; no simules que existen agentes independientes ni afirmes que trabajan en segundo plano si no es cierto. No es necesario crear cuatro chats manualmente si el entorno permite delegar.

No solicites aprobación para cada decisión técnica ordinaria: el objetivo es avanzar hasta una versión comprobada y desplegada. Respeta las autorizaciones del entorno, las protecciones de GitHub y cualquier instrucción del repositorio. Si una operación está bloqueada, registra el impedimento y completa las tareas que sí puedas ejecutar.

## 2. Repositorio y punto de partida

- Repositorio: https://github.com/gerardod119507/KODAMA
- Aplicación web: https://gerardod119507.github.io/KODAMA/
- Rama de producción: `main`.
- Laboratorio existente: `experimento/voz-conversacional-xstate`.
- Código del laboratorio: `experiments/voz-conversacional/` en dicha rama.
- Intérprete actual: `js/voz.js`.
- Historial: `docs/historial-voz/README.md` y los documentos fechados de esa carpeta.

Referencias conocidas de la conversación anterior (no asumir que siguen siendo HEAD):

- Laboratorio inicial: commit `bab9ecbb03a3d6a476d129387c342248cda9a05b`. Su workflow de laboratorio terminó exitosamente: https://github.com/gerardod119507/KODAMA/actions/runs/47041898693
- Última corrección web conocida: commit `68ed2e7b1c8914edf666de1bcf48108a2aff0144`. Sus pruebas y publicación terminaron correctamente: https://github.com/gerardod119507/KODAMA/actions/runs/47048145488
- En esa última corrección se reportaron 109 comprobaciones de voz superadas en un entorno simulado. Comprueba el número y el estado actuales con el runner real de Node; no reutilices ese número como resultado de una ejecución nueva.

Antes de modificar archivos, inspecciona el estado real de Git, las diferencias entre las ramas, `README.md`, `CLAUDE.md`, cualquier `AGENTS.md` aplicable, los workflows, las acciones del backend, la configuración web, el service worker y las pruebas. Identifica cambios concurrentes. Conserva todo lo que el propietario u otros agentes hayan añadido.

**No fusiones directamente la rama antigua del laboratorio sobre main.** Recupera sus módulos útiles sobre una base actualizada de `main` y adapta sus contratos a la versión vigente del intérprete. Evita reintroducir errores corregidos posteriormente.

## 3. Objetivo funcional y arquitectura

El laboratorio debe ofrecer esta cadena de procesamiento, con límites claros entre componentes:

```text
Voz o texto
    ↓
Reconocimiento de voz
    ↓
Interpretación del lenguaje
    ↓
Motor conversacional y contexto
    ↓
Motor de decisiones y validaciones
    ↓
Acciones autorizadas de Kodama
    ↓
Respuesta visual y hablada
```

Debe permitir iniciar una conversación, programar varias clases en una sola instrucción, identificar alumnos existentes, interpretar fechas y horas mencionadas en distinto orden, completar datos mediante preguntas, corregir una clase sin perder el resto, consultar disponibilidad y revisar una propuesta antes de confirmar una **simulación**.

El intérprete vigente debe seguir disponible y funcionando de manera independiente. El laboratorio es una segunda opción, no una sustitución obligatoria.

### Restricciones no negociables

- Mantener una aplicación web ligera. No introducir un LLM, APIs generativas de pago, servicios nuevos obligatorios, servidores adicionales ni costos por tokens.
- Priorizar la web y conservar el funcionamiento nativo de Android. No cambiar la APK, sus permisos ni su configuración nativa en este encargo.
- Conservar todas las mejoras anteriores: lotes, nombres compuestos, listas en orden libre, duración, recurrencias, correcciones, aclaraciones y dictado continuo.
- Reutilizar las acciones y reglas de negocio existentes. No generar SQL ni ejecutar texto dictado como código.
- Solo lecturas autenticadas de alumnos y agenda. No crear, modificar, borrar ni registrar clases, pagos o alumnos reales por voz. No modificar Supabase, migraciones, RLS, credenciales ni permisos.
- No guardar audio, transcripciones privadas, datos reales de estudiantes o pagos en GitHub, logs de CI, fixtures, archivos de prueba o documentación pública. Utilizar datos sintéticos.
- No prometer reconocimiento de voz totalmente offline: Web Speech API puede utilizar servicios del navegador. No descargar modelos de voz pesados en esta fase.
- No incorporar dependencias indiscriminadamente. Cada incorporación requiere justificación, licencia, versión fijada, revisión de dependencias transitivas y pruebas reales.

## 4. Organización y coordinación

El orquestador debe establecer primero un contrato común breve, versionado en el repositorio, y repartir las tareas. Usa cuatro ramas o worktrees independientes, con nombres como los siguientes, adaptándolos si ya existen:

| Agente | Rama sugerida | Área exclusiva |
|---|---|---|
| 1 | `codex/voz-lenguaje` | Gramática, entidades e interpretación |
| 2 | `codex/voz-conversacion` | Máquina de estados y contexto |
| 3 | `codex/voz-decisiones` | Validaciones y adaptadores de lectura |
| 4 | `codex/voz-integracion` | Interfaz, voz, empaquetado, integración y despliegue |

Los agentes 1, 2 y 3 pueden comenzar en paralelo una vez fijado el contrato. El agente 4 puede preparar la interfaz, la comparación y el empaquetado mientras los otros trabajan, usando adaptadores sintéticos. Integrará los módulos cuando estén verificados.

Establece directorios exclusivos dentro de `experiments/voz-conversacional/` o una ubicación equivalente compatible con el empaquetado real. No hagas que varios agentes editen simultáneamente `js/voz.js`, `config.html`, archivos de dependencias, workflows o `sw.js`. Los archivos compartidos quedan a cargo del agente 4, coordinado por el orquestador. No dupliques motores ni dependencias por agente.

Cada agente debe entregar un commit identificable, pruebas, un resumen de cambios, limitaciones y una lista de archivos modificados. El orquestador revisará cada entrega y resolverá incompatibilidades antes de autorizar la integración. Evitar `force push`, reescritura del historial y sobrescritura de trabajo ajeno.

### Contrato técnico común

Define y documenta las interfaces antes de programar. El siguiente esquema es la referencia semántica; adapta los nombres exactos al código existente, sin crear dos contratos incompatibles:

```ts
// Tipos conceptuales. Pueden implementarse con JavaScript + JSDoc.
type Entrada = {
  texto: string;
  origen: 'voz' | 'texto';
  ahora: Date;
  zonaHoraria: 'America/La_Paz';
};

type ClasePropuesta = {
  idLocal: string;        // Estable durante correcciones del borrador.
  alumnoId: string | null;
  alumno: string | null;  // Nombre canónico tras resolución.
  fecha: string | null;   // YYYY-MM-DD.
  inicio: string | null;  // HH:mm, 24 horas.
  fin: string | null;
  duracionMin: number | null;
  candidatos: Array<{ id: string; nombre: string }>;
};

type Interpretacion = {
  intencion: string;
  clases: ClasePropuesta[];
  pendientes: Array<{ campo: string; claseId?: string; motivo: string }>;
  avisos: string[];
};

type Decision = {
  estado: 'pendiente' | 'valido' | 'conflicto' | 'no_verificado';
  conflictos: string[];
  avisos: string[];
};
```

El contrato debe preservar el orden hablado, distinguir datos explícitos de inferencias, mantener alternativas de identidad sin seleccionar automáticamente una aproximación y permitir referirse a una clase por su identificador local, posición o día. La capa de interpretación no tiene permisos de escritura ni conoce credenciales. El controlador conversacional no decide si una clase está realmente disponible. La capa de decisión no inventa datos faltantes. El adaptador de acciones expone únicamente operaciones permitidas. El orquestador designa un único punto de adaptación entre el formato actual de `KodamaVoz.crearInterprete()` y el contrato nuevo.

## 5. Agente 1 — Interpretación del lenguaje

**Misión:** mejorar la flexibilidad lingüística en español boliviano sin perder el comportamiento existente.

### Repositorios de referencia

- HassIL: https://github.com/OHF-Voice/hassil
- Corpus de intenciones multilingües: https://github.com/OHF-Voice/intents
- NLP.js: https://github.com/axa-group/nlp.js

HassIL es una implementación Python con licencia Apache-2.0. Aprovecha su enfoque de gramáticas declarativas, alternativas, entidades y contexto; no introduzcas Python ni un servidor en la PWA. Escribe gramáticas propias adaptadas a Kodama. Si reutilizas código externo, verifica la licencia y conserva atribuciones.

NLP.js es un candidato para clasificación de intenciones en español. Verifica una versión estable y compatible con navegador. Realiza un ensayo separado usando un corpus de entrenamiento y otro de evaluación independiente. Compara precisión, rechazo de instrucciones desconocidas, tamaño comprimido, tiempo de carga y latencia contra las reglas actuales. Incorpóralo al laboratorio solo si aporta una mejora real y cumple las restricciones. Si no, conserva el motor determinista y documenta los resultados. No entrenes con datos reales del propietario.

### Tareas

- Reutilizar y modularizar progresivamente el intérprete actual, no desecharlo ni crear una copia divergente difícil de mantener.
- Separar normalización, intención, detección de entidades, asociación de alumnos/fechas/horarios y elaboración de un borrador estructurado.
- Reconocer variantes como «programa una clase», «necesito que agendes», «ponme», «también para» y otras formas naturales. El singular no debe limitar el número de clases si el contenido indica varias.
- Permitir las seis permutaciones de listas de alumnos, fechas y horarios, así como instrucciones intercaladas por alumno. Mantener la correspondencia por posición cuando es inequívoca.
- Diferenciar nombres compuestos de listas de nombres sin comas. Utilizar coincidencias exactas, fonéticas y aproximadas contra el catálogo autorizado. Si hay incertidumbre, mostrar candidatos por alumno, nunca inventar una identidad.
- Diferenciar horas de inicio, rangos y duraciones: «a las tres de la tarde dos horas» significa 15:00–17:00, no dos clases.
- Admitir períodos compartidos, «siguiente semana», recurrencias, excepciones y cambios de fechas sin alterar los demás elementos del borrador. Preservar el sentido de las alternativas expresadas con «o».
- Detectar frases truncadas o cantidades incompatibles. No multiplicar listas por producto cartesiano salvo que el usuario lo solicite inequívocamente.
- Entregar pruebas de regresión y un corpus sintético ampliable. Mantener límites razonables de entrada, expansión y complejidad; evitar búsquedas factoriales y expresiones regulares susceptibles a tiempos excesivos.

## 6. Agente 2 — Motor conversacional

**Misión:** convertir la interpretación en un diálogo coherente que mantenga contexto, formule preguntas y acepte correcciones.

Usa el laboratorio XState ya existente. Repositorio: https://github.com/statelyai/xstate. Documentación: https://stately.ai/docs. El prototipo anterior usaba XState `5.33.4` y pasó CI; verifica la disponibilidad y licencia de esa versión, conserva la versión estable probada salvo motivo documentado para cambiarla y fija la integridad mediante lockfile.

### Tareas

- Recuperar y adaptar el actor existente, usando APIs reales de XState v5 (`createMachine`, `createActor`, `assign`, `fromPromise`, etc.). No requiere Stately Studio.
- Gestionar estados de espera, escucha, procesamiento, aclaración, revisión, confirmación de simulación, respuesta hablada, cancelación y error.
- Mantener un borrador con identificadores estables y los datos ya comprendidos; permitir respuestas como «sí», «la segunda», «todos de la tarde», «una hora cada uno», «mejor el martes», «quita la última» y «agrega otra».
- Distinguir una orden nueva de la continuación de una anterior. No sobrescribir un borrador válido por una frase desconocida o una operación cancelada.
- Formular preguntas concretas y breves, preferiblemente una aclaración relevante por turno. Evitar repetir todas las dudas cuando ya se resolvieron.
- Invalidar resultados asíncronos atrasados tras reiniciar, cambiar de cuenta o salir de la página. Separar el estado de escucha y síntesis de voz para evitar que Kodama se escuche a sí mismo.
- No persistir conversaciones ni preferencias privadas por defecto. No afirmar que el sistema aprende automáticamente; los sinónimos y reglas deberán ser versionados o configurados explícitamente.
- Probar transiciones, cancelaciones, estados inválidos, errores de adaptadores y recuperación de contexto. La confirmación de simulación debe depender del resultado actualizado del agente 3.

## 7. Agente 3 — Motor de decisiones y acciones de Kodama

**Misión:** que una instrucción entendida se convierta en una propuesta válida, verificable y segura.

### Tareas

- Inspeccionar los contratos reales de las acciones existentes, particularmente `listarAlumnos`, `listarBloquesDia` y `listarBloquesRango` si está disponible. No asumir sus formatos de respuesta, nombres de campos ni reglas de paginación.
- Construir dos adaptadores intercambiables: catálogo/agenda sintéticos para pruebas y catálogo/agenda autenticados de solo lectura para la aplicación. Reutilizar `KodamaApi` y las sesiones vigentes. No entregar al intérprete claves privadas ni respuestas innecesarias de Supabase.
- Validar identidad activa, fechas, zona horaria, inicio/fin, duración, límites, recurrencias y solapamientos internos y con la agenda real. Verificar estados de cancelación, archivo y cobertura de consultas. Si una consulta falla o no es completa, devolver `no_verificado` y bloquear confirmación.
- Distinguir clases individuales simultáneas de una posible intención grupal. Preguntar qué se desea y comprobar si existe un modelo grupal real. No habilitar grupos ni ignorar cruces por simple inferencia.
- Revalidar el borrador al confirmar; la confirmación solo acepta una propuesta de simulación y no modifica datos. No introducir rutas que llamen a `crearBloque`, `crearPago`, `crearAlumno` u otras mutaciones.
- Evitar duplicar consultas innecesarias. Usar rangos o lotes cuando el contrato real los soporte; mantener límites y no almacenar datos en cachés persistentes sin necesidad. Aislar sesiones y manejar concurrencia.
- Preparar una interfaz extensible para futuras acciones de consulta de agenda, alumnos, saldos e informes, sin habilitar dominios adicionales no comprobados ni escrituras financieras.
- Probar con mocks: agenda ocupada, clases adyacentes, alumno archivado, catálogo cambiado, sesión vencida, datos incorrectos, paginación, error de red y reconfirmación. Verificar explícitamente que ninguna acción de escritura sea invocada.

## 8. Agente 4 — Interfaz, reconocimiento, integración y despliegue

**Misión:** entregar el laboratorio utilizable dentro de la web de Kodama y comparar su funcionamiento con el intérprete actual.

### Tareas

- Añadir una opción claramente identificada en Configuración: **Laboratorio conversacional (experimental)**, sin quitar, renombrar ni reemplazar el intérprete actual.
- Mantener la estética y los patrones de interfaz de Kodama. Permitir elegir el intérprete actual o experimental y utilizar las mismas frases para compararlos. La comparación no debe activar dos micrófonos ni duplicar acciones de backend.
- Reutilizar Web Speech API y las mejoras de dictado continuo, finalizar, continuar y cancelar. Mostrar el texto reconocido editable, permitir instrucciones largas y conservar segmentos si el navegador termina la escucha. No reiniciar automáticamente el micrófono sin autorización del usuario.
- Añadir respuestas visuales legibles y lectura opcional mediante `SpeechSynthesis`; preferir una voz local en español si está disponible. Si no existe, conservar la respuesta textual. No contratar TTS externo ni afirmar que todos los dispositivos tienen voces locales.
- Mostrar el estado conversacional, las clases propuestas, los candidatos de alumno, los conflictos y la pregunta pendiente. Diferenciar con claridad una propuesta, una confirmación simulada y una acción real (esta última no está habilitada).
- Integrar los tres módulos siguiendo el contrato común. Revisar la rama del laboratorio inicial y reutilizar su empaquetado donde corresponda. No distribuir `node_modules`, archivos de desarrollo ni datos de prueba innecesarios en producción.
- Generar y versionar un lockfile reproducible, empaquetar dependencias localmente, incluir licencias y evitar CDN de ejecución. Inspeccionar el tamaño real del paquete y registrar su incremento comprimido.
- Adaptar los workflows y el service worker para que la versión publicada incluya los recursos del laboratorio y no sirva archivos obsoletos. Mantener el pipeline Android y los reintentos de Pages existentes salvo una necesidad concreta y comprobada.
- Ejecutar pruebas unitarias y de integración reales, y pruebas de navegador con herramientas disponibles. Si no se dispone de un micrófono físico, usar un adaptador simulado y declarar esa limitación. Probar cambio de modo, nueva conversación, dictado, correcciones, sesión y respuesta hablada.
- Una vez superadas las puertas de calidad y revisados los commits por el orquestador, integrar en `main` de forma no destructiva, iniciar el despliegue web existente y verificar las conclusiones reales de GitHub Actions y GitHub Pages. Si las políticas requieren una PR, utilizarla. No afirmar que se desplegó basándose únicamente en un push o un workflow en cola.

## 9. Pruebas de aceptación compartidas

Usa nombres enteramente ficticios, incluyendo homónimos, nombres compuestos, nombres de una sola palabra y apellidos similares. Prueba estas estructuras con una fecha de referencia fija para comprobar resultados reproducibles:

| Instrucción de ejemplo | Comportamiento esperado |
|---|---|
| «Programa una clase para Mateo, Elena y Nicolás el sábado, domingo y lunes a las tres, cuatro y cinco de la tarde» | Tres clases asociadas por posición, con duración pendiente. |
| «Programa una clase para Mateo para mañana a las tres de la tarde, también para Nicolás el domingo a las cuatro y para Elena el lunes a las diez de la mañana» | Tres propuestas intercaladas, conservando alumnos, fechas y horas. |
| «Crea una clase para Mateo Campos Elena Rojas y Nicolás Flores el lunes martes y miércoles de la siguiente semana, a todos de tres a cuatro» | Separar nombres, asociar días y aclarar AM/PM de todo el rango. |
| «Agenda tres clases para mañana, sábado y viernes, con Mateo, Elena y Nicolás, a las tres, cuatro y cinco» | Conservar el orden hablado; no ordenar fechas antes de asociarlas. |
| «Todas de la tarde. Todas de una hora» | Completar campos sin perder nombres ni fechas. |
| «Programa una clase para Daniel Campos el miércoles a las tres de la tarde dos horas y...» | Una clase 15:00–17:00; advertir que la frase quedó incompleta, no inventar otra clase. |
| «Cambia la segunda a las seis de la tarde» | Modificar solo esa clase; preservar su duración conocida. |
| «Crea una clase para Mateo y Elena el viernes a las tres de la tarde» | Preguntar si es grupal o individual; no confirmar solapamientos automáticamente. |
| Dos alumnos homónimos y «sí» | No elegir entre candidatos ambiguos. |
| Tres alumnos, dos días y tres horarios | Pedir aclaración si no existe una asociación inequívoca. |
| «Cada lunes y miércoles durante cinco semanas» | Expandir diez ocurrencias si los demás datos están completos. |
| «A las diez o a las cuatro» | Tratar como alternativas, no como dos reservas. |
| «Confirma todas» con conflicto o fallo de agenda | No confirmar la simulación. |
| «Confirma todas» con propuesta válida | Confirmación exclusivamente simulada, sin escrituras. |
| «Cancela todo» durante una operación asíncrona | Limpiar el borrador e ignorar resultados tardíos. |

Añade casos con pausas, sin puntuación, nombres erróneos, horas coloquiales, cambios de orden y lotes de 1, 5, 10, 15, 20 y hasta el límite actual de 100 clases. Conserva las pruebas históricas y sus contratos. No debilites una prueba para ocultar una regresión.

## 10. Puertas de calidad y publicación

El orquestador debe exigir evidencia de lo siguiente antes de desplegar:

1. El intérprete actual conserva todas sus funcionalidades y pruebas. El laboratorio funciona de manera independiente.
2. Las dependencias nuevas se instalaron realmente mediante un lockfile revisado; las bibliotecas no usadas no se incorporaron a producción. Las licencias están conservadas.
3. `npm test` y los comandos propios del laboratorio se ejecutaron con resultados reales. Verificar sintaxis, integración, empaquetado y recursos publicados. No usar solo una emulación parcial de Node para declarar aprobada la suite completa.
4. No hay escrituras reales, cambios de permisos, secretos nuevos, filtraciones ni datos privados en los diffs. El laboratorio bloquea confirmaciones cuando faltan datos o la agenda no pudo verificarse.
5. Medir tamaño comprimido, latencia de interpretación y, si es posible, memoria y carga. Como objetivo inicial, procurar menos de 150 ms p95 de procesamiento local en casos normales y un incremento de hasta 100 KB gzip para las dependencias del motor, excluyendo ASR y red. Son objetivos, no resultados; justificar desviaciones y no sacrificar corrección por cumplirlos.
6. Verificar que el empaquetado web incluye todos los recursos y que el service worker se actualiza correctamente. Probar la ruta publicada y los controles principales sin utilizar registros reales de estudiantes en la automatización.
7. Mantener el laboratorio experimental y reversible: debe poder desactivarse o retirarse sin afectar el intérprete actual. Registrar un procedimiento de rollback limitado a los cambios propios, sin revertir trabajo ajeno.

Si falla una prueba, corrige la causa y vuelve a ejecutar las comprobaciones pertinentes. No publiques una versión conocida como defectuosa. Si no puedes verificar la publicación dentro de la sesión, deja los commits y los enlaces de CI disponibles y comunica el estado exacto, sin prometer trabajos futuros.

## 11. Historial y entregables

Actualiza `docs/historial-voz/README.md` y crea un registro fechado con la fecha real en Bolivia (`America/La_Paz`). Conserva los documentos anteriores; no reescribas la historia para ocultar intentos fallidos.

Documenta:

- Contrato compartido, módulos y responsabilidades de los cuatro agentes.
- Dependencias y repositorios utilizados realmente, versiones, licencias, referencias e ideas adaptadas. Distingue entre dependencia instalada, inspiración arquitectónica y candidato descartado o pendiente.
- Comparación del laboratorio con el intérprete actual, mediciones reales y problemas encontrados.
- Pruebas ejecutadas, resultados, limitaciones de hardware y tareas pendientes.
- Ramas, commits, PR, ejecución de CI, estado del despliegue y procedimiento de reversión.
- Cómo acceder al laboratorio y ejemplos sintéticos de instrucciones que el propietario puede probar.

El informe final debe ser breve y mostrar, por agente, qué entregó; qué librerías se incorporaron efectivamente; qué pruebas pasaron o fallaron; si la publicación está verificada; y el enlace de la aplicación. Declara expresamente cualquier impedimento y decisión importante tomada sin indicación específica del propietario.

## 12. Orden de ejecución

**Empieza ahora.** Comprueba el repositorio, establece el contrato común, coordina los cuatro agentes, ejecuta las tareas, integra únicamente las entregas verificadas, ejecuta las pruebas completas, documenta y despliega el laboratorio web cuando se cumplan las puertas de calidad.

El propietario quiere un laboratorio operativo lo antes posible, no una nueva planificación indefinida. Prioriza una entrega funcional, modular, ligera y segura, aprovechando el trabajo existente. No añadas funcionalidades ajenas al objetivo ni habilites escrituras reales. No afirmes que un agente, biblioteca, prueba o despliegue se ejecutó sin evidencia.
