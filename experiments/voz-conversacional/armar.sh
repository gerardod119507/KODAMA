#!/usr/bin/env bash
# El laboratorio se agrega solo al sitio web, después de generar bundle.zip.
set -euo pipefail
destino="$1"
base=experiments/voz-conversacional
test -d "$destino/js"
test -f "$base/node_modules/xstate/dist/xstate.umd.min.js"
if ! test -f "$base/v2/node_modules/esbuild/package.json"; then
  npm ci --prefix "$base/v2" --ignore-scripts --no-audit --no-fund
fi
mkdir -p "$destino/voz-lab"
cp "$base/node_modules/xstate/dist/xstate.umd.min.js" "$destino/voz-lab/"
cp "$base/node_modules/xstate/LICENSE" "$destino/voz-lab/LICENSE-XState.txt"
for modulo in decisiones motor; do
  cp "$base/$modulo.cjs" "$destino/voz-lab/$modulo.js"
done
node "$base/v2/build.cjs" "$destino/voz-lab/lenguaje-v2.js"
node - "$destino" <<'JS'
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {gzipSync} = require('node:zlib');
const archivos = [
  'js/voz-lab.js',
  'voz-lab/xstate.umd.min.js',
  'voz-lab/lenguaje-v2.js',
  'voz-lab/decisiones.js',
  'voz-lab/motor.js',
];
const gzip = archivos.reduce((total, nombre) =>
  total + gzipSync(readFileSync(join(process.argv[2], nombre))).length, 0);
const maxGzip = 160 * 1024;
console.log(JSON.stringify({archivos, gzipBytes: gzip, maxGzip}));
if (gzip > maxGzip) throw Error('El laboratorio supera el presupuesto inicial');
JS
