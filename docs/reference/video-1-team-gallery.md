# Reference video 1 - 3D photo-ring "lens dolly" scroll (for Team gallery + lower home)

Source: `Screen Recording 2026-12-13 132400.mp4` (14.7 s). Technique only; do not reuse the brand, copy, kanji or camera model.
Frames (3 fps, 1280w): `C:/Users/Ritik/AppData/Local/Temp/claude/s/102573886337/scratchpad/v1/f_NNN.jpg`, time = (NNN-1)/3 s.

## Summary
A full-viewport, scroll-scrubbed 3D stage on a near-black warm background. A ring/arc of landscape photo cards is laid out in 3D space
around a hero object (a camera model) at the centre. Cards are tilted (rotateY/rotateZ a few degrees, each slightly different), sit at
different depths, and the near ones are huge and bright while far ones are small and dimmed (depth fog = opacity/brightness falloff).
Scrolling does NOT move the page: the section is pinned and scroll drives a virtual camera (orbit + dolly), so the ring slides sideways
past the viewer, the near cards sweep out the bottom, and finally the camera pushes through the object until the frame is nearly black.
Four "chapters" swap a bottom-left caption (big red glyph + heavy uppercase title + mono subtitle) with a blur-and-fade crossfade as the
scroll crosses thresholds. At the end the dark stage releases and a cream-coloured next section scrolls up from below. Scroll direction is
fully reversible (frames 28-44 replay the sequence backwards).

## Beat-by-beat
- 0.0-3.3 s (f001-f010) Rest state, chapter 1. Three near cards big and bright (centre + left/right at an angle), a back row of 6-8 small dim cards above, object peeking behind. Only a faint mouse-parallax drift. Stillness.
- 3.3-4.3 s (f011-f014) Scroll starts. Camera pulls back/up: near cards slide down and out of frame, back row rises into the middle and becomes the main arc (cards ~25% of former size, evenly spaced, each rotated a few degrees). Object scales up in centre. Title crossfades chapter 1 -> 2 (blur ~8px + opacity, ~0.4 s).
- 4.3-7.0 s (f014-f021) Ring orbits sideways (cards translate left->right, wrap), object rotates ~60-90 deg. Chapter 2 -> 3 title swap at ~f012 and ~f024.
- 7.0-9.0 s (f021-f026) Dolly-in: camera pushes toward the object, it fills the frame, cards are pushed to the edges and out; scene darkens to near-black; chapter 4 title swaps in over blurred text. Side progress ticks (left rail) and a ghost watermark glyph (large, ~6% opacity, right) change per chapter.
- 9.0-9.5 s (f026-f027) Handoff: stage lifts up (translateY) revealing a cream section underneath with a small label and big headline. Stage bottom shows a thin HUD bar (counter, progress dots, timecode).
- 9.5-14.3 s (f028-f044) Scroll back up: exact reverse - camera pulls out, ring returns, titles swap in reverse, near cards sweep back in from the bottom to the chapter-1 rest state. Confirms scrub (progress-bound), not time-triggered.
- Feel: smooth/lerped (Lenis-like inertia), no overshoot; each chapter held ~1.5-2 s of scroll. Text swaps are quick (~0.35-0.5 s), the scene itself is slow and weighty.

## Implementation recipe (Next.js + Tailwind v4 + GSAP + Lenis)
Prefer DOM/CSS 3D; R3F is NOT needed for cards (only the hero object is truly 3D - replace it with a flat blade/card-fan SVG or Lottie-free DOM layer).
1. Section `h-[400vh]` wrapper, inner `sticky top-0 h-svh overflow-hidden` (or ScrollTrigger `pin:true`, `end:"+=400%"`, `scrub:1`). Lenis `autoRaf` + `lenis.on('scroll', ScrollTrigger.update)`; `gsap.ticker.lagSmoothing(0)`.
2. Stage: `perspective: 1400px; perspective-origin: 50% 40%`. Child `.world` with `transform-style: preserve-3d`. Each card absolutely placed with `transform: translate3d(x,y,z) rotateY(ry) rotateZ(rz)`; z from -1200..0 for depth, rz random +/-4deg seeded (not Math.random at render: avoid hydration mismatch).
3. Single master timeline `tl = gsap.timeline({scrollTrigger:{trigger, start:'top top', end:'+=400%', scrub:1, pin:true}})` animating the `.world` (camera): `z` (dolly), `x` (slide ring), `rotationY` (orbit); position-based labels per chapter. Per card, depth fog via `opacity`/`filter:brightness()` tied to z (set via gsap.utils.mapRange in `onUpdate`, or CSS var `--d` with `opacity: calc(...)`).
4. Chapters: stacked captions; ScrollTrigger per chapter (`onEnter/onEnterBack`) plays a short (0.4 s) swap: outgoing `autoAlpha:0, filter:'blur(8px)', y:-12`; incoming `SplitText` chars/words `from {autoAlpha:0, y:24, filter:'blur(6px)'}` stagger 0.02, ease `power3.out`. Time-based, triggered by scroll thresholds (not scrubbed).
5. Easing: scene = linear within scrub (smoothing from `scrub:1` + Lenis); discrete moves = CustomEase "strike" `M0,0 C0.7,0 0.2,1 1,1` (slow start, hard finish).
6. Handoff: next section normal flow with `margin-top:-100vh`/overlap, or animate stage `yPercent:-100` in the last 10% of the timeline. Ghost glyph watermark: `opacity .06`, swap with chapters. Left rail ticks: `scaleY`/colour from timeline progress.
7. Hover (not shown in video, add): card `translateZ(+40px)`, others dim to .6; duotone -> colour via `filter` transition 300 ms.
8. Perf: `will-change: transform` only on cards, images `decoding=async`, `next/image` sizes, max ~14 cards, no per-frame layout reads (cache rects with `ScrollTrigger.refresh`).

## Theme adaptation: Borderland - Way of the Blade
- Palette: stage `#07080B`, text `#EDEAE3`, chapter glyph / progress / hover rim `#C8102E`, hairlines and watermark numerals `#C9A45C`. Cream handoff section becomes paper `#EDEAE3` on ink.
- Cards = playing cards: portrait 5:7 with rounded 10px corners, gold hairline border, rank/suit in corners, photo inside as duotone ink (grayscale + ink/blood mix-blend or SVG feColorMatrix); on hover the original colour fades in and the card lifts (translateZ) with a thin red rim.
- Layout: the ring becomes a fanned/arced hand of cards (rotateZ -12..+12deg, shared pivot below viewport, like a held hand) plus a deep back row. Hero object replaced by a large single "joker"/blade card in the centre or a katana-line SVG.
- "Stillness then strike": hold at rest (state 1) with only 1-2 px mouse parallax; scroll triggers a fast snap between states (CustomEase above) rather than constant drift - i.e. use `scrub` with ScrollTrigger `snap:{snapTo:'labels', duration:{min:.2,max:.6}, ease:'strike'}` so each member lands decisively; captions cut in sharply with a red flash line wipe (`scaleX 0->1`, 0.25 s).
- Captions: member name as the heavy uppercase title, role as mono subtitle, kanji/suit glyph in red; chapter counter "03 / 12" in gold mono.
- Team gallery page: 12-ish members as the ring; centre card enlarges to the "face" card; click opens detail via Flip.
- Lower home variant: same pinned stage but shorter (200-250vh), 3 chapters = Featured games (cards of game art, one per chapter), About (cards rotate to a single stack), Sponsors teaser (logos as small back-row cards, dimmed, brighten on enter). No dolly-through; end with normal-flow handoff to footer. Keep the hero untouched.

## Mobile (390px) and reduced motion
- Mobile: no pinned 3D. Use a vertical stack of cards, each `rotateZ(+/-3deg)` with a simple ScrollTrigger `from {y:60, opacity:0, scale:.94}` (scrub false, once), or a horizontal snap carousel (`scroll-snap-x`, cards 72vw). Disable perspective, hover, mouse parallax; duotone toggles on tap. Chapter titles become section headings.
- `prefers-reduced-motion` (use `gsap.matchMedia`): no pin, no scrub, no blur swaps; render all chapters as static sections with the card grid (2 cols desktop, 1-2 mobile), instant opacity fade only. Lenis disabled (`lenis.destroy()`), keep focus order and visible focus rings; hover colour reveal also on `:focus-visible`.

## Key frames
- `C:/Users/Ritik/AppData/Local/Temp/claude/s/102573886337/scratchpad/v1/f_001.jpg` - rest state: big near cards, back row, caption
- `C:/Users/Ritik/AppData/Local/Temp/claude/s/102573886337/scratchpad/v1/f_014.jpg` - ring state: evenly arced tilted cards, object centre
- `C:/Users/Ritik/AppData/Local/Temp/claude/s/102573886337/scratchpad/v1/f_019.jpg` - orbit/dolly in progress, cards at edges
- `C:/Users/Ritik/AppData/Local/Temp/claude/s/102573886337/scratchpad/v1/f_027.jpg` - handoff: dark stage lifting off, light section below
- `C:/Users/Ritik/AppData/Local/Temp/claude/s/102573886337/scratchpad/v1/f_041.jpg` - reverse scroll, near cards sweeping back in under title crossfade
- Contact sheets: `.../v1/sheet_1.jpg`, `sheet_2.jpg`, `sheet_3.jpg` (1 tile = 1 frame at 3 fps)
