#!/usr/bin/env bash
set -euo pipefail
sitio="$1"
cp experiments/voz-conversacional/browser-smoke.js "$sitio/lab-ci.js"
sed -i 's|</body>|<script src="lab-ci.js"></script></body>|' "$sitio/config.html"
python3 -m http.server 8765 --bind 127.0.0.1 --directory "$sitio" > /tmp/kodama-http.log 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for i in {1..15}; do
  if curl --fail --silent http://127.0.0.1:8765/config.html >/dev/null; then break; fi
  sleep 1
done
chrome="$(command -v google-chrome || command -v chromium || command -v chromium-browser)"
timeout 90 "$chrome" --headless --no-sandbox --disable-dev-shm-usage --disable-background-networking --no-first-run --virtual-time-budget=60000 --dump-dom http://127.0.0.1:8765/config.html >/tmp/kodama-lab-dom.html 2>/tmp/kodama-chrome.log
grep -o 'data-lab-[^>]*' /tmp/kodama-lab-dom.html | head -c 1000
if ! grep -q 'data-lab-test="ok"' /tmp/kodama-lab-dom.html; then
  tail -n 25 /tmp/kodama-chrome.log
  exit 1
fi
