#!/usr/bin/env bash
# El laboratorio se agrega solo al sitio web, después de generar bundle.zip.
set -euo pipefail
destino="$1"
base=experiments/voz-conversacional
test -d "$destino/js"
test -f "$base/node_modules/xstate/dist/xstate.umd.min.js"
mkdir -p "$destino/voz-lab"
cp "$base/node_modules/xstate/dist/xstate.umd.min.js" "$destino/voz-lab/"
cp "$base/node_modules/xstate/LICENSE" "$destino/voz-lab/LICENSE-XState.txt"
for modulo in gramatica lenguaje decisiones motor; do
  cp "$base/$modulo.cjs" "$destino/voz-lab/$modulo.js"
done
