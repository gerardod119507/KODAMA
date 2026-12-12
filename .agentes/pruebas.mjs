#!/usr/bin/env node
// Hook "no termines sin pruebas" del Taller (herramientas 2 y 5).
//
// Claude Code o Codex lo ejecutan cuando el agente quiere terminar (hook Stop).
// Corre las pruebas del proyecto:
// - Si pasan: deja terminar.
// - Si fallan: no deja terminar y le muestra al agente SOLO el resumen y las fallas
//   (la salida completa queda en un archivo), para que gaste menos.
// - Tope: tras 3 intentos seguidos con fallas, deja terminar pero le pide que
//   se detenga y explique a la persona qué decisión falta (loop con tope).
//
// Configuración: .agentes/taller.json -> { "comandoPruebas": "npm test", "maxIntentos": 3 }
// Uso: node pruebas.mjs   (lee el JSON del evento por la entrada estándar)

import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const carpeta = dirname(fileURLToPath(import.meta.url));
const raiz = resolve(carpeta, '..');

function config() {
  const archivo = join(carpeta, 'taller.json');
  const base = { comandoPruebas: 'npm test', maxIntentos: 3 };
  if (!existsSync(archivo)) return base;
  try {
    return { ...base, ...JSON.parse(readFileSync(archivo, 'utf8')) };
  } catch {
    return base;
  }
}

// Deja las líneas útiles: totales, cada falla y unas líneas de detalle tras cada una.
export function resumir(salida, maxDetalle = 12) {
  const lineas = salida.split(/\r?\n/);
  const elegidas = [];
  let detalle = 0;
  for (const l of lineas) {
    if (/^\s*not ok\b/.test(l) || /\bFAIL\b|✖|AssertionError|Error:/.test(l)) {
      elegidas.push(l);
      detalle = maxDetalle;
    } else if (/^# (tests|suites|pass|fail|cancelled|skipped)\b/.test(l)) {
      elegidas.push(l);
    } else if (detalle > 0) {
      elegidas.push(l);
      detalle--;
    }
  }
  const texto = elegidas.length ? elegidas : lineas.slice(-30);
  return texto.join('\n').slice(0, 6000);
}

function principal(entrada) {
  let evento = {};
  try {
    evento = JSON.parse(entrada || '{}');
  } catch {}
  const { comandoPruebas, maxIntentos } = config();
  const sesion = String(evento.session_id || 'sin-sesion').replace(/[^\w-]/g, '');
  const contador = join(tmpdir(), `taller-pruebas-${sesion}.txt`);
  const registro = join(tmpdir(), `taller-pruebas-${sesion}.log`);

  const r = spawnSync(comandoPruebas, { cwd: raiz, shell: true, encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 });
  const salida = `${r.stdout || ''}\n${r.stderr || ''}`;
  writeFileSync(registro, salida);

  if (r.status === 0) {
    if (existsSync(contador)) rmSync(contador);
    process.exit(0);
  }

  const intentos = (existsSync(contador) ? Number(readFileSync(contador, 'utf8')) || 0 : 0) + 1;
  writeFileSync(contador, String(intentos));
  const resumen = resumir(salida);

  if (intentos > maxIntentos) {
    rmSync(contador);
    // Deja terminar, pero el mensaje queda a la vista.
    process.stderr.write(`Las pruebas siguen fallando tras ${maxIntentos} intentos. Detente: explica a la persona qué falla y qué decisión falta. No publiques nada.\n\n${resumen}\n`);
    process.exit(0);
  }

  process.stderr.write(
    `Las pruebas fallan ("${comandoPruebas}", intento ${intentos} de ${maxIntentos}). ` +
    `Corrige y vuelve a probar antes de terminar. Salida completa: ${registro}\n\n${resumen}\n`,
  );
  process.exit(2); // código 2 = "no termines todavía" en Claude Code y en Codex
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let entrada = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (t) => (entrada += t));
  process.stdin.on('end', () => principal(entrada));
}
