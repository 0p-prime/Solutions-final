"""Stage 8: optimise data/glb/*.glb with gltf-transform into public/models/city/, write manifest.json. Run after build_city.py.
--chunk: pack only the web chunk (crossing.glb + crossing_far.glb from build_city.py --chunk) and write crossing.json;
the full city files and manifest.json are left as they are. The chunk is packed by scripts/models/pack_glb.mjs (meshopt +
quantization, the WebP maps are already chosen per texture by webtex.py), so it needs no gltf-transform download."""
import json, subprocess, shutil, os, sys
from PIL import Image
from common import *
GLB = PROC.parent / "glb"; TEX = PROC.parent / "tex"; OUT = ROOT.parent / "public" / "models" / "city"
OUT.mkdir(parents=True, exist_ok=True)
CHUNK = "--chunk" in sys.argv
raw = json.load(open(GLB / ("manifest.chunk.raw.json" if CHUNK else "manifest.raw.json"))); tiles = []; total = 0
npx = "npx.cmd" if os.name == "nt" else "npx"
def opt(src, dst):
    subprocess.check_call([npx, "--yes", "@gltf-transform/cli", "optimize", str(src), str(dst), "--compress", "meshopt", "--texture-compress", "webp",
                           "--texture-size", "4096", "--join", "false", "--palette", "false", "--instance", "false", "--flatten", "false", "--simplify", "false"],
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def pack(src, dst):
    subprocess.check_call(["node", str(ROOT.parent / "scripts" / "models" / "pack_glb.mjs"), str(src), str(dst)], cwd=str(ROOT.parent))
if CHUNK:
    for t in raw["tiles"]:
        dst = OUT / t["file"]; pack(GLB / t["file"], dst); t["bytes"] = dst.stat().st_size; total += t["bytes"]
        print(t["file"], round(t["bytes"] / 1e6, 2), "MB", t["tris"], "tris")
    raw["outerAtlas"] = {"baseColor": "outer_atlas_base.webp", "emissive": "outer_atlas_emissive.webp", "emissiveIntensity": 1.2,
                         "note": "Assign to OuterFacade in crossing_far.glb (map + emissiveMap, emissive white)."}
    total += sum((OUT / f).stat().st_size for f in ("outer_atlas_base.webp", "outer_atlas_emissive.webp"))
    raw["totalBytes"] = total; raw["attribution"] = "Map data © OpenStreetMap contributors (ODbL). Elevation: NASA SRTM."
    json.dump(raw, open(OUT / "crossing.json", "w"), indent=1); print("chunk total MB (with atlas)", round(total / 1e6, 2)); sys.exit()
for t in raw["tiles"]:
    dst = OUT / t["file"]
    subprocess.check_call([npx, "--yes", "@gltf-transform/cli", "optimize", str(GLB / t["file"]), str(dst), "--compress", "meshopt", "--texture-compress", "webp",
                           "--texture-size", "4096", "--join", "false", "--palette", "false", "--instance", "false", "--flatten", "false", "--simplify", "false"],
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    t = dict(t); t["bytes"] = dst.stat().st_size; total += t["bytes"]; tiles.append(t)
for n in ("outer_base", "outer_emissive"):
    dst = OUT / (n.replace("outer_", "outer_atlas_") + ".webp"); Image.open(TEX / f"{n}.png").save(dst, quality=82, method=6); total += dst.stat().st_size
atlas = {"baseColor": "outer_atlas_base.webp", "emissive": "outer_atlas_emissive.webp", "emissiveIntensity": 1.2,
         "note": "Assign to the material named OuterFacade in every outer_*.glb (map + emissiveMap, emissive colour white). Cells are 4 bays x 4 floors, UVs already in the tiles."}
man = {"tiles": tiles, "outerAtlas": atlas, "orientation": raw["orientation"], "totalBytes": total + 0,
       "attribution": "Map data © OpenStreetMap contributors (ODbL). Elevation: NASA SRTM."}
total += 0; json.dump(man, open(OUT / "manifest.json", "w"), indent=1); man["totalBytes"] = total + (OUT / "manifest.json").stat().st_size
json.dump(man, open(OUT / "manifest.json", "w"), indent=1)
print("total MB", round(sum(f.stat().st_size for f in OUT.iterdir()) / 1e6, 2))
for t in tiles: print(t["file"], round(t["bytes"] / 1e6, 2), "MB", t["tris"], "tris")
