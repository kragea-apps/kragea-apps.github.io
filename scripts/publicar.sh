#!/bin/bash
# Publica un candidato aprobado en la web de GitHub.
# Uso: scripts/publicar.sh <carpeta_del_zip_descomprimido>
# 1) copia los 15 ficheros del candidato, 2) sincroniza los nombres con mayuscula
# que pide ktgpu/index.html (atlasNative.js / atlasNative.css) para que nunca
# quede una copia antigua, 3) comprueba los SHA del MANIFEST.
set -euo pipefail
SRC="${1:?falta la carpeta del candidato}"
cd "$(dirname "$0")/.."
[ -f "$SRC/MANIFEST-SHA256.txt" ] || { echo "no hay MANIFEST en $SRC"; exit 1; }
while read -r sha path _; do
  [ -z "$sha" ] && continue
  f="${path#./}"
  mkdir -p "$(dirname "$f")"
  cp "$SRC/$f" "$f"
done < "$SRC/MANIFEST-SHA256.txt"
cp ktgpu/atlasnative.js ktgpu/atlasNative.js
[ -f ktgpu/atlasnative.css ] && cp ktgpu/atlasnative.css ktgpu/atlasNative.css
bad=0
while read -r sha path _; do
  [ -z "$sha" ] && continue
  f="${path#./}"
  got=$(sha256sum "$f" | cut -c1-64)
  [ "$got" = "$sha" ] || { echo "SHA distinto: $f"; bad=1; }
done < "$SRC/MANIFEST-SHA256.txt"
[ "$(sha256sum ktgpu/atlasnative.js | cut -c1-64)" = "$(sha256sum ktgpu/atlasNative.js | cut -c1-64)" ] || { echo "atlasNative.js desincronizado"; bad=1; }
[ "$bad" = 0 ] && echo "candidato listo y verificado (todos los SHA del manifiesto + atlasNative sincronizado)"
exit "$bad"
