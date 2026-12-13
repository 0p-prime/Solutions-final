# Samurai design sheet (step S1)

Status: **design for client review, nothing final is modelled yet.** Blockout script:
`scripts/blender/samurai_blockout.py` (renders front, side and a red-moon silhouette).
Reference sources and licences: `refs/armour/SOURCES.md` (Met Open Access, CC0).

## Concept

A lone, travel-worn warrior in **late-13th-century ō-yoroi-inspired armour**: a boxy, heavy
suit of black lacquered plates laced with deep blood-red silk, giant square shoulder
plates, a flared helmet with a gold crest, and a half-mask hiding the face. He is calm,
sharp and dangerous (no gore). A long red-and-black scarf carries the wind. He is
**original**: no game character, clan armour or crest is used. The Met pieces are only
anatomy and construction references.

## Colour scheme (matches docs/02 palette)

| Part | Colour |
|---|---|
| Plates (kozane rows) | black lacquer `#15171C`, worn edges `#2A2C33` |
| Silk lacing (odoshi) | blood red `#C8102E`, thin red bands between plate rows |
| Fittings, crest, rosettes, helmet ridges | aged gold `#C9A45C` (metallic, scuffed) |
| Under-layers (hakama, sleeves) | ink-indigo `#1B1D26` |
| Cloth (obi sash, tabi) | off-white `#D9D2C0`, slightly dirty |
| Scarf | red `#B00E28` fading to ink black `#0B0C10` at the tail |

## Original crest (maedate): "Blade and Moon"

A thin gold **crescent moon, opening upward, cradling a single upright blade** that rises
above it. It ties to the brand (red moon + katana, "Way of the Blade"), reads clearly as a
silhouette against the moon, and is a simple geometric seal that also works as the site
card-back / favicon motif. It is not based on any game crest (those use horns or
clan mon). Mounted on the helmet front like a Met maedate, with a short gold stem.

## Armour breakdown and reference per element

| Element | Design | Based on (Met ID) |
|---|---|---|
| Dō (cuirass) | tall barrel torso, ~11 rows of black plates, red lacing, gold-edged chest plate, nodowa collar | 22506 / 35694 (ō-yoroi of Ashikaga Takauji, 14th c.), 23025 |
| Kusazuri | 8 stepped skirt panels, 5 rows each, flaring out, gold hem pieces | 22506, 35694 (stepped, tapering skirt) |
| Ō-sode | two large square layered shoulder plates, 6 rows, gold edges and rosette | 22506, 35694 (large flat sode) |
| Kote | iron-plated sleeves on indigo cloth, gold elbow cups, plated gauntlets | 24975, 22606 (gusoku sleeves) |
| Haidate | banded thigh guards over wide hakama | 894753, 22606 |
| Suneate | iron shin guards, gold top edge, red cord | 35721, 24975 |
| Kabuto | riveted/ridged bowl (gold suji ridges), small visor, hoshi-style gold fittings | 35770 (hoshi kabuto in 13th-c. style), 22158, 27588 |
| Shikoro | 4 flared laced rows, open at the front so the mask shows | 35770, 22674, 22097 |
| Fukigaeshi | turned-back side wings, red inside, gold edge | 35770 (round gold-fitted wings) |
| Menpō | dark iron half-mask over the lower face, red cord, gold nose ridge; no face visible | 22520, 24168, 22602, 22674 |
| Footwear | off-white tabi, straw waraji | 894753 |

Historical note: the plan says a tachi (edge-down) is period-correct, but the client's
katana (edge up, left hip) is kept for website consistency.

## Flowing element

A **long scarf plus a shorter second tail**, knotted at the neck and streaming
backwards and to the side. Red at the root, going to ink-black at the ends, with tapered,
torn tails. Cloth simulation with a wind force, baked to a loop. Short obi sash tails
at the waist add small secondary motion.

## Weapon

Katana at the **left hip, edge up**, tsuka forward, saya running back and down: black
lacquer saya, gold fittings and kojiri, **red silk handle wrap** (the existing katana
model is reused, see the katana task). The right hand rests on the hilt, left hand on the saya.

## Poses (3)

1. **Still in the wind:** feet shoulder width, right hand on the hilt, scarf and sash
   streaming, small head tilt. (This is the blockout pose.)
2. **The draw:** hips lowered, left hand pulls the saya back, right hand draws the blade
   about one third out, weight forward. Matches the katana draw animation (1.2 s).
3. **Standoff:** side-on, wide low stance, blade held in front low, edge toward the
   opponent, scarf trailing.

## Web budget plan

- Web mesh **at most 60k triangles**: body and cloth 12k, armour plates 30k (plate rows as
  geometry only on silhouette-critical parts, the rest baked to normals), helmet and crest
  8k, scarf 4k, katana 6k (shared asset).
- Textures **2K standard, 4K only for the dō/helmet atlas**; one armour atlas, one cloth
  atlas, one scarf atlas. Baked normal, AO, ORM (packed), colour. KTX2 plus Meshopt.
- **LODs:** LOD0 60k, LOD1 25k, LOD2 8k (silhouette plus crest). Hero Blender version
  can be several million triangles with true kozane, then baked down.
- Scarf: baked bone chain or morph loop for the web (no runtime cloth sim).

## Build plan and risks (honest)

| Step | Headless feasibility |
|---|---|
| MPFB2 body | Install of an add-on and generating a body headless is untested and fiddly. **Fallback: a clean stylised body from primitives** (almost invisible under armour, only hands and neck show). |
| Under-cloth cloth sim | Works headless (`bpy` cloth + bake). Needs tuning and cleanup. Medium risk. |
| Procedural kozane plates | **Very feasible**: scripted rows (the blockout already does stripes), instanced plates with lacing, bevels and worn-edge masks. Highest quality-per-effort. |
| Scarf cloth sim | Feasible (cloth plus wind, bake loop). |
| Sculpt pass (folds, dents) | **Not achievable headless by hand.** Substitute with procedural displacement, noise and edge-wear masks baked to normals. |
| Rig and poses | Rigify headless is possible but the generated rig needs checking. A simple custom armature with 3 saved poses is safer. |
| Bakes (normal, AO, curvature) | Feasible with Cycles on the RTX GPU. |

Realistic expectation: armour (the hero read) can look genuinely good. The body and face
stay hidden, so the weak points are cloth under-layers and hand/neck detail.

## Build status (v2, realistic)

Built by `scripts/blender/samurai_v2_*.py` (hero, extras, bake, export, poses, render, verify;
`optimize_samurai.sh`). Hero scene: `assets-src/samurai_v2_hero.blend`. Web asset:
`public/models/samurai_v2.glb` (nodes `Samurai_LOD0/1/2` skinned to one armature, `KatanaAttach` empty at the
tsuba: +Y = blade direction, +X = edge, bound to the pelvis bone; clips `Idle_Wind`, `Standoff`, `Draw`).
Main pose: right hand on the hilt, left hand on the saya (as in the approved sheet).

### Draw and resheathe (v2.2, December 2026)
The site no longer uses the clips inside `samurai_v2.glb` or the katana's own `Draw` clip for
the samurai. In v2.1 the whole katana, scabbard included, sat on `KatanaAttach` while the
katana's clip slid the blade out and the right hand stayed at a fixed point. Also, the attach
node's three.js frame put the blade along its -Z while the katana model lies along its +Y, so
the blade ran across the hips. Together these made the sword look as if it came out of his
body, and there was no resheathe.

`scripts/blender/samurai_v2_anim.py` now authors the motion and writes
`public/models/samurai_v2_anim.glb`. That file holds the armature only, with the clips
`Idle_Wind`, `Standoff`, `Draw` and `Sheathe`, every frame baked. It adds two control bones
under the pelvis:
- `SwordCtrl` carries the blade assembly.
- `SayaCtrl` carries the scabbard.

Both bones rest on the old KatanaAttach, with +Y along the blade and +X the edge, which is the
katana model's own frame. The hands are solved from the sword's path, not the other way round.

The motion follows standard iaido technique (seitei style):

- **Draw**
  1. Koiguchi no kirikata: the left thumb frees the guard.
  2. Nukitsuke: the blade stays on the scabbard axis until the tip clears the mouth. The left
     hand pulls the scabbard back and turns it edge-outward (saya-biki).
  3. The tip sweeps across the front into a level cut to the right-front.
  4. Zanshin.
- **Sheathe**
  1. Chiburi: the flick.
  2. Noto: the back of the blade is laid on the left hand at the mouth and slides across it.
     The right hand draws out to the right-front until the tip reaches the mouth; this is the
     draw's release pose, mirrored in time.
  3. Insertion along the scabbard axis while the scabbard comes forward and turns back edge-up.
  4. The guard seats.

`Sheathe` starts on `Draw`'s last frame and ends on its first. Every clip keeps the standoff
legs and hips. `--render DIR` writes check strips (front, left and top) with stand-in blade
and scabbard boxes. The script reports the worst wrist miss per clip (0 cm for Draw, 2 cm for
Sheathe).

In three.js, `components/three/samurai-katana.tsx` adds the two bones to the pelvis and puts
two katana clones on them: the blade parts on SwordCtrl and the scabbard on SayaCtrl. Each
clone is laid out sheathed from frame 0 of its own Draw clip, because its node rest pose has
the blade drawn.

Timing:
- **Intro:** the draw runs over p 0.58 to 0.68 and the resheathe over 0.80 to 0.93 (under the
  title). It then eases back to the idle sway.
- **Home showcase:** the draw runs over p 0.55 to 0.74 and the resheathe over 0.79 to 0.97.

### Realism pass (v2.1)
- Kozane are now solid, contiguous, tilted lacquer lames (shingled, per-plate tilt); red silk shows only as thin, slightly irregular vertical cords, with crossed hishinui knots on each bottom row.
- Maedate reduced to ~34 cm above the helmet, mounted on a seat at the brow; crescent tips trimmed. Visor deepened, dark iron face-void liner, sculpted dark-iron half-menpo with red interior lip.
- Under-layers added (KimonoSleeve_L/R, KimonoCollar, KimonoSkirt) plus a sharply pleated hakama. O-sode smaller and angled; scarf hand-directed (no droopy relax sim).
- Web note: the baked gold/iron flat tiles use metallic 0.55 (gold #dcb66a) so the crest does not go black without an environment map; add an env map (e.g. RoomEnvironment / the night HDR) in three.js for full metal sheen.
