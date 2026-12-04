#!/usr/bin/env bash
set -euo pipefail
sitio="$1"
salida="$(mktemp -d)"
servidor_pid=
chrome_pid=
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
chrome="$(command -v google-chrome || command -v chromium || command -v chromium-browser)"
url="http://127.0.0.1:$puerto/config.html"
"$chrome" --headless --no-sandbox --disable-dev-shm-usage --disable-background-networking --no-first-run \
  --user-data-dir="$salida/chrome" --remote-debugging-port=0 "$url" > "$salida/chrome.log" 2>&1 &
chrome_pid=$!
for i in {1..30}; do
  if test -s "$salida/chrome/DevToolsActivePort"; then break; fi
  if ! kill -0 "$chrome_pid" 2>/dev/null; then break; fi
  sleep 0.2
done
if ! test -s "$salida/chrome/DevToolsActivePort" || ! node experiments/voz-conversacional/browser-smoke.runner.cjs "$(head -n 1 "$salida/chrome/DevToolsActivePort")" "$url"; then
  tail -n 25 "$salida/chrome.log"
  tail -n 15 "$salida/http.log"
  exit 1
fi
