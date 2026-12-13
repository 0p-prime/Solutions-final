# 11 · Handoff (end of session 1, 2026-12-13)

Start here in a new session. Read `CLAUDE.md`, then this file, then `docs/10-decisions.md`.

## Where things stand

| Area | State |
|---|---|
| Stage 0: foundations | Done. Next.js 16 (App Router, static export), Tailwind v4 tokens, fonts, `lib/gsap.ts`, `lib/motion.ts`, Lenis, quality tiers + dev overlay, zod data loaders, `/styleguide` |
| Stage 1: design system + shell | Done. `components/ui/*`, Nav (transparent over hero, mobile slash menu), Footer, all routes incl. 23 event pages, GAME OVER 404, `/credits` |
| Home scroll landing (pulled forward) | Built in `app/page.tsx`, `components/sections/home/*`, `components/three/*`, `lib/intro/*`. Loader → fog → crane down over the crossing (moon, airship) → card → standoff → draw → slash → title → 4 suit chapters → visa strip/CTA. Lite (2.5D plates) and Static tiers. City = realistic web chunk; katana, samurai, card, airship still the first, stylised models |
| Realistic models | City (web chunk), `katana_v2` and `samurai_v2` **wired in** (session 2, see below); card and airship still stylised |
| Stages 2–7 | Not started (Stage 2 content pages are only placeholders) |

Checks at hand-off: `npm run lint`, `npm run typecheck`, `npm run build` pass.

## Realistic assets (the client's plan: `tokyo-mini-city-steps.md`)

| Asset | Web file | Source / rebuild | Notes |
|---|---|---|---|
| Katana | `public/models/katana_v2.glb` (17.7k tris, 1.26 MB, clips `Draw`, `Sheathe`) | `scripts/blender/katana_hero.py`, `katana_game.py`, `katana_tex.py`; hero `.blend` in `assets-src/` (git-ignored) | Needs a strong env map in three.js so the mirror blade reads dark. Extra materials `KatanaIron`, `KatanaSageo` |
| Samurai | `public/models/samurai_v2.glb` (LOD0 56.5k / LOD1 17.1k / LOD2 5.5k, 3.09 MB, clips `Idle_Wind`, `Standoff`, `Draw`, node `KatanaAttach`) | `scripts/blender/samurai_v2_*.py` (MPFB2 body; ~15 min bake), design in `docs/reference/samurai-design.md` | Gold needs an env map. Polish left: pale reflection patches on front plates, tube-like hakama, crest blade reads as a spike, bare-looking feet, planar ō-sode from the side |
| Real Shibuya | `public/models/city/inner.glb` + 16 outer tiles `outer_0_0.glb`…`outer_3_3.glb` (4×4 grid) + `manifest.json` | `world/` pipeline (OSM + SRTM, `world/run.ps1`), Blender build in `world/scripts/build_city.py` | Oriented: origin at the crossing, tower cluster/moon toward −Z. 7.9 MB total: inner 5.27 MB / 305k tris (~27 draw calls), 16 outer tiles 83–223 KB. Outer tiles ship untextured: load `outer_atlas_base.webp` as `map` and `outer_atlas_emissive.webp` as `emissiveMap` (emissive white, intensity 1.2) on `OuterFacade`. Camera points, rotation (159°) and `Screen_01..08` panels in `docs/reference/asset-contract.md`. Moon, sky, fog and street lights are Blender-only: recreate them in code. Look settings for renders: `MOONSTR=2.4 XL=0.5 FOG=0.0013 LAMPW=2200 SCRW=3500` with `world/blender/render.py`. Polish left: procedural textures look CG-uniform, blotchy asphalt, low-poly trees, flat roofs, coarse 30 m terrain |
| Lite plates + key art | `public/images/intro/*.webp` | `scripts/blender/render_plates.py` / city pipeline | Re-rendered from the realistic city (0.63 MB). Plates have no haze: the site adds fog |

**Session 2:** the site now loads the city **web chunk** `public/models/city/crossing.glb` (3.28 MB, 154k tris) + streamed `crossing_far.glb` (0.45 MB) + outer atlas: 4.3 MB in all, cut to what the new close-in camera path sees (`build_city.py --chunk`, `export_web.py --chunk`; rules in `docs/reference/asset-contract.md`). The full city stays in the repo, unused by the site. Checked at 1440×900 and 390×844 on the laptop GPU (Radeon 780M): about 55–60 fps once loaded, no visible chunk edges.

Also session 2: the hero katana is `katana_v2`; its `Draw` clip is scrubbed by scroll (rest pose is sheathed), then the empty sheath drops away; it sits a little further from the camera (`INTRO_DEPTH` −4.2, was −3.4) to fix the oversized draw. The samurai is `samurai_v2`: LOD by camera distance (< 14 m LOD0, < 40 m LOD1, else LOD2), `Idle_Wind` → `Standoff` → `Draw` blended by scroll, and its own `katana_v2` on `KatanaAttach` (shifted so the sheathed tsuba sits on the attach, `Draw` scrubbed in step). `lib/intro/env.ts` gives materials their own env strength (three.js ignores `envMapIntensity` under `scene.environment`): katana steel 1.6, samurai armour 1.0, city 0.3. `Asset` clones with SkeletonUtils and passes the clips.

Old stylised files still loaded: `airship.glb`, `card.glb`. `city.glb`, `katana.glb`, `samurai.glb` are no longer loaded (kept).
`airship.glb` and `card.glb` have no realistic versions yet.

Latest review renders (scratchpad, may be cleared): `city_real/sheet_v2.png`, `samurai_real_v2/sheet.png`, `katana_hero_v2/sheet.png`, `katana_v2/compare_drawn.png`.

## Next steps (suggested order)

1. **Integrate the realistic models into the landing** (`lib/intro/assets.ts` manifest): ~~city tiles with streaming~~ (done as the web chunk; the camera path was re-tuned with it), ~~`katana_v2` with its `Draw` clip, `samurai_v2` with LODs + clips and the katana on `KatanaAttach`; add an environment map~~ (done; samurai armour textures are 4096² and heavy for GPU memory, consider 2048² for the medium tier); re-tune camera path for the real layout (camera NNW of the crossing looking SSE), lights, fog and post. Keep ≤ 15 MB high tier, 60 fps.
2. Landing fixes found in review: the drawn katana is oversized at the draw beat; the card looks square instead of 2.5:3.5 (`card.glb` has no UVs, projected in code); Lite tier GSAP "target not found" warnings; first-load JS 262 KB vs 250 KB budget.
3. Realistic airship and card (Blender), or restyle them to match.
4. Seal/logo: the current mark reads like a "prohibited" sign; design a proper hanko seal (Stage 6 favicon/seal set).
5. Roadmap: Stage 2 (events filters/search in URL, event detail sections, sponsors/team/gallery/FAQ, team page with the video-1 technique), Stage 3 (slash route transition, card → event transition from video 3, cursor, sound), Stage 6 extras, Stage 7 launch.

## Waiting on the club (`docs/09-open-questions.md`)

Fest dates and deadline, final 2K27 events and Unstop links, event details, sponsors, team, gallery photos, FAQ/contact/socials, domain. `data/site.json` carries 2K26 figures (25+ events, INR 8 lakh+, 11,491 registrations, "6 days", AIT address) that need confirming.

## Working notes

- Reference videos: breakdowns in `docs/reference/video-*.md` (1: team gallery/lower home, 2: hero chapters, 3: card → event transition).
- Blender 5.3.1: `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`, headless `-b --factory-startup --python-exit-code 1 -P <script>`; GPU RTX 5050 (Cycles OptiX).
- Optimise GLBs with the flags in `scripts/blender/build.sh` (`--join false --palette false --instance false --flatten false`, add `--simplify false` for baked meshes) or names get lost.
- `toktx` isn't installed, so textures are WebP, not KTX2.
- Agents in session 1 were Sonnet subagents with strict file ownership and explicit `git add <paths>`.
