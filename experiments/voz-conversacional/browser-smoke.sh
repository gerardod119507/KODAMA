#!/usr/bin/env bash
set -euo pipefail
sitio="$1"
salida="$(mktemp -d)"
servidor_pid=
chrome_pid=
fallar() {
  printf '%s\n' "$1" >&2
  tail -n 25 "$salida/chrome.log" 2>/dev/null || true
  tail -n 15 "$salida/http.log" 2>/dev/null || true
  exit 1
}
limpiar() {
  for pid in "$chrome_pid" "$servidor_pid"; do
    if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; fi
  done
  wait 2>/dev/null || true
  # El proceso principal puede salir antes de que cierre su perfil un hijo.
  for intento in {1..5}; do
    if rm -rf "$salida" 2>/dev/null; then return; fi
    sleep 0.1
  done
}
trap limpiar EXIT
# El registro de prueba solo existe en este documento temporal.
cp experiments/voz-conversacional/browser-smoke.js "$salida/lab-ci.js"
sed 's|</body>|<script src="lab-ci.js"></script></body>|' "$sitio/config.html" > "$salida/config.html"
python3 -u - "$sitio" "$salida" > "$salida/http.log" 2>&1 <<'PY' &
import http.server
import sys

sitio, salida = sys.argv[1:]
class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=sitio, **kwargs)
    def translate_path(self, url):
        if url in ("/config.html", "/lab-ci.js"):
            return salida + url
        return super().translate_path(url)

with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
    print(server.server_port, flush=True)
    server.serve_forever()
PY
servidor_pid=$!
for i in {1..15}; do
  if test -s "$salida/http.log"; then break; fi
  sleep 1
done
puerto="$(head -n 1 "$salida/http.log")"
[[ "$puerto" =~ ^[0-9]+$ ]] || fallar 'El servidor de prueba no abrió un puerto HTTP.'
chrome="${KODAMA_CHROME_BIN:-$(command -v google-chrome || command -v chromium || command -v chromium-browser || true)}"
[[ -x "$chrome" ]] || fallar 'No se encontró un ejecutable de Chromium.'
"$chrome" --version
url="http://127.0.0.1:$puerto/config.html"
curl --fail --silent --output /dev/null "$url" || fallar 'El servidor de prueba no respondió.'
"$chrome" --headless --no-sandbox --disable-gpu --disable-dev-shm-usage \
  --disable-background-networking --disable-extensions --no-first-run --no-default-browser-check \
  --user-data-dir="$salida/chrome" --remote-debugging-port=0 "$url" > "$salida/chrome.log" 2>&1 &
chrome_pid=$!
puerto_inspector=
limite=$((SECONDS + 30))
while (( SECONDS < limite )); do
  if test -s "$salida/chrome/DevToolsActivePort"; then
    puerto_inspector="$(head -n 1 "$salida/chrome/DevToolsActivePort")"
    if [[ "$puerto_inspector" =~ ^[0-9]+$ ]] &&
      curl --fail --silent --output /dev/null "http://127.0.0.1:$puerto_inspector/json/version"; then
      break
    fi
    puerto_inspector=
  fi
  if ! kill -0 "$chrome_pid" 2>/dev/null; then
    codigo=0
    wait "$chrome_pid" || codigo=$?
    fallar "Chromium salió antes de iniciar DevTools. Código $codigo."
  fi
  sleep 0.2
done
[[ -n "$puerto_inspector" ]] || fallar 'DevTools no respondió dentro de 30 segundos.'
node experiments/voz-conversacional/browser-smoke.runner.cjs "$puerto_inspector" "$url" ||
  fallar 'Chromium arrancó, pero la prueba del laboratorio falló.'
