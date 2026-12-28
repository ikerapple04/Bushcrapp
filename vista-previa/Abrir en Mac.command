#!/bin/bash
cd "$(dirname "$0")" || exit 1
PATH="$PATH:/usr/local/bin:/opt/homebrew/bin"
if ! command -v node >/dev/null; then
  echo "Falta Node.js. Instálalo desde https://nodejs.org y vuelve a abrir este archivo."
  open https://nodejs.org
  exit 1
fi
node servidor.mjs
