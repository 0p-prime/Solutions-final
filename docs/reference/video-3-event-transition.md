# Reference video 3: card -> detail page transition (technique only)

Frames: `C:/Users/Ritik/AppData/Local/Temp/claude/s/102573886337/scratchpad/v3/t/` (30 fps, t_001 = video 6.00 s; 1 frame = 33 ms). Overview sheet: `.../v3/tsheet.jpg` (one tile per 100 ms).

## Summary
A light two-column project grid. Clicking a card does NOT keep a shared element on screen as it grows: the clicked card scales up and tilts slightly (rotation ~3-5 deg, perspective feel) while its sibling slides sideways and everything else (titles, mono labels, grid rows) fades. The card fills the viewport with a radial zoom/motion-blur on its image, a pale gap shows briefly at the left edge while it rotates into place, then the whole screen settles to the detail page's dark background colour (the project's own colour). Persistent chrome (logo, nav pills) stays mounted and only recolours. After a beat of near-empty colour, the detail content fades in with a short stagger (back button, title, body, meta, CTA, hero image). Colour of the page is the "route owner"; the card image is the bridge. Back navigation was not shown.

## Phases (measured at 30 fps; t from click)
| # | Phase | Start-end | Dur | Feel |
|---|-------|-----------|-----|------|
| 0 | Hover/idle (arrow appears next to title) | -0.3..0 s | - | instant |
| 1 | Release: labels/titles fade out, cards tilt and scale up; sibling slides off-axis | 0.0-0.4 s | ~400 ms | ease-in then fast (accelerating, "wind-up") |
| 2 | Card expands to full viewport, image radial-zoom blur, edge of pale bg visible | 0.4-0.9 s | ~500 ms | expo-out, snaps to full-bleed |
| 3 | Image dims to flat dark colour (route colour), chrome recolours | 0.9-1.4 s | ~500 ms | linear-ish fade |
| 4 | Dead beat: near-empty screen (route swap/load) | 1.4-1.7 s | ~300 ms | still |
| 5 | Detail content enters: back pill, logo recolour, then title + body + hero image + CTA fade/lift in | 1.7-2.4 s | ~700 ms, ~80-120 ms stagger | ease-out, opacity + slight y; no text mask reveal |
Total about 2.3-2.5 s (too long for us). Back pill appears first (~1.7 s), hero image last.

## Compression to our <= 700 ms budget
Drop phases 3-4 entirely (hide the dead beat by prefetching the detail route and having the data ready). Budget: wind-up 0 (skip), morph 380 ms (`expo.out` or `cubic-bezier(.16,1,.3,1)`), neighbours/labels fade 160 ms in parallel, content stagger starts at ~260 ms overlapping the morph tail: 5 items x 60 ms stagger, each 280 ms, ends ~700 ms. Keep the "still, then strike" rhythm: 80 ms hold at click, then one hard fast move.

## Implementation recipe (Next.js App Router)
1. Shared identity: give the clicked card's face a `viewTransitionName` equal to `event-card-${slug}` (inline style set only on the clicked card at click time, so a list of 20 cards never has duplicate names). Detail hero card uses the same name.
2. Primary path, View Transitions API: on click, `e.preventDefault()`, set the name on that card, then `document.startViewTransition(() => router.push(href))`; resolve the callback when the new route has mounted (wrap in a promise resolved by a layout effect/`usePathname` change; React 19 canary `<ViewTransition name=...>` can replace the manual wiring). Style with `::view-transition-group(event-card-*) { animation-duration: 380ms; animation-timing-function: cubic-bezier(.16,1,.3,1) }`; `::view-transition-old/new(root)` crossfade 160 ms. Cards are 2.5:3.5 so the group morph stays aspect-correct at both ends (hero card is larger, same ratio).
3. Fallback (no VT support, or Safari quirks): GSAP Flip. `Flip.getState(card)` on click, store `{rect, slug}` in a module/context store, push route; on the detail page mount, render the hero card, `Flip.fit(heroCard, savedRect)` then `Flip.from`/`gsap.to` to final state (380 ms, expo.out, `absolute:true`, `scale:true`). Alternative: clone the card as a fixed overlay (`position:fixed` at saved rect), tween to the hero rect, remove the clone after the hero card is painted.
4. Surrounding items: before navigation `gsap.to(otherCards, {opacity:0, y:12, duration:.16, stagger:.015})`; the clicked card's sibling can slide 24 px away from it (reference sibling slides out sideways).
5. Overlay/mask: reference has none beyond a colour fill. For us optionally a ink (#07080B) full-screen layer at 0.0 -> 0.85 opacity behind the morphing card to focus it; no wipe.
6. "GAME START" hero entrance (after/at tail of morph, all `ease: expo.out`, y 14 px -> 0, opacity 0 -> 1):
   - 0 ms: hero playing card already in place via morph; rank + suit glyphs fade/scale 0.9 -> 1 (120 ms), suit in blood red #C8102E.
   - +60 ms: mono label row `GAME: ... · DIFFICULTY: ♦ K` types/fades in letter-spaced (gold #C9A45C, 0.7rem uppercase).
   - +120 ms: event name headline (split by lines, clip-path inset rise `inset(0 0 100% 0)` -> 0, 320 ms).
   - +180 ms: body copy, meta list, then CTA; a single red hairline wipes left-to-right under the headline (strike) in 200 ms.
   Use `gsap.timeline()` inside `useGSAP` in a client component; gate on the VT `finished` promise or Flip's `onComplete` minus 120 ms for overlap.
7. Back: reverse. Set the same `viewTransitionName` on the hero card, `startViewTransition(() => router.back())`; the list page re-applies the name to the card whose slug matches (read slug from the store). Content exit first: fade detail text 120 ms, card morphs back 340 ms, list neighbours fade up with 20 ms stagger. With Flip: `Flip.getState(heroCard)` -> push back -> `Flip.fit` onto the restored card rect. Restore scroll position of /events before measuring.
8. Chrome (nav, logo) stays in the root layout and never unmounts; only recolour if needed.

## Theme adaptation
Playing-card morph replaces the image zoom: keep 12 px radius constant through the morph (animate with `border-radius` only if ratio changes; use `clip-path: inset(0 round 12px)` on the card face to avoid VT distortion of corners). Ink #07080B backdrop fades in under the card (replaces the reference's colour flood), gold hairline border stays, red appears only on the strike line and suit. A tiny 2-3 deg tilt on the click wind-up is optional; keep it under 100 ms ("stillness then strike"). No radial blur; at most a 4 px blur on the card at peak speed.

## Mobile (390 px) and reduced motion
- Mobile: single column; skip neighbour slide, only fade them; morph 320 ms; hero entrance stagger 40 ms; avoid `filter: blur`; hero card sits top-center, mono labels wrap to two lines.
- `prefers-reduced-motion: reduce` (or no VT and no Flip): no morph; plain crossfade of the page 180 ms (`::view-transition-old/new(root)` fade only, `view-transition-name:none` on cards), content visible immediately, no stagger.
- Also fall back to crossfade if the saved rect is missing (direct URL load, refresh).

## Key frames
- `.../v3/t/t_001.jpg` idle grid with hover arrow (pre-click)
- `.../v3/t/t_010.jpg` wind-up: cards tilting, labels fading
- `.../v3/t/t_016.jpg` card expanding, sibling sliding off, pale gap at edge
- `.../v3/t/t_022.jpg` full-bleed with radial zoom blur
- `.../v3/t/t_034.jpg` dead beat: flat route colour, chrome recoloured
- `.../v3/t/t_061.jpg` content staggering in (back pill, title, body, hero image)
(all under `C:/Users/Ritik/AppData/Local/Temp/claude/s/102573886337/scratchpad/v3/t/`)
