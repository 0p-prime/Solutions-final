# Reference video 2 - hero + scroll-driven 3D (analysis)

Source: Screen Recording 2026-12-13 132450.mp4 (22.9 s). Frames: C:/Users/Ritik/AppData/Local/Temp/claude/s/102573886337/scratchpad/v2/f_NNN.jpg (2 fps; time = (NNN-1)/2 s). Technique only; no brand/text/imagery to be copied.

## Summary
A dark cinematic one-page story. The recording starts AFTER any loader (no loader captured; do not infer one). The hero is a flat, graded key-art plate with a huge serif title, tagline, and a "scroll" cue. Scrolling dissolves the plate to near-black, and a single 3D katana (a real PBR model on black, with drifting ember particles) becomes the persistent hero object. It is NOT a pinned timeline of one scene: it is a series of full-viewport chapters where the sword lerps between poses (horizontal with a gold lens-flare glint -> tilted -> near-vertical blade close-up -> upright hilt/tsuba with purple-blue sparkle) while the text block swaps sides and a ghost chapter number (01-08) sits behind. Camera is effectively fixed; the OBJECT rotates/translates/scales per chapter (blade sweeps in from the left edge, then crosses the frame). Motion is smooth and heavy (lerped/damped, scrubbed by scroll), with long calm holds on each chapter. A live-action video interlude (fast fade/zoom) and a red-gradient finale with a gold CTA exit the scene. Colour grade: crushed blacks, warm red/ember vignette, gold accents, film grain feel.

## Beat-by-beat (approx.)
- 0.0-1.5 s (f_001): Hero. Title ~15% from top, tracked gold subtitle, 2-line tagline, small body, "scroll" cue + thin vertical line. Blade already lies horizontally across the lower third, half transparent over the plate. HUD: corner brackets, nav, sound toggle bottom-left, vertical glyph index right. Plate has teal/red split grade, dark vignette.
- 1.5-4.0 s (f_003-f_008): scroll starts. Title/text translate UP and out (parallax faster than scroll); plate cross-fades to black with a warm-lit lattice strip (practical light) sliding past; blade slides in from the left, red-brown, rim-lit blue edge.
- 4-5.5 s (f_008-f_011): Chapter 1 text card rises in (left), kicker row (glyph + hairline + caps label), 2-line serif H2, body, year stamp. Blade horizontal, gold glint/flare on the edge (bloom + streak). Ember particles. Ghost "01" right, ~5% opacity.
- 6-8 s (f_012-f_016): Chapter 2. Text moves to right column; blade rotates to a steep diagonal (~-25 deg) and drifts left to right across screen. Ghost "02".
- 8-10.5 s (f_017-f_021): Chapter 3. Text left; blade now near-vertical, huge and cropped (macro of the steel, fills ~12% width, grain on surface), small red ember spark on the edge. Motion = rotate + scale up.
- 10.5-12.5 s (f_022-f_025): Chapter 4. Tsuba (guard) rolls into frame with iridescent blue/purple sparkle; sword reorients to upright, tip down.
- 12-14 s (f_026): Chapter 5. Hilt (tsuka) upright centred, text left; sword drifts slowly down/up with scroll. Ghost "05".
- 14-17 s: Chapter 6 (text centre-right, red wash in background), Chapter 7 (blade diagonal again, text right).
- ~17.5-18.5 s (f_035-f_037): Interlude: a video plate wipes in from bottom-left as a bright overexposed panel, scales up to full-bleed, then text overlays (caps, smaller).
- 18.5-21 s: Chapter 8 (sword small, tilted, lower-centre; text centre). Background gains red.
- 21-22.9 s (f_043-f_046): Finale. Pure UI: big serif line with red second line, gold button, footer credit. Red ground glow rising from bottom, faint figure plate. Holds still to end: scroll ended, no pin.

## Inferences
- Scrubbed by scroll (everything reverses/pauses when scroll pauses; damped, no autoplay). Easing feels like Lenis lerp ~0.08-0.1 plus ease-in-out between poses. Text uses ~0.6-0.9 s reveal (translateY + opacity, mask on headline).
- Object keyframes per chapter (pose A->B), not one continuous spline. Camera static, perspective ~35-45 deg. Total about 9 viewport-heights of scroll for 8 chapters (~1 vh per chapter, text and 3D change at the same scroll positions).
- Pinned: the 3D canvas is fixed behind (position:fixed or pinned) for the whole story; text blocks scroll normally over it. Exit: canvas fades out into a flat finale section.
- Post: bloom on glints (gold streak flare), heavy vignette, subtle film grain, crushed blacks, no visible fog; particles = tiny emissive points drifting upward.

## Mapping onto our storyboard (pinned ~500vh, progress 0->1)
| Range | Beat | Inspired by |
|---|---|---|
| 0.00-0.08 | Loader hands off: fog parts, card visible; title shell/HUD fade in. Hold. | hero plate + cue (f_001) |
| 0.08-0.20 | Card appears: fades up from fog, slow float, slight y-rotation; scroll cue fades out | hero to black cross-fade (f_003-f_008) |
| 0.20-0.40 | Long hold; katana slides in from frame edge, horizontal, rotates to diagonal; gold glint sweep along edge (bloom spike) | ch.1-2 blade drift + flare (f_011) |
| 0.40-0.55 | Katana draw to strike pose: scale up, near-vertical, camera push-in on spline; ember particles density up; one beat of silence at 0.52-0.55 | ch.3 macro blade (f_020) |
| 0.55-0.62 | SLASH: fast (~0.07 of range, ease-out-expo), red trail, white flash 2 frames, screen shake 1-2% | contrast to reference (it never strikes; we add the one fast move) |
| 0.62-0.78 | Card halves separate along cut (translate +-x, rotate +-6 deg, z push), slow-mo drift; fog floods red glow in the gap | ch.4 tsuba reveal |
| 0.78-0.92 | Title "SOLUTIONS 2K27" reveals in the gap (mask-up, 0.8 s equiv.), then tagline lines staggered; ghost year numerals behind | text block with kicker + H2 (f_011) |
| 0.92-1.00 | Unpin: canvas fades/translates out, grain stays, flat dark section with red-glow ground and CTA | finale (f_044) |

## Implementation recipe
- Lenis (lerp ~0.09, smoothWheel) driving ScrollTrigger via `lenis.on('scroll', ScrollTrigger.update)` and `gsap.ticker.add(t => lenis.raf(t*1000))`, `lagSmoothing(0)`.
- One ScrollTrigger: `trigger: hero, start:'top top', end:'+=500%', pin:true, scrub:1` (scrub smoothing = the damped feel); onUpdate writes `progress` to a mutable ref/store (zustand `getState` or plain object). Never React state for progress.
- R3F `<Canvas dpr={[1,1.75]} gl={{antialias:false, powerPreference:'high-performance'}}>`; in `useFrame` read the ref, `damp` (maath/`MathUtils.damp`) a smoothed progress, derive per-beat `t = smoothstep(a,b,p)`.
- Camera: `THREE.CatmullRomCurve3` (4-6 points, centripetal), `getPoint(ease(p))` and a second curve/lookAt target; keep subtle (push-in + 5 deg drift), the objects do most of the motion like the reference.
- Card: two meshes (left/right halves cut along the slash line, shared UVs, extruded 0.02 thickness) so no runtime CSG; before the slash they sit together (hide seam with the same texture). Split = lerped transforms + `MeshTransmission` not needed.
- Katana: drei `useGLTF` (draco/meshopt), rotation/position via keyframe arrays lerped by beat t. Draw: scabbard (saya) slides off the blade (separate mesh) at 0.20-0.40.
- Slash: a quad with a shader (alpha mask scrolling along u, red core + white hot edge) plus drei `Trail` or instanced streak; trigger purely from t.
- Gleam: gold emissive strip on the blade, `uTime`/progress-driven UV highlight; boosted emissive>1 to bloom.
- Fog: drei `<Environment>`-less; `scene.fog = FogExp2(#07080B, 0.08)` plus 2-3 big soft-noise sprite planes (drei `Cloud`/billboards) drifting; lerp density down at the loader handoff, red point light in the gap.
- Post: `@react-three/postprocessing` EffectComposer `multisampling={0}`: Bloom (luminanceThreshold ~0.9, intensity driven by glint/slash), Vignette, Noise (opacity ~0.06, blend overlay), ChromaticAberration spike on the slash only, optional ToneMapping/LUT for the grade. 
- Particles: drei `Points`/`Sparkles` (embers, count ~150), emissive gold/red.
- Text: DOM overlays, GSAP timeline `paused` with `.progress()` or ScrollTrigger sub-ranges for reveals (SplitText line masks); text is pinned-fixed, not scrolled, since our section is one long pin.
- Perf: `frameloop="demand"` unless in view; `PerformanceMonitor` to drop dpr and disable chromatic/noise.

## Theme adaptation
- Palette: ink #07080B ground/fog, blood red #C8102E only on slash trail, split-gap glow and the "2K27" accent; gold #C9A45C on the katana gleam, tsuba and kicker lines; cyan #3EE6F0 only as sparse HUD (corner brackets, progress tick, coordinates), never on 3D.
- Stillness then strike: reference pacing is gentle everywhere; we compress that into long holds (0-0.40, 0.45-0.55 silent beat), then one fast decisive move (0.55-0.62). Everything after the slash is slow-mo settle. Use ease-in-out for approach, expo-out for strike.
- HUD borrowed: corner brackets, tiny caps labels, ghost numerals at ~5% opacity, vertical index rail.

## Lite tier and fallbacks
- Phone/low GPU (`navigator.hardwareConcurrency<=4`, small viewport, or PerformanceMonitor decline): no Canvas. 2.5D plates: PNG layers (fog back, card left, card right, katana, embers) as absolutely positioned divs with GSAP transforms scrubbed by the same ScrollTrigger (translate/scale/rotate, parallax depths), SVG slash path with `stroke-dashoffset` draw + red glow filter (CSS drop-shadow), CSS grain overlay (tiny tiled noise PNG) and radial vignette. Pin length 300vh.
- prefers-reduced-motion / no WebGL: no pin, no scrub. Static composed key art (card already split, katana gleam frame) + title/tagline visible, scroll normally; only opacity fades <=200 ms. Loader skipped.

## 3D assets for Blender
| Asset | Tris | Notes |
|---|---|---|
| Card (front/back halves, split along slash line) | 0.3k each | thin extrusion, bevel 1 seg, baked texture 2048 (ace/art), UV so both halves align; edge rim material for gold trim |
| Katana blade (kissaki, hamon line, ridge) | 3-4k | Metal 1 / rough 0.25, hamon as normal+roughness map, gold gleam strip UV channel |
| Tsuba (guard) | 1.5k | gold metal, simple relief via normal map |
| Tsuka (grip wrap) | 2k | ito diamond wrap normal, ink-dark cloth, red accent thread |
| Habaki/fuchi/kashira | 0.8k | gold metal |
| Saya (scabbard) | 1.5k | separate mesh, lacquer black, slides off; red inner cut-line |
| Slash trail ribbon | 0.2k | plane strip, UV 0-1 along length, uses custom shader |
| Fog/ember sprites | - | 2-3 seamless noise textures 512, soft-particle alpha |
Total scene budget < 15k tris; textures KTX2/WebP; export glTF with Draco/meshopt; one materials atlas where possible.

## Key frames
- C:/Users/Ritik/AppData/Local/Temp/claude/s/102573886337/scratchpad/v2/f_001.jpg (hero composition)
- C:/Users/Ritik/AppData/Local/Temp/claude/s/102573886337/scratchpad/v2/f_011.jpg (blade with gold glint, text card)
- C:/Users/Ritik/AppData/Local/Temp/claude/s/102573886337/scratchpad/v2/f_020.jpg (blade macro rotation/scale)
- C:/Users/Ritik/AppData/Local/Temp/claude/s/102573886337/scratchpad/v2/f_026.jpg (upright hilt with sparkle)
- C:/Users/Ritik/AppData/Local/Temp/claude/s/102573886337/scratchpad/v2/f_044.jpg (finale exit)
