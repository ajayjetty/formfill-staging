#!/bin/sh
# One command: install, build, and run the demo on three made-up forms. Needs Node 22 or later. No key needed.
set -e
cd "$(dirname "$0")"
node -e 'const [a, b] = process.versions.node.split(".").map(Number); if (a < 22 || (a === 22 && b < 13)) { console.error("FormFill needs Node 22.13 or later. You have " + process.version + "."); process.exit(1); }'
[ -f .env ] || cp .env.example .env
nice -n 10 npm install --no-audit --no-fund
nice -n 10 npm run build
nice -n 10 npm run demo
echo
echo "Ready. Next:"
echo "  npm run web          open the web screen at http://127.0.0.1:4173"
echo "  npm run cli -- help  use it as a command"
echo "  Put your own model key in .env when you want a model to propose maps."
