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
| `card.glb` | `CardLeft`, `CardRight` | 2.5 × 3.5 m, 0.02 m thick, 12 px-equivalent rounded corners (≈ 0.12 m radius). Origin at card centre, front faces **+Z**. Split line: straight diagonal from (−1.25, −0.9) to (1.25, 0.9) in card space (bottom-left → top-right). Each half's origin stays at the card centre so both start aligned | < 1.5k tris | `CardFront`, `CardBack`, `CardEdge`. UVs: front and back each fill 0–1 over the whole card (halves share the mapping so textures line up across the cut) |
| `airship.glb` | `Envelope`, `Fins`, `Gondola`, `Panel`, `Lights` | ≈ 80 m long along **+X**, origin at envelope centre | ≤ 6k tris | `AirshipSkin` (dark grey-blue), `AirshipTrim` (gold), `AirshipPanel` (emissive, UV 0–1, the site draws the visa countdown into it), `AirshipLights` (red emissive nav lights) |
| `samurai.glb` | `Samurai` | ≈ 1.8 m tall standing at origin, facing **+Z**, feet at y=0. One calm ready stance (hand on sheathed sword at left hip). Faceless, readable as a silhouette | ≤ 4k tris | `SamuraiCloth` (near-black, rough 0.9) |
| `city.glb` | `CityFar`, `CityMid`, `CityNear`, `Landmark`, `Neon`, `Road` | Empty Tokyo at night. A large **scramble crossing at the origin** on the XZ plane. Buildings 15–250 m tall spread to about ±800 m, denser and taller toward −Z (the moon side). `Landmark` = one generic red/white lattice broadcast tower (≈ 300 m) at about (−180, 0, −650). `Neon` = all sign meshes (merged). `Road` = the crossing, white stripes and wet-look road | ≤ 120k tris total; **each node one mesh** (merge per layer) so the city is ≤ 12 draw calls | `Concrete` (dark, rough), `Windows` (emissive with a window-grid texture or vertex colours, mostly dark with a few lit), `NeonCyan`, `NeonMagenta`, `NeonRed` (emissive), `RoadWet` (dark, rough 0.3), `RoadPaint`, `TowerRed`, `TowerWhite` |

The **moon, fog, sky, leaves and slash** are made in code (shaders and sprites), not in Blender.

## Camera path (shared)

The site's intro camera runs roughly through these points (metres), so the city layout
must look good from them:
1. (0, 220, 900) looking at (0, 80, 0): high wide view, the moon low over −Z.
2. (60, 90, 380) → (20, 30, 140): gliding down between towers.
3. (0, 6, 40) looking at (0, 40, −400): street level at the crossing edge, the moon and
   airship framed above the towers; the card appears here and the samurai stands at
   (0, 0, 0).

The moon sits about (0, 160, −1800) and looks huge (≈ 25° of view).
The airship drifts from about (−400, 260, −500) to (300, 240, −350).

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
- Lite plates are rendered by `scripts/blender/render_plates.py` then `plates_to_webp.sh`.
