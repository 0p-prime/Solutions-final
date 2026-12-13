# 3D asset contract (Blender ⇄ site)

The Blender builder and the landing-page builder work in parallel against this file.
If either side needs a change, update this file in the same commit.

## Global

- Units: **1 Blender unit = 1 metre**. +Y up in the GLB (glTF default; Blender exporter
  converts Z-up). Apply all transforms before export.
- Look: stylised, clean low-poly, flat/smooth shading per part, no photo textures.
  Palette from doc 02: ink `#07080B`, steel, blood red `#C8102E`, gold `#C9A45C`,
  sparse neon cyan `#3EE6F0` / magenta `#FF3D7F` for signs only.
- Scripts: `scripts/blender/<name>.py`, run with
  `"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P scripts/blender/<name>.py`.
  Each script builds from an empty scene and exports; re-running reproduces the asset.
- Raw `.blend` files go to `assets-src/` (git-ignored). Final files only in `public/`.
- Optimise every GLB: `npx --yes @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress webp --join false --palette false --instance false --flatten false`
  (meshopt, not draco, so no decoder download is needed; drei's `useGLTF` handles meshopt).
  The extra flags are required: without them gltf-transform merges nodes and renames materials,
  which breaks lookup by name. `scripts/blender/build.sh <name>` does build + optimise.
- Materials: glTF PBR (Principled BSDF). Emissive where something glows. Material names
  below are fixed: the site looks them up by name.

## Models (`public/models/`)

| File | Nodes (exact names) | Size / origin | Budget | Materials |
|---|---|---|---|---|
| `katana.glb` | `Blade`, `Habaki`, `Tsuba`, `Handle`, `Pommel`, `Sheath` | Total ≈ 1.0 m (blade ≈ 0.70). Origin at the tsuba centre; blade points **+Y**; edge faces **+X**. `Sheath` positioned sheathed over the blade | ≤ 10k tris | `KatanaSteel` (dark steel, metallic 1, rough 0.25), `KatanaEdge` (bright temper line strip, slightly emissive), `KatanaGold` (tsuba/habaki/pommel), `KatanaWrap` (red handle wrap), `KatanaLacquer` (black sheath, clearcoat look) |
| `katana_v2.glb` (realistic, replaces `katana.glb` at integration) | `Blade`, `Habaki`, `Tsuba`, `Handle`, `Pommel`, `Sheath` (flat nodes, origin at the tsuba centre; blade **+Y**, edge **+X**, `Sheath` positioned sheathed; blade ≈ 0.70 m, whole sword ≈ 1.0 m). `Handle` = grip tube + fuchi (two primitives), `Sheath` = lacquer + kurikata + sageo (two primitives) | Built by `scripts/blender/katana_hero.py` (hero, ~268k tris, Cycles) and `scripts/blender/katana_game.py` (game mesh, bakes from the hero) to `assets-src/katana_v2.raw.glb`, then `npx @gltf-transform/cli optimize <raw> public/models/katana_v2.glb --compress meshopt --texture-compress webp --join false --palette false --instance false --flatten false --simplify false` (the `optimize.sh` flags plus `--simplify false`, which keeps the baked ring layout). **17.7k tris, 1.26 MB.** Textures (WebP): `blade_color` and `blade_mr` 2048x256 (hamon baked into colour and roughness, metallic 1); `handle_color`, `handle_mr`, `handle_normal` 1024x2048 (silk wrap, samé, menuki); `tsuba_color`, `tsuba_mr`, `tsuba_normal` 2048x1024 (left half = top face, right half = bottom face). **Clips:** `Draw` and `Sheathe`, 1.2 s each at 30 fps. They animate translation and rotation of `Blade`, `Habaki`, `Tsuba`, `Handle` and `Pommel` along the blade arc (radius ≈ 3.4 m, 0.80 m of travel, so the tip clears the mouth); `Sheath` stays. `Sheathe` is `Draw` reversed | 17.7k tris | `KatanaSteel` (textured: hamon + polish, metallic 1), `KatanaEdge` (edge bevel strip), `KatanaGold` (habaki, fuchi, pommel), `KatanaWrap` (textured red silk, white samé, menuki), `KatanaLacquer` (black sheath, `KHR_materials_clearcoat`), plus two new names: `KatanaIron` (tsuba: dark iron, rust and gold inlay baked in, metallic 1) and `KatanaSageo` (dark red cord). Use a strong environment map so the mirror-polished blade body reads dark with crisp reflections |
| `card.glb` | `CardLeft`, `CardRight` | 2.5 × 3.5 m, 0.02 m thick, 12 px-equivalent rounded corners (≈ 0.12 m radius). Origin at card centre, front faces **+Z**. Split line: straight diagonal from (−1.25, −0.9) to (1.25, 0.9) in card space (bottom-left → top-right). Each half's origin stays at the card centre so both start aligned | < 1.5k tris | `CardFront`, `CardBack`, `CardEdge`. UVs: front and back each fill 0–1 over the whole card (halves share the mapping so textures line up across the cut) |
| `airship.glb` | `Envelope`, `Fins`, `Gondola`, `Panel`, `Lights` | ≈ 80 m long along **+X**, origin at envelope centre | ≤ 6k tris | `AirshipSkin` (dark grey-blue), `AirshipTrim` (gold), `AirshipPanel` (emissive, UV 0–1, the site draws the visa countdown into it), `AirshipLights` (red emissive nav lights) |
| `samurai.glb` | `Samurai` | ≈ 1.8 m tall standing at origin, facing **+Z**, feet at y=0. One calm ready stance (hand on sheathed sword at left hip). Faceless, readable as a silhouette | ≤ 4k tris | `SamuraiCloth` (near-black, rough 0.9) |
| `city.glb` | `CityFar`, `CityMid`, `CityNear`, `Landmark`, `Neon`, `Road` | Empty Tokyo at night. A large **scramble crossing at the origin** on the XZ plane. Buildings 15–250 m tall spread to about ±800 m, denser and taller toward −Z (the moon side). `Landmark` = one generic red/white lattice broadcast tower (≈ 300 m) at about (−180, 0, −650). `Neon` = all sign meshes (merged). `Road` = the crossing, white stripes and wet-look road | ≤ 120k tris total; **each node one mesh** (merge per layer) so the city is ≤ 12 draw calls | `Concrete` (dark, rough), `Windows` (emissive with a window-grid texture or vertex colours, mostly dark with a few lit), `NeonCyan`, `NeonMagenta`, `NeonRed` (emissive), `RoadWet` (dark, rough 0.3), `RoadPaint`, `TowerRed`, `TowerWhite` |

## Realistic Shibuya city (`public/models/city/`, replaces `city.glb` at integration)

Built by `world/` (OSM footprints + SRTM terrain, see `world/config.yaml`), rebuilt with
`python world/scripts/run_all.py` then `build_city.py`, `export_web.py` (or `world/run.ps1`).
The site no longer loads `city.glb`; it loads the **web chunk** below. The full city
(`inner.glb` + 16 outer tiles + `manifest.json`) stays in the repo as the source and for renders.

### Web chunk (what the site loads)

Only what the intro camera can see, built from the same generator:
`world/.venv/Scripts/python world/scripts/build_city.py --chunk` then `export_web.py --chunk`
(run from `world/scripts`). Rules (`world/scripts/chunk.py`):
- the **area** is the union of the camera's 2D view cones (90° wide, 1100 m deep, ±12 m sway,
  30 m margin) sampled along `web_chunk.camera` / `web_chunk.look` in `world/config.yaml`,
  which mirror `WORLD.cameraPath` / `lookPath` in `lib/intro/assets.ts`;
- whole **buildings** are kept when their footprint centre is inside the area (no cut buildings);
- **walls that face away from every camera sample are dropped** (never seen), and so are their signs;
- ground, roads, rail, trees and furniture are cropped per triangle to the area;
- **occlusion cull** (`world/scripts/occlusion.py`, rays in `world/blender/visibility.py`, run as
  parallel headless Blender workers, about 9 min): triangles that no camera position along the
  intro path can see are dropped (tower floors behind other towers, ground under buildings,
  streets behind blocks, most of the far skyline). Camera positions follow the Catmull-Rom path
  of `Driver.tsx` widened by the pointer parallax, idle sway and chapter lift
  (`web_chunk.occlusion` in `world/config.yaml`). Kept with slack: every triangle touching a
  visible one, the floor x bay rectangle around the visible windows of each wall plus one cell,
  everything within 30 m of the camera, and all `Screen_*`;
- **textures** are chosen per map (`world/scripts/webtex.py`): flat maps (facade ORM and normal,
  sign albedo) lossless WebP, ground/pavement/asphalt tiles at half size, `Ground` and
  `Pavement` keep a roughness-only map (no AO map, metal 0), `Asphalt` has no ORM (roughness 0.3,
  the site's even wet sheen);
- `export_web.py --chunk` packs with `node scripts/models/pack_glb.mjs` (weld, reorder,
  quantization, meshopt; no gltf-transform download). Node and material names are unchanged.

| File | Content | Size |
|---|---|---|
| `crossing.glb` | Inner detail in view: same nodes and materials as `inner.glb` | 1.87 MB, 92k tris, 27 draw calls (inner.glb: 5.27 MB, 305k) |
| `crossing_far.glb` | Outer detail in view, all outer tiles merged: `OuterFacade` etc., untextured, assign `outer_atlas_*` as for the tiles | 0.10 MB, 10k tris, 9 draw calls |
| `crossing.json` | Bounds, tris, bytes, orientation, the area outline, street-lamp positions in the area (`lamps`) | — |

Total with the shared outer atlas: **2.5 MB** (was 4.3 MB before the occlusion cull and per-map textures; the full city is 8.1 MB). The site loads
`crossing.glb` behind the loader and streams `crossing_far.glb` + atlas after
(`deferred` in `ASSETS`). **If the site's camera path (or the pointer parallax / sway ranges in
`Driver.tsx`) changes, update `web_chunk` in `world/config.yaml` and rebuild the chunk**
(`make -C world chunk`), or the camera may see missing buildings, back walls or culled faces.

**Files** (`manifest.json` lists them with `bytes`, `tris`, `boundsMin/boundsMax`, `orientation`):
`inner.glb` (load first, 5.3 MB, 305k tris) and `outer_<i>_<j>.glb` for i,j in 0..3 (400 m tiles of the
1.6 km box, 0.1-0.2 MB each, 8-27k tris), plus the shared outer atlas `outer_atlas_base.webp` +
`outer_atlas_emissive.webp`. Total about 8.2 MB (inner 5.3 + 16 tiles 2.3 + atlas 0.5). Tile index: i counts east, j counts north in the
*unrotated* map frame, so use the `boundsMin/Max` from the manifest (site space) to place or cull tiles.

**Space.** Y up, 1 unit = 1 m, origin = Shibuya Scramble Crossing (the OSM anchor), ground at the
crossing is y = 0 (terrain runs about -10 to +30 m). The map is rotated by `orientation.rotationDegAboutY`
(159 deg) so the **tower cluster (Scramble Square, Hikarie, Stream, Sakura Stage, Cerulean) lies toward
-Z**, 110 m behind the crossing; the real tower bearing was 159 deg (SSE). The camera stands on the
**+Z side** (NNW of the crossing) and looks along -Z.

**Inner nodes** (each one mesh; primitives = materials): `Ground`, `Roads`, `Crossings` (zebra stripes,
centre dashes), `Sidewalks`, `Buildings` (`Facade` + `Roof`), `Props` (rooftop AC units, tanks,
antennas, plant rooms, station lights), `Signs`, `Screen_01`..`Screen_08`, `Rail`, `Structures` (viaduct
decks, pillars, station canopy), `StreetFurniture` (lamps, signals), `Trees`, `Beacons`, `Water`.
About 27 draw calls for the whole inner zone (no instancing; trees, lamps merged).

**Inner materials:** `Facade` (base + ORM + normal + emissive atlas, 16x24 cells of one window each,
emissive strength 1.3 on glass-less facades; lit windows are about 15-25% of cells), `Roof`, `RoofProps`, `Concrete`, `Ground`, `Asphalt` (wet roughness variation),
`Pavement`, `Paint`, `Sign` (emissive atlas, strength 3, abstract glyphs only), `Screen` (emissive,
strength 0.9), `Lamp`, `SignalRed`, `SignalGreen`, `Metal`, `RailMetal`, `Ballast`, `Foliage`, `Water`,
`Beacon` (red aviation lights, strength 8). Vertex colour (COLOR_0) tints facades, roofs, trees, ground.

**`Screen_*`**: flat quads (the blank video panels) with UV 0-1 over the whole face, facing the
crossing, 15 x 8.4 m (16:9) or 6 x 10.7 m (portrait). The site may replace the `Screen` map/emissiveMap
with a canvas or video texture per node (clone the material first).

**Outer tiles** are untextured in the GLB (one `OuterFacade` material per tile with UVs into the shared
atlas): set `material.map = atlasBase`, `material.emissiveMap = atlasEmissive`, `emissive = white`,
`emissiveIntensity = 1.2` on `OuterFacade` (see `manifest.json` `outerAtlas`). Other outer materials:
`OuterRoof`, `OuterGround`, `OuterRoad`, `Foliage`, `Beacon`. Nodes: `Ground`, `Roads`, `Buildings`, `Rail`,
`Trees`, `Beacons`, `Structures`. Ground is 0.4 m below the inner ground so the two overlap safely.

**Detail zones.** Inner = buildings within 300 m plus towers >= 75 m up to 480 m (per-window quads,
parapets, rooftop clutter, signs). Outer = 4x4 window macro cells (darker, recede in fog).

**Textures** are WebP (no `toktx` on the build machine, so no KTX2). The inner atlas is 2048 x 3072 for
base and emissive (ORM and normal half size), about 130 MB of GPU memory with mips: fine on desktop,
too heavy for the low tier (use the Lite plates there).

**Camera points for this layout** (site space, metres): hero (30, 38, 56) looking at (-10, -3, -250),
20 mm lens (36 mm sensor); high aerial (140, 230, 760) looking at (0, 95, -250); street level at the
crossing edge (-15, 3.6, 30) looking at (10, 45, -300). Sight lines at y = 3 m are open toward -Z only
from about x = -30..-15 at z = 30; at y = 35-70 m the crossing is visible from z = 50-110, x = -105..-60
and x = 15..105. Avoid z > 150 below y = 100 m: the camera is inside buildings there.
**Moon** (still made in code): at about (15, 1620, -7000), about 14 deg wide, so it sits 13 deg above
the horizon behind the tower cluster; from the hero camera it appears between the towers.

Attribution (show on screen and in the README): "Map data (c) OpenStreetMap contributors (ODbL).
Elevation: NASA SRTM." Lamp positions for renders are in `world/data/lamps.json` (not shipped).

The **moon, fog, sky, leaves and slash** are made in code (shaders and sprites), not in Blender.

## Camera path (shared)

Since the realistic city (2026-12-13) the intro camera stays close to the crossing so the
city web chunk can stay small (`WORLD.cameraPath` / `lookPath` in `lib/intro/assets.ts`):
1. (40, 160, 150) looking at (−20, 100, −400): high above the street behind the crossing,
   the tower cluster and moon ahead.
2. (60, 75, 95) looking at (−15, 50, −330): craning down.
3. (30, 38, 56) looking at (−10, 10, −250): the hero view.
4. (−12, 4, 30) looking at (5, 35, −300): street level at the crossing edge; the card appears.
5. (0, 2.4, 10) looking at (0, 13, −90): the standoff push; the samurai stands at (0, 0, 0).

The moon sits about (330, 215, −1800), radius 280 m (≈ 18° of view), low behind the towers and
off to the right so it rises beside the card (not behind it) in the standoff and the draw.
The airship drifts from about (−430, 190, −620) to (380, 150, −430).
The old wide flyover from (0, 220, 900) is gone: it would need the whole city.

## Lite-tier plates and key art (`public/images/intro/`)

Rendered in Blender from camera view 3 (street level), 16:9 and 9:16, as transparent
WebP layers so the site can parallax them:

| File | Content |
|---|---|
| `plate-far-{16x9,9x16}.webp` | `CityFar` + `Landmark` |
| `plate-mid-{16x9,9x16}.webp` | `CityMid` + `Neon` |
| `plate-near-{16x9,9x16}.webp` | `CityNear` + `Road` |
| `airship.webp` | airship alone, transparent, 3/4 view |
| `katana.webp`, `card-left.webp`, `card-right.webp` | transparent cut-outs |
| `samurai.webp` | transparent silhouette |
| `keyart-{16x9,9x16}.webp` | full composite with a red moon and sky gradient, empty space in the centre for the title (Static tier and OG fallback) |

Budget: all lite files together ≤ 1.5 MB; 16:9 plates at 1920 px wide, 9:16 at 1080 px wide.

## Notes from the build (as delivered)

- `city.glb` has 6 nodes but 13 primitives (draw calls): each layer has `Concrete` + `Windows`, `Neon` has 3, `Landmark` 2, `Road` 2. Slightly above "12"; still well inside the 120 budget.
- `Road` also carries the whole ground plane (`RoadWet`); there is no ground in the layer nodes.
- `Windows` uses an 8x16-cell window texture (base + emissive, webp). `CardFront`/`CardBack` have no texture in the GLB; the site assigns them.
- Samurai holds the sword with his left hand (+X side). The airship `Panel` is on the +Z flank, 40 m x ~9 m.
- Lite plates and key art now come from the realistic city: `make -C world plates` (world/blender/render.py) then `python world/scripts/plates_webp.py` (lossy alpha; total plates+keyart about 1.3 MB). Layers are rendered without haze; the site adds fog.
