#!/usr/bin/env bash
# Podpisuje wtyczkę Firefox (AMO, kanał unlisted) i aktualizuje updates.json.
# Wymaga: npm i -g web-ext oraz zmiennych WEB_EXT_API_KEY / WEB_EXT_API_SECRET
# (klucze z https://addons.mozilla.org/developers/addon/api/key/).
set -euo pipefail
cd "$(dirname "$0")"
./build.sh
VER=$(python3 -c 'import json;print(json.load(open("firefox/manifest.json"))["version"])')
web-ext sign --channel=unlisted --source-dir dist/firefox --artifacts-dir dist/signed
XPI=$(ls dist/signed/*.xpi | head -1)
cp "$XPI" "dist/emotki-$VER.xpi"
python3 - "$VER" <<'PY'
import json,sys
v=sys.argv[1]
d=json.load(open("updates.json"))
ups=d["addons"]["emotki@mbyczek"]["updates"]
ups[:]=[u for u in ups if u["version"]!=v]
ups.append({"version":v,"update_link":f"https://github.com/mbyczek/emotki_wtyczka/releases/download/v{v}/emotki-{v}.xpi"})
json.dump(d,open("updates.json","w"),indent=2)
PY
echo "Gotowe: dist/emotki-$VER.xpi"
echo "Dalej: git commit updates.json && git push, potem wgraj xpi do GitHub Release v$VER:"
echo "  gh release create v$VER dist/emotki-$VER.xpi"
