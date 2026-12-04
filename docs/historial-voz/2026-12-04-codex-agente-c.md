# 2026-12-04 — Agente C, alumnos y asociación del laboratorio v2

El agente C trabajó en el worktree de `codex/voz-v2-c`, creado desde el
commit `3832b87` de la fase 0. El alcance cubrió la búsqueda de alumnos y la
asociación de las propuestas. Las pruebas unitarias usan exclusivamente
nombres y horarios ficticios.

- Una coincidencia con el nombre completo identifica al alumno cuando es
  única. Nombres parciales, homónimos y variaciones fonéticas ofrecen hasta
  tres sugerencias ordenadas. La posición se conserva sobre el texto original.
- Los colectivos recuperan las menciones de la orden. Una hora compartida
  por alumnos distintos genera la pregunta sobre clase grupal.
- Las listas se asocian por orden. Las horas encadenadas pueden conservar el
  día. La duración y el horario anterior se heredan al pedir la misma hora
  o indicar una continuación equivalente. Si falta evidencia temporal, la
  fila conserva el dato pendiente para la siguiente pregunta.
- La asociación conserva un final explícito aunque falte el inicio y calcula
  el final cuando constan el inicio y la duración. Las cantidades
  incompatibles o superiores al límite bloquean la propuesta.

**Probado.** `node --test alumnos.test.cjs asociacion.test.cjs` en
`experiments/voz-conversacional/v2` ejecutó 17 pruebas unitarias con 17
aprobadas. El ensayo congelado y las pruebas de navegador se verifican en
la integración del coordinador.
