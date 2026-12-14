# 05 · 3D, performance and assets

## Performance tiers (adaptive)

Detect once on load (`lib/quality.ts`) and expose through a React context. Re-check if
FPS stays low (drei `PerformanceMonitor`), and step down a tier automatically.

| Tier | Who | What renders |
|---|---|---|
| **High** | Desktop/laptop with a decent GPU | Full real-time intro scene, bloom + film grain + vignette postprocessing, particle leaves (≤ 3k), DPR up to 2 |
| **Medium** | Weak laptops, strong phones/tablets | Same scene, fewer particles (≤ 800), no bloom (fake glow sprites), DPR 1.5 |
| **Lite** | Most phones, low-memory devices, `saveData` on | 2.5D intro: image plates + few textured planes, 2D ink slash, DPR 1–1.25 |
| **Static** | No WebGL or reduced motion | Still key-art image, CSS-only effects |

Signals to choose a tier: `matchMedia('(pointer: coarse)')`, `navigator.hardwareConcurrency`,
`navigator.deviceMemory`, `navigator.connection.saveData`, WebGL renderer string,
viewport width, and a short FPS sample after the first frames.

**Stepping down never leaves 3D (December 2026).** A sustained frame-rate dip first lowers
the canvas resolution, then steps High down to Medium; a page that started in 3D stays in
3D, so the katana and the chapters look the same on every device. Lite and Static are only
chosen up front (phone, low memory, save-data, no WebGL, reduced motion).

**Lite tier chapters.** Phones get the same hero katana in the suit chapters: a small canvas
with only the katana (`components/three/KatanaStage.tsx`, no city), mounted when the
chapters come near. Save-data and software renderers keep the SVG katana.

## Load path (December 2026)

The page never waits for the 3D. Measured in Edge at 1463×800, DPR 1.75, Radeon 780M: the
loader used to close after 12.8 s, now after ~3 s on a first visit and ~2 s on a repeat
visit (the 3D is live at ~6 s and ~3.5 s). How:

- **Loader:** closes as soon as the tier is known (`HomeExperience`). The intro opens on
  black, so the scene fades in underneath when it is ready.
- **Early downloads:** on desktop-class screens the 3D chunk and every model file start
  downloading at first paint (`sceneFileUrls()` in `lib/intro/assets.ts`). They download
  only, without decoding, so nothing blocks the loader. Models are cached for 7 days
  (`vercel.json`).
- **Scene built after the loader:** the canvas mounts once the loader has opened, so building
  it never stalls the loader's cut.
- **Shaders compiled off the main thread** (`lib/intro/warm.ts`). The scene's content stays
  hidden until `compileAsync` (KHR_parallel_shader_compile) has linked every program. When
  post-processing is on, programs are compiled with an offscreen target bound, to match
  the composer. Then textures upload two per frame. Post-processing stays off until its own
  passes are compiled the same way. A model that streams in later is hidden until its
  programs are ready. Before this, the first frames blocked the main thread for 4–6 s on
  D3D11.
- **No download chains:** every model and the skyline atlas are requested at once, not one
  Suspense step at a time.
- **Samurai textures at 2048 on every tier** (`samurai_v2_med.glb`). The 4096 copy cost ~1 s
  of upload and is no longer loaded.
- **Showcase armed later:** the home showcase arms once the intro scene is warm
  (`sceneWarm` in `lib/intro/store.ts`), so its own warm-up finds its models loaded.

## Budgets (hard limits)

| Item | Budget |
|---|---|
| JS on first load (home, gzip) | ≤ 250 KB, excluding lazily loaded 3D chunk |
| 3D chunk (three + R3F + scene) | Lazy-loaded after first paint, ≤ 350 KB gzip |
| Intro assets, high tier | ≤ 15 MB total, streamed: inner zone first (decided 2026-12-13, doc 10). The city is the 2.5 MB web chunk (`crossing.glb` 1.9 MB first, then `crossing_far.glb` + atlas), not the full 8.1 MB city |
| Intro assets, lite tier | ≤ 1.5 MB total |
| Draw calls in intro | ≤ 120 high, ≤ 40 medium |
| Triangles on screen | ≤ 300k high, ≤ 80k medium |
| Textures | KTX2 (Basis) compressed, max 2048² high, 1024² lite |
| Lighthouse mobile | Performance ≥ 80, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 95 |
| Core Web Vitals | LCP < 2.5s, CLS < 0.05, INP < 200ms |

## Scene plan (high tier)

- **City:** stylised, not photoreal. Low-poly blocks with emissive window/neon textures,
  wet-road reflections faked with a mirrored texture or `MeshReflectorMaterial` only on
  high. Built from a few instanced building modules.
- **Atmosphere:** exponential fog, a gradient sky, drifting fog planes, subtle film grain.
- **Card:** a thin rounded box with front/back textures; split effect = two halves with
  an alpha-cut shader along the slash line.
- **Samurai:** silhouette mesh or a simple rigged model with one idle pose; dark, rim-lit
  in red/gold. No faces.
- **Katana:** a separate optimised model (≤ 10k tris), metallic material with an
  environment map; gleam = animated highlight in the shader or a moving light. Finish
  (doc 10): dark steel blade with a bright temper line, gold tsuba, red-wrapped handle.
  The same model carries the four suit chapters after the intro.
- **Leaves/petals:** instanced quads with a wind noise function on the GPU.
- **Slash:** a screen-space ink-stroke shader or a trail mesh (see `threejs-procedural-vfx`).
- **Post:** bloom (selective on neon, blade), vignette, grain, light chromatic aberration
  only at the slash moment. Tone mapping ACES or AgX with a slight teal-red grade.

## Asset pipeline

Decided (doc 10): models are **built by Claude Code in Blender** with Python scripts run
headless (`blender -b -P scripts/blender/<model>.py`), stylised clean low-poly. Scripts
live in `scripts/blender/` and are committed so every model can be rebuilt. Sourced
models (step 1) are only a fallback.

1. Source models from **Sketchfab (CC0/CC-BY), Poly Haven, Quaternius, Kenney** etc.
   Check the licence before downloading. Record title, author, URL and licence in
   `CREDITS.md` immediately.
2. Clean in Blender: delete hidden parts, merge materials, bake lighting/AO where
   useful, keep one texture set per object.
3. Export glTF/GLB. Optimise with `gltf-transform` (`dedup`, `prune`, `weld`,
   `simplify` where acceptable, `draco` or `meshopt` compression, `ktx2` textures).
4. Put final assets in `public/models/` and `public/textures/`; raw sources stay out of
   the repo (or in a separate `assets-src/` folder that is git-ignored).
5. Preload only what the current tier needs. Use drei `useGLTF.preload` for the intro.
6. Make the lite-tier image plates by rendering the high-tier scene (or Blender) to
   images at fixed camera positions.

## Gallery stage (`/gallery`)

- `public/models/camera.glb`: original 35 mm SLR, `scripts/blender/camera.py`
  (`scripts/blender/build.sh camera`), ~29k tris, ~250 KB (meshopt + quantised, one 512²
  WebP leatherette normal map). Real size in metres, lens along +Z; nodes `SLR` (opaque,
  10 materials) and `LensGlass` (two alpha-blended glass elements). The lens is hollow:
  baffled inner barrel, seven-blade iris, dark rear disc, for the dolly into the lens.
- Frames are `meshBasicMaterial` rounded planes in the same scene (real depth, fog falloff),
  decoded off the main thread with `ImageBitmapLoader` and downscaled to 1024 px wide.
- Same warm-up rules as the home showcase: frameloop `never` until every texture is
  uploaded (one per frame) and `compileAsync` has linked the programs, then one frame;
  a poster still covers the canvas until then. `canvasDpr(1.5)` pixel cap.
- Lite/phones: stills of the stage (`public/images/gallery-stage/`), no WebGL.

## R3F rules

- One `<Canvas>` for the intro, mounted only on the home page; unmount and dispose on
  route change. Other pages use DOM/CSS effects, not WebGL. Exception (doc 10,
  2026-12-13): the `/gallery` stage has its own canvas.
- Never set React state inside `useFrame`; mutate refs.
- Instancing for repeated meshes; share materials and geometries.
- Pause rendering when the canvas is off-screen or the tab is hidden.
- All 3D work is wrapped in an error boundary that falls back to the Static tier.
