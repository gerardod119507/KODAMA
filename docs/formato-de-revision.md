# Formato único de revisión

Lo usan Claude, Codex y Gemini cada vez que revisan un PR, una investigación o un
documento. Al usar todos el mismo formato, se puede comparar quién encuentra qué.

## Reglas para quien revisa

1. **Revisa el cambio, no la descripción.** Lee primero los archivos cambiados. La
   descripción del PR puede estar escrita para convencer; no la tomes como prueba. Al
   final, lee la descripción y señala si dice algo que el código no hace.
2. **Cada problema lleva evidencia:** archivo y línea (`ruta/archivo.js:42`) o el enlace
   y la frase exacta de la fuente. Sin evidencia, no es un problema: es una duda.
3. **No mezcles lo grave con lo estético.** Usa las etiquetas de abajo.
4. **Di cuánto confías** en tu veredicto. No inventes; si no pudiste comprobar algo,
   escribe "NO VERIFICADO".
5. **Revisa por tu cuenta.** Si otro agente ya revisó, no leas su revisión hasta
   terminar la tuya.
6. **Nunca apruebes tu propio trabajo.** Tu veredicto es una recomendación. Quién une cada PR depende de su nivel de riesgo (AGENTS.md, sección 5).

## Etiquetas de gravedad

| Etiqueta | Significa | ¿Bloquea? |
|---|---|---|
| **DEBE** | Error, riesgo de seguridad o algo que no cumple la tarea | Sí |
| **CONVIENE** | Mejora importante, pero puede ir en otro PR | No |
| **DETALLE** | Estilo, nombres, textos | No |
| **PREGUNTA** | Algo que no se entiende y hay que aclarar | Hasta que se responda |

## Plantilla (copiar y llenar)

```markdown
## Revisión

**Quién revisa:** [Claude / Codex / Gemini]
**Qué se revisó:** [enlace al PR o al documento]
**Nivel de riesgo:** [1 / 2 / 3]

### Veredicto
[APROBAR / PEDIR CAMBIOS / RECHAZAR] — [una frase con el motivo principal]

### Problemas
| # | Etiqueta | Qué pasa | Evidencia | Sugerencia |
|---|---|---|---|---|
| 1 | DEBE | [descripción corta] | `ruta/archivo:línea` | [cómo arreglarlo] |
| 2 | DETALLE | ... | ... | ... |

(Si no hay problemas, escribe "Ninguno encontrado" y qué revisaste.)

### Qué se comprobó
- [ ] Se leyeron todos los archivos cambiados
- [ ] Se corrió la prueba de la tarea: [resultado]
- [ ] Se cumplen los criterios de aceptación de la tarea
- [ ] No hay contraseñas, claves ni tokens en el cambio
- [ ] No se tocaron archivos o tablas prohibidos en AGENTS.md

### Confianza
[ALTA / MEDIA / BAJA] — [por qué; qué no se pudo comprobar]
```

## Cuando dos revisores no están de acuerdo

No se resuelve con un debate largo entre agentes (eso tiende a un falso acuerdo). Cada
revisor responde una sola vez con una de estas marcas:

- **DESACUERDO-EVIDENCIA:** "No estoy de acuerdo y esta es la prueba" + archivo y línea
  exactos, o el resultado de una prueba.
- **DESACUERDO-DUDA:** "Me preocupa, pero no tengo prueba" + qué habría que comprobar.

El dueño decide con esa información. Si nadie trae evidencia, gana la opción más segura.

## Niveles de confianza

- **ALTA:** se comprobó directamente (se corrió la prueba, se leyó el código o la fuente).
- **MEDIA:** hay una sola fuente o se comprobó solo una parte.
- **BAJA:** es una deducción sin comprobar.
