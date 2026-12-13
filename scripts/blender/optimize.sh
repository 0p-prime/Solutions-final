#!/bin/sh
# usage: scripts/blender/optimize.sh katana  (raw GLB from assets-src -> public/models, meshopt + webp)
cd "$(dirname "$0")/../.." || exit 1
npx --yes @gltf-transform/cli optimize "assets-src/$1.raw.glb" "public/models/$1.glb" --compress meshopt --texture-compress webp --join false --palette false --instance false --flatten false
