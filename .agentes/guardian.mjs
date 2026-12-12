#!/usr/bin/env node
// Hook guardián del Taller (herramienta 1).
//
// Claude Code o Codex lo ejecutan ANTES de cada acción (hook PreToolUse).
// - Comando que no se puede deshacer (rm -rf, push --force, reset --hard...): lo bloquea.
// - Cambio en un archivo protegido (lista en protegidos.txt):
//     Claude: pide confirmación a la persona ("ask").
//     Codex: lo bloquea (Codex todavía no admite "ask").
//
// Uso: node guardian.mjs claude   |   node guardian.mjs codex
// Lee el JSON del evento por la entrada estándar. Sin dependencias: solo Node.
//
// Límite: revisa rutas y comandos como texto. Un comando muy rebuscado podría
// pasar. Es una red de seguridad, no un candado perfecto.

import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

const agente = (process.argv[2] || 'claude').toLowerCase();
const carpeta = dirname(fileURLToPath(import.meta.url));
const raiz = resolve(carpeta, '..'); // el script vive en <repo>/.agentes/

const PELIGROSOS = [
  [/\brm\s+(-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r)\b/, 'rm -rf'],
  [/\bgit\s+push\b[^\n;&|]*(\s--force(?!-with-lease)\b|\s-f\b)/, 'git push --force'],
  [/\bgit\s+reset\s+--hard\b/, 'git reset --hard'],
  [/\bgit\s+clean\s+-[a-zA-Z]*f/, 'git clean -f'],
  [/\bgit\s+stash\s+(drop|clear)\b/, 'git stash drop/clear'],
  [/\bgit\s+branch\s+-D\b/, 'git branch -D'],
  [/\bdrop\s+(table|schema|database)\b/i, 'DROP TABLE/SCHEMA/DATABASE'],
  [/\btruncate\s+(table\s+)?\w/i, 'TRUNCATE'],
];
const ESCRIBE = /(>|\bsed\s+-i\b|\btee\b|\brm\b|\bmv\b|\bcp\b|\btruncate\b|\bchmod\b)/;

function leerProtegidos() {
  const archivo = join(carpeta, 'protegidos.txt');
  if (!existsSync(archivo)) return [];
  return readFileSync(archivo, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.replace(/#.*/, '').trim())
    .filter(Boolean)
    .map((l) => l.replace(/\\/g, '/'));
}

function normalizar(ruta) {
  const abs = isAbsolute(ruta) ? ruta : resolve(raiz, ruta);
  return relative(raiz, abs).replace(/\\/g, '/');
}

function esProtegida(ruta, protegidos) {
  const r = normalizar(ruta);
  return protegidos.find((p) => (p.endsWith('/') ? r.startsWith(p) : r === p));
}

function rutasDelEvento(evento) {
  const e = evento.tool_input || {};
  const rutas = [e.file_path, e.path, e.notebook_path].filter((x) => typeof x === 'string');
  // Codex: apply_patch trae el parche como texto en tool_input.command.
  if (typeof e.command === 'string' && /\*\*\* (Update|Add|Delete) File:/.test(e.command)) {
    for (const m of e.command.matchAll(/\*\*\* (?:Update|Add|Delete|Move to) File:\s*(.+)/g)) {
      rutas.push(m[1].trim());
    }
  }
  return rutas;
}

function decidir(evento, protegidos) {
  const comando = typeof evento.tool_input?.command === 'string' ? evento.tool_input.command : '';
  const esParche = /\*\*\* (Update|Add|Delete) File:/.test(comando);

  if (comando && !esParche) {
    for (const [regla, nombre] of PELIGROSOS) {
      if (regla.test(comando)) {
        return ['deny', `Bloqueado por el guardián del Taller: "${nombre}" no se puede deshacer. Explica a la persona qué quieres hacer, con la ruta exacta, y deja que ella lo ejecute.`];
      }
    }
    if (ESCRIBE.test(comando)) {
      const tocada = protegidos.find((p) => comando.includes(p.replace(/\/$/, '')));
      if (tocada) return [agente === 'codex' ? 'deny' : 'ask', `El comando toca "${tocada}", que está protegido (nivel 3). Necesita el sí de la persona.`];
    }
  }

  for (const ruta of rutasDelEvento(evento)) {
    const p = esProtegida(ruta, protegidos);
    if (p) {
      return [agente === 'codex' ? 'deny' : 'ask', `"${normalizar(ruta)}" está protegido (regla "${p}" en .agentes/protegidos.txt). Es nivel 3: necesita el sí de la persona.`];
    }
  }
  return null;
}

let entrada = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (t) => (entrada += t));
process.stdin.on('end', () => {
  let evento;
  try {
    evento = JSON.parse(entrada || '{}');
  } catch {
    process.exit(0); // si no entiende el evento, no estorba
  }
  const decision = decidir(evento, leerProtegidos());
  if (!decision) process.exit(0);
  const [tipo, motivo] = decision;
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: tipo,
      permissionDecisionReason: motivo,
    },
  }));
  process.exit(0);
});
