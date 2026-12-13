# Build a small walkable 3D Tokyo (Shibuya) — steps for Claude Code

Based on the method in Jordan Gizmos' video "How to Build a Walkable 3D City with Claude Code
and Blender" and his written guide (https://gizmo-labs.com/guides/claude-code-blender-city/),
scaled down to one small area of Tokyo and finished as a Three.js web viewer.

Goal: a small 3D "world map" of the Shibuya crossing area that anyone can walk or fly
through in a browser. Work through the stages in order, show me the result of each stage,
and wait for my OK before the next one.

---

## Stage 1 — Place and config

1. Make a project folder `tokyo-city/` with `config.yaml`, `scripts/`, `data/raw/`,
   `data/processed/`, `blender/`, `web/` and a `Makefile`.
2. Anchor point: Shibuya Scramble Crossing, lat 35.6595, lon 139.7005.
3. Area: a 1.6 km × 1.6 km square around the anchor (keep it small; it can grow later).
4. Coordinates: convert everything to metres from the anchor (local tangent plane or UTM
   zone 54N, EPSG:32654), 1 unit = 1 metre. Use Z up for Blender and convert to Y up for
   Three.js.
5. Put the anchor, box size, detail-zone radius and random seed in `config.yaml`. Every
   script reads from it.

## Stage 2 — Map data (OpenStreetMap)

1. For a box this small, use the Overpass API (https://overpass-api.de/api/interpreter).
   For anything bigger than about 3 km, download the Kanto extract from Geofabrik and clip
   it with osmium instead.
2. Download these layers into `data/raw/` as GeoJSON:
   - buildings (`building=*`, including the tags `height`, `building:levels`, `min_height`,
     `building:part`, `name`)
   - roads (`highway=*`, with `lanes`, `width`, `bridge`, `tunnel`, `layer`)
   - railways (`railway=rail|subway|light_rail`, with `bridge`, `tunnel`)
   - water (`natural=water`, `waterway=*`)
   - parks and green areas (`leisure=park`, `landuse=grass`, `natural=wood`)
   - single trees (`natural=tree`)
3. Cache every download so re-running doesn't download again. Be polite to Overpass:
   one request at a time, with a timeout.

## Stage 3 — Ground (elevation)

1. Get NASA SRTM 30 m elevation for the box from OpenTopoData
   (https://api.opentopodata.org/v1/srtm30m). Use a grid of about 30 m, at most 100
   points per request and 1 request per second, and cache the results.
2. SRTM measures the tops of buildings and trees, not bare ground. Smooth or filter the
   grid toward bare earth (for example, take a low percentile in a moving window), so the
   ground doesn't bump up under tall buildings.
3. Shibuya sits in a valley, so keep the real slopes: building bases must sit on the
   ground height at their footprint. Use the lowest ground point under each footprint.

## Stage 4 — Building heights

For each building, in this order:
1. Use the OSM `height` tag (metres).
2. If missing, use `building:levels` × 3.2 m (plus `roof:levels` if present).
3. If still missing, estimate from nearby buildings with known heights: use the median of
   known heights within 600 m if there are at least 30, otherwise the median for the whole
   area.
4. Small buildings (under 70 m²) get a low fixed height (about 6–9 m).
5. Use `min_height` and `building:part` so towers on podiums look right.
6. Seed any random choice per building ID, so rebuilds look identical.
7. Print a report: how many heights came from tags, from levels and from estimates.

## Stage 5 — Check before 3D

Make `preview.png`: a top-down plot of footprints coloured by height, with roads,
railways, water and parks. Check it for a wrong box, missing layers, or all buildings
being the same height. Show me the plot and the height report before going further.

## Stage 6 — Detail budget

- **Inner zone** (300 m around the crossing): more detail. Window and floor-line
  textures, simple rooftop boxes (AC units, water tanks), glowing signboards on the
  façades facing the crossing.
- **Outer zone** (the rest): plain extruded blocks, grouped into 400 m tiles, with one
  shared material per tile.
- Roads as flat strips with their width (from `width`, or `lanes` × 3.5 m), zebra
  crossings at the scramble crossing, railway lines raised on bridges where tagged.
- Trees: instanced. Place them from `natural=tree` points, plus scattered inside parks,
  never on buildings, roads or water.

## Stage 7 — Blender scene (optional, for renders)

Only if Blender is installed. Otherwise skip to Stage 8.

1. Build the scene with a headless script:
   `blender --background --python-exit-code 1 --python blender/build_scene.py -- --out city.blend`
2. Organise it into collections (ground, buildings-inner, buildings-outer, roads, rail,
   water, trees, props), use named materials and named cameras, and make trees and props
   instances.
3. Sun and sky: use a Poly Haven HDRI sky (CC0), and bevel edges in the shader instead of
   with modifiers.
4. Test-render small, then render a 4K hero shot of the crossing with Cycles.
5. Drive everything from the Makefile: `make fetch dem process preview scene render`.

## Stage 8 — Export for the web

1. Export to glTF/GLB, either from Blender or generated directly in Python (trimesh)
   without Blender.
2. Merge geometry per tile and per material; instance trees and props.
3. Compress: run `gltf-transform` with `dedup`, `prune`, `weld`, `meshopt` (or Draco)
   and KTX2 textures. Target under 15 MB in total; keep the inner zone as a separate file
   so it can load first.

## Stage 9 — Three.js viewer (walk and fly)

Build a small Vite + Three.js app in `web/`:
1. Load the GLB tiles (inner zone first) with a loading bar.
2. **Fly mode:** OrbitControls/MapControls around the crossing, starting from a nice
   45° overview.
3. **Walk mode:** PointerLockControls with WASD, eye height 1.7 m, following the ground
   height and colliding with buildings (raycasts or a simple height map). On phones use
   an on-screen joystick.
4. Press `F`/`W` (and on-screen buttons) to switch modes.
5. Lighting: hemisphere light plus a directional sun, fog for distance, and an optional
   night mode with emissive windows and signs, plus bloom (it's Tokyo).
6. Performance: frustum culling per tile, LOD (only the inner zone is detailed near the
   camera), DPR capped at 1.5 on phones, keep a steady 60 fps on a laptop.
7. Small HUD: compass, mode, controls help, and the attribution line below.

## Stage 10 — Credits and checks

- Show on screen and in the README: "Map data © OpenStreetMap contributors (ODbL).
  Elevation: NASA SRTM." Add Poly Haven/ambientCG for CC0 textures if used. If you use
  satellite imagery, check its licence first (Esri imagery is fine for learning, not for
  sale).
- Check: the crossing is recognisable, buildings sit on the ground, no floating or
  sunken blocks, walk mode doesn't fall through the ground, there are no console errors,
  and it runs smoothly on a phone.
- Write a README explaining how to rebuild for another area by changing `config.yaml`.

---
---

# Part 2: A detailed katana and samurai

Goal: a very detailed, game-quality **katana** and **samurai**, in the mood of *Ghost of
Tsushima* (late 13th century, wind, cloth, lacquered armour), placed standing in the
Shibuya crossing of the Part 1 city. Make one hero version for Blender renders and one
optimised version for the Three.js viewer.

## Rules for this part

- **Inspired by, never copied.** Do not copy the game's character (Jin Sakai), his face,
  the exact Sakai-clan armour, logos or any game screenshots. Design an original samurai
  from **real historical armour** (the museum references below). The game is only a mood
  reference: colours, wind, cloth movement, lighting.
- Use only reference images that allow reuse (The Met Open Access images are public
  domain and free even for commercial use). Save every downloaded reference to
  `refs/` and log the source URL in `refs/SOURCES.md`.
- Work in stages, show me renders after each stage, and wait for my OK.

## Tools and skills to set up first

1. **Blender 4.x** installed (required for this part).
2. **Blender MCP** so you can drive Blender live, take viewport screenshots and run
   Python inside Blender:
   `claude mcp add blender uvx mcp-for-blender`
   then install/enable its Blender add-on (see https://github.com/ahujasid/mcp-for-blender).
   Use it to check your work visually after every step. If it doesn't work, fall back to
   headless scripts: `blender --background --python script.py`.
3. **Skills** (already in `.claude/skills/` if you used the Solutions website kit; if
   not, copy them in):
   - `threejs-asset-pipeline`, `threejs-loaders`, `threejs-textures` for export and web
     loading
   - `threejs-materials`, `threejs-lighting`, `threejs-exposure-color-grading`,
     `threejs-bloom` for the look in the browser
   - `threejs-animation` for the idle and draw animations
   - `threejs-performance` for LODs and budgets
   - `threejs-visual-validation` for checking renders and screenshots
4. **Free helpers:** MPFB2 (MakeHuman plugin for Blender, CC0 output) for the base body,
   Rigify (built into Blender) or Mixamo for rigging, Poly Haven / ambientCG for CC0
   textures and HDRIs, `gltf-transform` for compression.

## Reference images (copyright-safe)

Download them with The Met's Open Access API: request
`https://collectionapi.metmuseum.org/public/collection/v1/objects/<ID>` and save the
files in `primaryImage` and `additionalImages` to `refs/`.

**Katana and fittings**
- Katana blade and mounting, blade dated 1525 (ID 24384):
  https://www.metmuseum.org/art/collection/search/24384
- Katana, rayskin grip, leather and palm-leaf details (ID 21811):
  https://metmuseum.org/art/collection/search/21811
- Katana by Muramasa, Tokugawa family (ID 24629):
  https://www.metmuseum.org/art/collection/search/24629
- Katana by Naotane, with blade engraving (ID 21889):
  https://www.metmuseum.org/art/collection/search/21889
- Katana with abalone-shell scabbard (ID 24388):
  https://www.metmuseum.org/art/collection/search/24388
- Katana, early 16th-century blade (ID 21897):
  https://www.metmuseum.org/art/collection/search/21897

**Armour**
- Ō-yoroi style armour, closest to the 13th-century Tsushima period (ID 35911):
  https://www.metmuseum.org/art/collection/search/35911
- Gusoku armour, Myōchin embossed iron (ID 35721):
  https://www.metmuseum.org/art/collection/search/35721
- Gusoku armour, about 1650 (ID 32100):
  https://www.metmuseum.org/art/collection/search/32100
- Gusoku with box, revival of pre-16th-century styles (ID 894753):
  https://www.metmuseum.org/art/collection/search/894753
- Gusoku, Ōkubo family, with helmet and face mask (ID 22606):
  https://www.metmuseum.org/art/collection/search/22606
- Gusoku, 18th century, Bamen Tomotsugu helmet (ID 24975):
  https://www.metmuseum.org/art/collection/search/24975
- Also search the Met collection for "Kabuto" (helmets) and "Mask" (menpō face masks) and
  add 2–3 of each.

Historical note: a samurai of 1274 would carry a **tachi** (more curved, worn edge-down)
rather than an Edo-period katana. Pick one and stay consistent. For the website, a katana
is fine.

## K. The katana (step by step)

1. **Measurements first.** Write `katana_spec.yaml`: blade length (nagasa) about 70 cm,
   curve (sori) about 1.8 cm, tang (nakago) about 22 cm, handle (tsuka) about 27 cm, guard
   (tsuba) about 7.5 cm across, blade width about 3.2 cm at the base and 2.2 cm at the tip,
   spine thickness about 7 mm. Check them against the reference photos.
2. **Blade, procedural in Python (bmesh).** Build it from a cross-section swept along
   the curve: a diamond-shaped shinogi-zukuri section (edge, flat, ridge line, spine)
   tapering toward the tip, with the kissaki tip shaped by its own curve. Add the groove
   (bo-hi) as an optional cut-out. Keep the edge sharp but with a tiny bevel so it catches
   the light.
3. **Habaki** (the collar) with a slight texture, and the **tsuba** (guard): start from a
   round plate, cut an original openwork pattern (for example waves or wind swirls) with
   a curve boolean, then bevel.
4. **Tsuka (handle):** a wooden core, white rayskin (samé) underneath with a bumpy
   normal map, black silk wrap (tsuka-ito) as a real diamond-pattern wrap made by sweeping
   a flat ribbon along spiral paths (this is what makes it look real), menuki ornaments
   under the wrap, fuchi and kashira metal caps.
5. **Saya (scabbard):** a lacquered wooden shape following the blade's curve, a kurikata
   knob, and a sageo cord wound around it.
6. **Materials (PBR):**
   - Blade: polished steel with the **hamon** (the wavy temper line) as an original
     procedural pattern. Brighter, cloudier steel near the edge and darker steel on the
     body, plus fine polish scratches running along the blade.
   - Tsuba: dark iron with a little rust in the cavities.
   - Silk wrap: anisotropic sheen. Rayskin: white bumpy, slightly yellowed.
   - Saya: deep black or red lacquer with a clear-coat layer.
7. **Detail level:** hero mesh around 150–300k triangles with subdivision; bake normal,
   AO and curvature maps down to a 15–20k triangle game mesh with 2K textures.
8. **Animations:** a "draw" animation (pull from the saya, 1.2 s) and a "sheathe" one.
9. **Turntable render** of the hero version in Cycles, plus close-ups of the hamon,
   the wrap and the tsuba.

## S. The samurai (step by step)

Tell me before starting: a fully detailed human figure is the hardest part. The armour is
perfect for scripting (it's hundreds of repeated plates), but the body, face and cloth
need a base mesh plus sculpting. Keep the face hidden or in shadow (mask, helmet,
straw hat) to keep it achievable and stylish.

1. **Design sheet first.** Write `samurai_design.md` and make a simple front and side
   concept: original armour colours (for example dark iron, deep red silk lacing,
   white cloth), helmet or straw hat, flowing cloth (a long scarf or cape for the wind).
   Show me before modelling.
2. **Base body:** generate an athletic male body with MPFB2 in an A-pose, medium detail,
   with a basic rig. The face can stay simple because it will be covered.
3. **Under-layers:** kimono and hakama trousers as cloth, using Blender's cloth sim
   draped on the body, then applied and cleaned up. Tabi socks and waraji sandals.
4. **Armour, procedural:** build each part as scripted rows of small lacquered plates
   (kozane) laced together with coloured silk cords (odoshi), using instances:
   - dō (chest armour), kusazuri (the skirt panels), ō-sode (large shoulder plates),
     kote (sleeve armour), haidate (thigh guards), suneate (shin guards)
   - Each plate gets a lacquer material with worn edges; the lacing gets a silk material.
5. **Helmet (kabuto)** with a bowl of riveted plates, a neck guard (shikoro) of laced
   rows, side flaps (fukigaeshi) and an **original** crest (maedate), not a copy of any
   game crest. Optional menpō face mask based on the Met references.
6. **Cloth for the wind:** a long scarf or cape with cloth sim and a wind force, baked
   to an animation loop for the hero render.
7. **Sculpt pass:** add folds, dents, scratches and worn lacquer with sculpting and
   bake them to normal maps.
8. **Rig and pose:** Rigify (or Mixamo) rig; poses: standing still in the wind, hand on
   the hilt, and the draw (matching the katana's draw animation).
9. **Optional faster start:** you may generate a first draft with an image-to-3D tool
   through Blender MCP (for example Hunyuan3D) from my concept sheet, then retopologise
   and re-detail it. Never feed it game screenshots.
10. **Detail level:** hero version can be several million polygons for renders; the web
    version under 60k triangles with 2–4K baked textures and 2–3 LODs.

## Final scene and web export

1. Place the samurai in the middle of the Shibuya crossing from Part 1, facing the
   camera, katana at his side. Add wind-blown leaves, light fog and a low sun or neon night
   lighting, and render a 4K hero shot.
2. Export the game versions as GLB, compress with `gltf-transform` (meshopt + KTX2),
   and load them into the Part 1 viewer with an idle animation and a button that plays the
   katana draw.
3. Credits: add the Met Open Access references, MPFB2, Poly Haven / ambientCG and any
   other assets to `CREDITS.md`.
4. Checks: no game assets or likenesses used, renders look right up close, web models
   load fast and keep 60 fps on a laptop, and the samurai's feet sit on the ground.
