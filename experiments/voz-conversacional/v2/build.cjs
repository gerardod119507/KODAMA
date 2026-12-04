'use strict';

const {build} = require('esbuild');
const fs = require('node:fs');
const path = require('node:path');
const {gzipSync} = require('node:zlib');
const {dependencies} = require('./package.json');

const destino = path.resolve(process.argv[2] || path.join(__dirname, 'dist', 'lenguaje-v2.js'));
const maxGzip = 160 * 1024;

async function compilar() {
  const resultado = await build({
    absWorkingDir: __dirname,
    entryPoints: ['lenguaje.cjs'],
    outfile: destino,
    bundle: true,
    platform: 'browser',
    format: 'iife',
    globalName: 'KodamaLenguajeV2',
    minify: true,
    legalComments: 'eof',
    target: 'es2020',
    define: {
      KODAMA_CON_NLP: String(Boolean(dependencies['@nlpjs/nlp'])),
      KODAMA_CON_CHRONO: String(Boolean(dependencies['chrono-node'])),
      KODAMA_CON_RRULE: String(Boolean(dependencies.rrule)),
    },
    metafile: true,
    write: false,
  });
  const [archivo] = resultado.outputFiles;
  const gz = gzipSync(archivo.contents).length;
  console.log(JSON.stringify({bytes: archivo.contents.length, gzipBytes: gz, maxGzip}));
  if (gz > maxGzip) throw Error('El bundle de lenguaje supera el presupuesto inicial');
  if (Object.keys(resultado.metafile.inputs).some(entrada => /(?:^|\/)js\/voz\.js$|corpus\/evaluacion\.json$/.test(entrada))) {
    throw Error('El bundle de lenguaje contiene código legado o el corpus de evaluación');
  }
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
