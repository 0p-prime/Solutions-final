#!/bin/sh
# usage: scripts/blender/build.sh katana  -> runs Blender headless, then optimises the GLB
cd "$(dirname "$0")/../.." || exit 1
"C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P "scripts/blender/$1.py" -- ${2:-} 2>&1 | grep -E "NODE|TOTAL|RENDERED|EXPORTED|Error|Traceback|File \"|line [0-9]"
sh scripts/blender/optimize.sh "$1" 2>&1 | grep -E "info:|error"
