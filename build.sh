#!/usr/bin/env bash
# Składa dist/firefox, dist/chrome oraz paczkę zip dla Chrome.
set -euo pipefail
cd "$(dirname "$0")"
rm -rf dist && mkdir -p dist/firefox dist/chrome
for t in firefox chrome; do
  cp src/*.js "$t/manifest.json" dist/$t/
done
(cd dist/chrome && zip -qr ../emotki-chrome.zip .)
echo "OK: dist/firefox, dist/chrome, dist/emotki-chrome.zip"
