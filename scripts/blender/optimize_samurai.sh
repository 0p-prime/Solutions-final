#!/bin/sh
# usage: scripts/blender/optimize_samurai.sh  (assets-src/samurai_v2.raw.glb -> public/models/samurai_v2.glb, meshopt + webp, keeps 4K armour atlas)
cd "$(dirname "$0")/../.." || exit 1
npx --yes @gltf-transform/cli optimize assets-src/samurai_v2.raw.glb public/models/samurai_v2.glb --compress meshopt --texture-compress webp --texture-size 4096 --simplify false --join false --palette false --instance false --flatten false --prune false
