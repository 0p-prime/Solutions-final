# 04 · Motion and interaction

## Motion principles

1. **Stillness, then strike.** Hold, then move fast and decisively. Use custom eases:
   - `blade`: very fast out (`CustomEase` approx. `M0,0 C0.05,0.7 0.1,1 1,1`) for slashes and cuts.
   - `breath`: slow in-out (`power2.inOut`, 1.2–2s) for camera drifts and fog.
   - `settle`: `expo.out` 0.6–0.9s for UI entering.
2. **Scroll is the timeline.** Story moments are scrubbed by scroll (ScrollTrigger
   `scrub: 1`), not autoplayed, so the user controls pace.
3. **One hero motion per screen.** Never have two big things competing.
4. **Durations:** UI micro 150–250ms · reveals 600–900ms · route transitions ≤ 700ms.
5. **Reduced motion:** replace scrubs/parallax with simple fades, disable the 3D camera
   flight (show a still frame), disable cursor trails. Content order stays identical.

## Smooth scrolling

- Lenis drives scrolling; ScrollTrigger is synced to Lenis's RAF (follow `gsap-frameworks`
  and `gsap-scrolltrigger`). One shared GSAP ticker drives Lenis, GSAP and the R3F
  frameloop (`frameloop="demand"` when the scene is idle or off-screen).
- Native scroll on touch devices if Lenis feels heavy there (test both).
- Kill/revert all tweens and triggers on route change (`useGSAP` scope + `gsap.context`).

## The home intro: storyboard

Concept (decided, doc 10): **"Blade cuts the card"**. Loader and scroll technique follow
reference video 2 (`docs/reference/video-2-hero-scroll-3d.md`).

Pinned section about 500vh tall on desktop (about 350vh on mobile). Progress 0→1 scrubbed.

Updated 2026-12-13 (doc 10): world first, with skyline, red moon and airship.

| Progress | Scene | What moves | Notes |
|---|---|---|---|
| 0.00–0.08 | **Fog** | Black, thin fog, red leaves drift on wind. Mono label `ENTERING BORDERLAND…` | Wind follows cursor slightly |
| 0.08–0.30 | **The empty city** | Camera glides along a spline over and into the empty Tokyo skyline at night. A huge reddish moon sits low behind the towers; neon flickers on one by one; the airship drifts across, its panel showing the visa countdown | Camera on a CatmullRom curve sampled by progress |
| 0.30–0.42 | **The card** | A giant playing card descends in front of the moon, slowly rotating, back (seal) to front | Moon rim-lights the card |
| 0.42–0.55 | **The standoff** | Samurai silhouette at the centre of the crossing; wind picks up; everything else goes still | Silhouette only, no face |
| 0.55–0.68 | **The draw** | Katana slides out of the sheath; a gold gleam travels along the blade | Bloom peaks here |
| 0.68–0.78 | **The slash** | One fast diagonal red ink slash; the card splits in two; brief time-freeze | `blade` ease; sound: sharp cut |
| 0.78–1.00 | **The title** | "SOLUTIONS 2K27" in the gap; tagline; Register + "See the games" | Then unpin into the 4 suit chapters |

Fallbacks:
- **Lite tier (phones):** same storyboard but as layered 2.5D: pre-rendered city plate
  images with parallax, the card and katana as optimised textures on planes, 2D ink
  slash (SVG/canvas). No real-time city.
- **Reduced motion / no WebGL:** a single still key-art image with the title and CTAs,
  then normal page.
- **Skip intro** button jumps to the title state instantly; remembered in
  `sessionStorage` so returning visitors aren't forced through it.

## Route transitions

- `SlashTransition`: a diagonal red blade sweeps across (≈300ms), covers, the new route
  mounts, the cover splits and slides away (≈350ms). Use the View Transitions API where
  supported (`vercel-react-view-transitions` skill) with a GSAP fallback.
- Event card → event page, **"the card opens a world"** (reference video 3,
  `components/layout/CardMorph.tsx`, December 2026): replaces the slash for every click on
  an event card (`a[data-event-slug]`: the home fan, /events, anywhere). About one second,
  stillness then strike: a 3D clone of the card lifts and tilts toward the viewer while
  the other cards in view fall away and an ink veil comes down (140 ms); it flies to the
  centre and turns over, its edge passing, to show the lacquered back (320 ms; the route
  is pushed at 260 ms under the opaque veil and prefetched on hover/focus/touch, and the
  card holds still if the page is not mounted yet); it dives through the back, past the
  viewport, as the suit's colour floods in (240 ms); card and veil dissolve outward
  (280 ms) and the event page's entrance plays on `cardmorph:reveal` (the hero card
  settles out of the zoom, then name, facts, panel). Transforms and opacity only: no
  filter, no backdrop-filter, no `opacity` / `will-change: opacity` / containment on the
  3D card (they flatten it). Modified and middle clicks open normally; reduced motion
  navigates plainly with the content shown at once; a keyboard activation hands focus to
  `#main-content`; browser back lands on the restored grid.

## Micro-interactions

- **Buttons:** blade-shine sweep on hover; slight press-in on click.
- **Playing cards:** tilt toward the pointer (max 8°) and the card's edge slides out from
  under the face on the side turning away; no gleam. Flip cards (the event page's hero
  card) turn over on click/tap/Enter showing their real edge and back (CSS 3D). Link
  cards open their event with the card-opens-a-world transition above.
- **Home after the intro is played by the scroll (December 2026):** every section moves with
  the scroll position (scrubbed, so it runs backwards on the way up), never on a timer.
  - Suit chapters: the hero katana stays on screen through all four and takes the half the
    text leaves free (reference video 2). One pose per chapter, held while it is read and
    turned into the next pose in the second half of the chapter: horizontal with a gold
    glint (Physical), a steep diagonal (Psychological), a near-vertical close-up of the steel
    (Intelligence), upright with the tip down so the guard and hilt fill the frame
    (Teamwork). A gleam runs up the blade as each chapter arrives. The sword is lit by its
    own small studio map, which follows the camera, so the polished steel reads against the
    dark street. The street sinks into the dark behind it. On portrait screens the text
    takes the full width, so the sword sweeps in the free band under the text instead. The
    text arrives and lifts away with the scroll. A small tracker at the bottom shows which
    of the four suits is on screen.
  - Stats: they rise and count with the scroll (`CountUp scrub`).
  - About: the paragraphs light up word by word as they are read (`ScrollWords`).
  - Sponsors: the tiles settle into place. Closing call: the headline arrives from large.
    (`ScrollRise`, components/ui/ScrollMotion.tsx)
  - Transforms and opacity only. Reduced motion shows everything at rest. Measured against
    the previous build at 1463×800, DPR 1.75 in Edge: no new long frames.
- **Numbers:** elsewhere, counters roll up once when visible.
- **Visa timer:** digits flip like a departure board each second (cheap: CSS only).

## Custom cursor (desktop with fine pointer only)

- Default: small white dot plus thin ring.
- Over links/buttons: the ring becomes a small blade outline and the label shows
  (`ENTER`, `VIEW`, `FLIP`).
- Fast movement leaves a short ink trail (canvas, max about 20 points, fades in 300ms).
- Never hide the system cursor on touch, in inputs, or with reduced motion. Must not
  lag: update via `transform` in a single RAF, no React state per frame.

## Sound design

- Howler.js, **muted by default**, `SoundToggle` in the nav and footer, choice saved in
  `localStorage`. Audio starts only after the user turns it on.
- Sounds (original or royalty-free licensed, logged in `CREDITS.md`): ambient wind loop,
  distant city hum, katana draw, slash, card flip, UI tick, GAME START sting.
- Keep files small (`.webm`/`.mp3`, mono, under 100 KB each except the ambient loop
  under 500 KB). Lazy-load after first interaction.
- Volume ducking: ambient lowers during the slash moment.

## Loading screen

- Shows while critical intro assets load (target under 2.5s on 4G for the lite tier).
- Design: black, a katana slowly drawn as an ink outline whose length = load progress;
  mono `LOADING GAME DATA… 64%`. At 100%, a quick slash reveals the site.
- Real progress from drei `useProgress` / the asset manager; never fake long waits.
  Content-critical HTML (nav, title, CTAs) is in the DOM behind it for SEO and no-JS.

## Easter egg: "The Hidden Duel"

- Trigger: type `duel` anywhere, or tap the seal logo 5 times on mobile.
- A small overlay mini-game: a standoff. The screen goes still, a symbol flashes after
  a random delay, and the player must click/tap within a reaction window. Win shows
  "GAME CLEAR: ♠ A" and a shareable reaction-time card; lose shows "GAME OVER".
- Built in 2D canvas or DOM (not the main 3D scene), lazy-loaded, under 30 KB.
  Fully closable with Esc, never blocks the site.

## Gallery stage (`/gallery`, reference video 1)

- Pinned (sticky) for ~6 screens; ScrollTrigger progress is damped and speed-capped in the render loop, so
  the scene is slow and weighty while captions swap quickly (0.45 s blur + fade + 18 px
  lift, CSS transitions on scroll thresholds, not scrubbed).
- Beats: rest with a faint pointer drift and a slow sway of the camera body → rise into
  the ring → orbit → dolly into the lens to black → the grid scrolls up on the same black.
  Reversible.
- Reduced motion: no pin, no scrub, no blur: one still, the chapter copy, the grid.
