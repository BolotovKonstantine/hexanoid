#!/bin/sh
# Собирает модели Sculta в models.js. Нужны Node и npm i sculta-3d
set -e
S=${SCULTA:-npx -y sculta-3d}
mkdir -p out
for f in models/*.sculta; do n=$(basename "$f" .sculta); $S eval --strict --scene --out "out/$n.glb" "$f" >/dev/null; done
node pack.mjs
