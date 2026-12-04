'use strict';

const {build} = require('esbuild');
const fs = require('node:fs');
const path = require('node:path');
const {gzipSync} = require('node:zlib');

const destino = path.resolve(process.argv[2] || path.join(__dirname, 'dist', 'lenguaje-v2.js'));
const maxGzip = 160 * 1024;

async function compilar() {
  const resultado = await build({
    absWorkingDir: __dirname,
    entryPoints: ['lenguaje.cjs'],
    outfile: destino,
    platform: 'browser',
    format: 'iife',
    globalName: 'KodamaLenguajeV2',
    minify: true,
    legalComments: 'eof',
    target: 'es2020',
    metafile: true,
    write: false,
  });
  const [archivo] = resultado.outputFiles;
  const gz = gzipSync(archivo.contents).length;
  console.log(JSON.stringify({bytes: archivo.contents.length, gzipBytes: gz, maxGzip}));
  if (gz > maxGzip) throw Error('El bundle de lenguaje supera el presupuesto inicial');
  if (/\b(?:fetch|XMLHttpRequest|WebSocket)\b/.test(archivo.text)) {
    throw Error('El bundle de lenguaje contiene una API de red');
  }
  fs.mkdirSync(path.dirname(destino), {recursive: true});
  fs.writeFileSync(destino, archivo.contents);
}

compilar().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
