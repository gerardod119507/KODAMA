# Contrato v2 del laboratorio conversacional

La proyección pública conserva `Entrada`, `Interpretacion`, `EstadoLenguaje`,
`ClasePropuesta` y `Pendiente` de [CONTRATO.md](../CONTRATO.md).
`interpretar` es asíncrono y la intención de una orden nueva se llama
`agendar`. El borrador es opaco para el actor y se guarda solo en memoria.

```ts
clasificar(texto: string): Promise<{
  intencion: string; confianza: number;
  alternativas: {intencion: string; confianza: number}[]
}>
extraerTiempos(texto: string, ctx: {ahora: Date; zona: 'America/La_Paz'}): Tiempo[]
type Tiempo = {
  tipo: 'fecha'|'hora'|'rango'|'duracion'|'recurrencia';
  texto: string; posicion: [number, number];
  fecha?: string; inicio?: string; fin?: string; minutos?: number; regla?: string;
  pendiente?: 'ampm'|'hoy_o_proxima'|'pasada'|'fin_recurrencia'
}
expandirRecurrencia(regla: string, ctx: {ahora: Date; zona: 'America/La_Paz'}): {fecha: string}[]
buscarAlumnos(texto: string, catalogo: {id: string; nombre: string}[]): Mencion[]
type Mencion = {
  texto: string; posicion: [number, number]; exacto: boolean;
  candidatos: {id: string; nombre: string; puntaje: number}[]; colectivo?: boolean
}
asociar(args: {
  menciones: Mencion[]; tiempos: Tiempo[]; cantidad: number|null; previo: object|null
}): {clases: ClasePropuesta[]; pendientes: Pendiente[]}
crearLenguaje({catalogo}).interpretar(entrada, estadoAnterior): Promise<Interpretacion>
```

Las posiciones son índices UTF-16 de inicio inclusivo y fin exclusivo sobre el
texto recibido. Las horas resueltas usan HH:mm y las fechas YYYY-MM-DD. Una
hora ambigua conserva los minutos y la hora literal en
`relojInicio?: {hora:number; minuto:number}` o `relojFin?: {hora:number;
minuto:number}`, sin fijar el valor ambiguo. Un posible día homónimo conserva
en `fecha` la fecha local de hoy como opción, que C deja pendiente.
`problema?: string` puede acompañar una extracción inválida o fuera del límite.
La recurrencia conserva la especificación original en `texto`; la regla se
intercambia como cadena opaca. `expansion?: {fecha:string}[]` enriquece una
recurrencia al entrar a asociación. Si la expansión supera el límite o es
inválida, B devuelve un error con un código estable y D lo convierte en
pendiente de recurrencia.

El contexto opcional de C puede contener `texto` de la orden actual y
`clase` anterior cuando se trata de agregar al borrador. C devuelve filas con
IDs provisionales y puede conservar `relojInicio`, `relojFin` y
`textoAlumno` para que D complete aclaraciones. D conserva los IDs públicos,
asigna claseId a los pendientes y valida exclusivamente a través del actor.
Los pendientes específicos usan `alumnoId`, `fecha`, `inicio`, `fin`,
`ampm`, `hoy_o_proxima`, `recurrencia`, `asociacion`, `cantidad` o
`grupo`. El orden de la lista determina cuál se pregunta primero.

Para medir las dependencias, `crearLenguaje({catalogo, opciones})` propaga
`opciones` a los módulos que ofrecen variantes. `{nlp:false}` ejecuta solo
las reglas deterministas, `{chrono:false}` desactiva Chrono, y `{rrule:false}`
usa una expansión semanal determinista equivalente. Si se prueba Recognizers,
`{recognizers:true}` habilita el candidato durante el ensayo.
Cada variante procesa exactamente el mismo corpus congelado. Los módulos de
aplicación y sus pruebas unitarias no importan el corpus de evaluación.

Los turnos de control, los permisos y la agenda solo los maneja el actor
XState. La única confirmación posible es simulada. El bundle expone
`KodamaLenguajeV2`; no incorpora el parser legado.
