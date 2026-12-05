# Contrato v1 del laboratorio conversacional (secuencial)

> **Retirado (5 de diciembre de 2026, ronda 3, checkpoint 4):** el adaptador v1 (`lenguaje.cjs`, `gramatica.cjs`) y el intérprete de `js/voz.js` ya no existen. El laboratorio usa solo `v2/lenguaje.cjs` (Etiquetador + Fuse.js). Este contrato queda como historia; ver `docs/historial-voz/2026-12-05-ronda3-checkpoint4.md`.

Fecha: 2026-12-03, Bolivia. Base funcional: `5d4abda95fb95319799aebe398980594869da6de`. Orden: **1 lenguaje → 2 conversación → 3 decisiones → 4 integración/publicación**. No combinar ramas antiguas sobre main. Este documento y `lenguaje.cjs` definen un único adaptador del intérprete vigente; no se modifica `js/voz.js`. Cada fase debe partir del commit verificado de la anterior y dejar evidencia de sus pruebas; ninguna fase posterior comienza si hay regresiones sin resolver.

## Interfaces

La fase 1 exporta `KodamaLenguaje.crearLenguaje({parser: KodamaVoz, catalogo})` (CommonJS en Node y global en navegador). El catálogo es una instantánea de alumnos autorizados, únicamente `{id: string, nombre: string}`; se normaliza y recrea el motor al cambiar la sesión. El actor de fase 2 es dueño de su estado en RAM y de los eventos; no persistir el estado privado, no registrarlo en CI y no compartirlo entre usuarios. El adaptador no accede a la red.

```ts
type Entrada = {texto:string; origen:'voz'|'texto'; ahora:Date; zonaHoraria:'America/La_Paz'};
type Campo = 'alumnoId'|'fecha'|'inicio'|'fin'|'duracionMin';
type ClasePropuesta = {
  idLocal:string; alumnoId:string|null; alumno:string|null; fecha:string|null;
  inicio:string|null; fin:string|null; duracionMin:number|null;
  candidatos:Array<{id:string;nombre:string}>;
  procedencia:Record<Campo,'no_expuesta'|'pendiente'|'derivada'>;
  detalle:{horaPendiente:boolean;rangoPendiente:boolean;problema:string|null}
};
type Pendiente = {campo:string;claseId?:string;motivo:string};
type EstadoLenguaje = {version:1;borrador:unknown;ids:string[];secuencia:number;completo:boolean;respuesta:string};
type Interpretacion = {
  version:1;intencion:string;clases:ClasePropuesta[];pendientes:Pendiente[];
  avisos:string[];listoParaValidar:boolean;respuestaOrientativa:string;estado:EstadoLenguaje|null
};
// interpretar(entrada: Entrada, estadoAnterior: EstadoLenguaje|null): Interpretacion
type Decision = {
  estado:'pendiente'|'valido'|'conflicto'|'no_verificado';
  conflictos:string[];avisos:string[]
};
```

- `interpretar` es síncrona, sin efectos de escritura. `estado` contiene la forma opaca del parser legado; úsalo exclusivamente para el siguiente turno de la misma sesión; **no** enviar al backend. No mutar el estado anterior ni interpretar su texto como código.
- `clases` es la proyección pública al actor y al validador; el orden hablado no se ordena para asociar listas. Las recurrencias conservan el orden cronológico de expansión del parser legado. Los IDs son estables en aclaraciones y correcciones posicionales, y al quitar/agregar cuando la identidad se puede demostrar. Si una transformación no permite conservar los IDs, devuelve `asociacion_ambigua` y mantiene el borrador.
- `procedencia` no finge certeza: el parser legado no expone posiciones ni evidencia por entidad. Se declara `no_expuesta` para datos presentes, `pendiente` si faltan y `derivada` para duración calculada de un rango. No rellenar silenciosamente AM/PM o identidades. Las opciones de identidad se ofrecen por fila y permanecen sin resolver hasta aclaración.
- `intencion`: agenda, agregar, corregir, retirar, aclarar, confirmar, cancelar, consultar, saludo, ayuda, despedida; o desconocida, fuera_de_alcance, alternativa, limite, entrada_invalida, error, asociacion_ambigua. Los estados de error, ambigüedad y rechazo no cambian el borrador. Alternativas con «o» piden repetir con una elección concreta en vez de expandirlas. Las consultas y controles no se envían al parser de agenda.
- `listoParaValidar` indica exclusivamente que el parser no reportó campos pendientes/dudas/cruces internos. No es disponibilidad de agenda ni confirmación. La intención `confirmar` jamás ejecuta una acción ni cambia a confirmado; fase 2 debe pedir a fase 3 validación actualizada. No usar el mensaje legado como autoridad para confirmar.
- Se fuerza la ruta de lotes para nuevas órdenes incluso de una clase para completar duraciones después. Se conserva la cantidad explícita de plural; «una clase» puede introducir un lote. El límite es 100 filas, 12.000 caracteres; expansión y coincidencia usan el parser existente. El catálogo no puede suministrar funciones ni credenciales.

## Handoff a los siguientes agentes

2. Recuperar el actor XState de `bab9ecbb03a3d6a476d129387c342248cda9a05b`, adaptar a `KodamaLenguaje` y reemplazar el despacho permisivo del prototipo. Mantener contexto de sesión, preguntas breves, IDs y confirmación solo simulada. Cancelar resultados asíncronos atrasados; proteger el estado anterior ante órdenes desconocidas. Si se refresca el catálogo, invalidar/reconciliar el borrador; no conservar identidades revocadas. No modificar la lógica de interpretación sin sus pruebas.

3. Implementar `validar({clases, pendientes, ahora, adaptador}): Promise<Decision>`; solo consultas autenticadas o sintéticas. Comprobar identidad activa, formatos, fechas/horas, rango, duración, límites, solapes y cobertura de agenda. Cualquier consulta incompleta/error implica `no_verificado`. Validación independiente y nueva al confirmar; sin mutaciones, grupos no autorizados ni acceso arbitrario a Supabase.

4. Integrar los módulos y empaquetado, configurar modo experimental independiente, mantener el intérprete actual. Gestionar Web Speech API, respuestas visuales/habladas, recursos PWA y sesión. Verificar CI y navegador, tamaño, licencias, latencia, ausencia de escrituras y rollback; solo entonces merge no destructivo y despliegue web.

## Dependencias y límites

HassIL: inspiración de plantillas declarativas (Apache-2.0; no se instaló ni copió código externo). Gramática propia reutiliza las categorías del prototipo. NLP.js: candidato no incorporado; falta ensayo comparativo con registro npm accesible, corpus separado, métricas y auditoría. XState: fase 2, no dependencia de esta entrega. Sin nuevas dependencias. El parser legado contiene reglas deterministas de nombres, asociación, fechas, horas y recurrencias; no es comprensión abierta. No se declara cobertura universal de español ni procedencia exacta. Mantener las regresiones anteriores y ampliar el corpus con casos sintéticos.

Las pruebas se ejecutan con el runner Node de la aplicación: `npm test`; nueva suite `node --test tests/voz-laboratorio-lenguaje.test.js`. No se requiere instalar paquetes. Se incluye una nueva suite sin modificar workflows compartidos. La ejecución real y el resultado de CI se anotan en el registro de entrega antes de avanzar.
