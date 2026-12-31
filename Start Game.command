#!/bin/zsh
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
url="http://127.0.0.1:5241/${1:-}"
if [ ! -d node_modules ]; then npm install || exit 1; fi
# The built game starts in a fraction of the time of the development server; this rebuilds it only after a change.
node scripts/build-game.mjs --if-stale || exit 1
if curl -fsS http://127.0.0.1:5241/ 2>/dev/null | /usr/bin/grep -q 'SGMTS Drive'; then
  open "$url"
  exit 0
fi
(
  for attempt in {1..40}; do
    if curl -fsS http://127.0.0.1:5241/ >/dev/null 2>&1; then open "$url"; break; fi
    sleep 0.25
  done
) &
npx vite preview --host 127.0.0.1 --port 5241 --strictPort
