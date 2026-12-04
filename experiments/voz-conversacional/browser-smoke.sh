#!/usr/bin/env bash
set -euo pipefail
sitio="$1"
salida="$(mktemp -d)"
servidor_pid=
trap 'if [[ -n "$servidor_pid" ]]; then kill "$servidor_pid" 2>/dev/null || true; fi; rm -rf "$salida"' EXIT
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
timeout 90 "$chrome" --headless --no-sandbox --disable-dev-shm-usage --disable-background-networking --no-first-run \
  --user-data-dir="$salida/chrome" --virtual-time-budget=60000 --dump-dom "http://127.0.0.1:$puerto/config.html" \
  > "$salida/dom.html" 2> "$salida/chrome.log"
sed -n '/data-lab-test=/p' "$salida/dom.html" | cut -c 1-1200
if ! grep -q 'data-lab-test="ok"' "$salida/dom.html"; then
  tail -n 25 "$salida/chrome.log"
  tail -n 15 "$salida/http.log"
  exit 1
fi
