#!/bin/sh
# Собирает модели Sculta в models.js. Нужны Node и npm i sculta-3d
set -e
S=${SCULTA:-npx -y sculta-3d}
mkdir -p out
ls models/*.sculta | xargs -P 4 -I{} sh -c "$S eval --strict --scene --out out/\$(basename {} .sculta).glb {} >/dev/null"
node pack.mjs
