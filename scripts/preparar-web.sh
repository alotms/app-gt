#!/usr/bin/env bash
# Gera a versão web em dist-pub/ sem nomes que começam com "_" (exigência da hospedagem de demonstração).
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist dist-pub
EXPO_OFFLINE=1 CI=1 npx expo export --platform web
cp -r dist dist-pub && mv dist-pub/_expo dist-pub/gtx
( cd dist-pub/gtx/static/js/web && for f in _*.js; do mv "$f" "x$f"; done )
grep -rl "_expo/\|__common-\|__expo-metro-runtime-\|_layout-" --include=*.js --include=*.html dist-pub | while read -r f; do
  sed -i -e 's#/_expo/#/gtx/#g' -e 's#\(["/]\)__common-#\1x__common-#g' -e 's#\(["/]\)__expo-metro-runtime-#\1x__expo-metro-runtime-#g' -e 's#\(["/]\)_layout-\([0-9a-f]\{32\}\)\.js#\1x_layout-\2.js#g' "$f"
done
python3 "$(dirname "$0")/ajustar-subpasta.py" dist-pub
