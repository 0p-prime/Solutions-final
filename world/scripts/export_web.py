"""Stage 8: optimise data/glb/*.glb with gltf-transform into public/models/city/, write manifest.json. Run after build_city.py."""
import json, subprocess, shutil, os
from PIL import Image
from common import *
GLB = PROC.parent / "glb"; TEX = PROC.parent / "tex"; OUT = ROOT.parent / "public" / "models" / "city"
OUT.mkdir(parents=True, exist_ok=True)
raw = json.load(open(GLB / "manifest.raw.json")); tiles = []; total = 0
npx = "npx.cmd" if os.name == "nt" else "npx"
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
