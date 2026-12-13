# 11 · Handoff (end of session 3, 2026-12-13)

Start here in a new session. Read `CLAUDE.md`, then this file, then `docs/10-decisions.md`.

## Session 3: what changed (after the human viewed the site)

The human found the site laggy, the UI "AI slop", the katana small, the card wrong and the
samurai hard to see. Session 3 answered all of it; decisions are in `docs/10-decisions.md`.

- **Lag.** Home in Edge at 1463×800, DPR 1.75 (the human's laptop, Radeon 780M): 16 fps with
  4 s freezes → ~57 fps, worst frame ~100 ms. Causes and fixes: shader links mid-scroll (warm-up
  render through the real pipeline, constant light count), canvases drawing 2.6 MP (capped at
  ~1080p, `lib/three-dpr.ts`), showcase upload/compile on first view and Skia gradient shader
  builds (moved behind the hero, `lib/scroll-quiet.ts`). Other pages 57–60 fps.
- **Redesign** on shadcn/ui + Radix (`components/primitives`), Apple-like restraint, one black
  page; rules boxed at the top of `docs/02`. Kanji, HUD frames, mono caps labels, `→`, beat
  labels, the custom cursor and paper grain are gone. Done by the main session (home, shared
  UI) and two agents (events; sponsors/team/gallery/FAQ/credits/404/footer).
- **Intro.** Card is a true 2.5:3.5 card; the cut is a blade-light streak and a hot seam;
  katana ~1.5× larger (reference video 2); samurai stands on the road (raycast) with
  leg-layered clips so the feet stay planted.
- **Samurai showcase** after the intro: studio-lit, three scroll beats, stills on phones.
- **City chunk** occlusion-culled to the intro camera path: 4.3 → 2.5 MB, 212k → 102k tris.
  Rebuild it (`make -C world chunk`) whenever the camera path or pointer/sway/lift ranges in
  `Driver.tsx` change, or culled faces can show.

## Where things stand

Stages 0–6 are built (session 2 did Stages 2–6 back to back, at the human's request). Stage 7
(launch) is not started. Everything is committed on `main` (local only, no remote).

| Stage | State |
|---|---|
| 0–1 foundations, design system, shell | Done (session 1) |
| 2 content pages | Done. `/events` (suit/mode chips + search in the URL, grouped grid, phone swipe rows), `/events/[slug]` (GAME START hero, sticky entry panel, mobile register bar, rounds/rules/coordinators/FAQ when present, suit deck nav), `/sponsors`, `/faq` (accordion, contact, venue map card), `/gallery` (masonry + lightbox), `/team` (video-1 pinned 3D card stage on desktop, roster everywhere) |
| 3 motion layer | Done. Slash route transition, card → event morph (video 3), `CountUp` (session 3 removed the custom cursor, brush underlines and ink reveals), sound system (muted by default; ambient, draw/slash cues in the intro with ducking, UI tick, flip, GAME START sting) |
| 4 home | Done. Intro (High/Medium 3D, Lite plates, Static), chapters, visa strip, **featured games fan** (K of each suit), **About the Technical Board**, **sponsors teaser**, final CTA |
| 5 3D | Done with notes. Tier fallback, canvas disposed on route change, medium-tier 2048 samurai, moon re-placed, even wet asphalt |
| 6 extras | Done with notes. Hidden Duel (type `duel`, or tap the seal 5× on the home page), OG card per event, sitemap/robots/manifest, new seal + favicon set, credits page, OSM/SRTM attribution in the footer |

## Checks at hand-off

- `npm run lint`, `npm run typecheck`, `npm run build` (63 static pages) pass.
- Smoke test on the production export (Playwright, 1440×900, 390×844, 390×844 reduced motion; 10 pages incl. 404): one h1 per page, every Register link is `https://unstop.com/…` with `target=_blank` + `noopener`, no horizontal overflow, no console errors.
- 10 client route changes: JS heap steady (9–12 MB). 10 home ↔ /events round trips: the 3D canvas is removed off home, heap 48–74 MB without growth.
- Intro on the laptop GPU (Radeon 780M): ~60 fps High; Medium ~60 fps (≈40 fps in the draw shot).
- Mobile vitals measured with Playwright + CDP (4× CPU, slow 4G, gzip), not Lighthouse (not installed): per-page transfer 0.57–0.82 MB (was ~6.9 MB before the font fix); FCP = LCP ≈ 3.2–4.1 s; CLS ≤ 0.001. **The < 2.5 s LCP target is not met under that throttling**: first paint waits on JS parse (react-dom + Next router + GSAP ≈ 540 KB raw). Run real Lighthouse before launch.

## Still rough / not done

- Cross-browser: only Chromium was tested here. Firefox / Safari iOS / Samsung Internet need a run (Playwright `firefox`/`webkit` are not installed; phones by hand).
- Mobile LCP (above). Next levers: lazy-load GSAP plugins off the critical path, trim the 190 KB @font-face CSS (self-host a Latin-only Shippori via `next/font/local`; needs a woff2 encoder), check with real Lighthouse.
- Samurai model limits show in the showcase close-ups (bare-looking feet, flat shoulder plates, blocky helmet): fix in Blender.
- A visitor who scrolls nonstop from the top into the showcase still gets ~0.5 s of hitches there (the high-detail samurai textures, up to 4096², finish decoding/uploading just then). KTX2 textures would fix it.
- `scripts/models/pack_glb.mjs` uses `meshoptimizer`, present only as a dependency of `@types/three`; declare it in devDependencies.
- Procedural city textures look CG-uniform; airship is still the stylised model.
- Long event names can crowd small cards (e.g. NLPC on a 390 px phone).
- Placeholder content everywhere the club hasn't answered (badges show in dev only).
- Windows-only Next export bug: nested segment folders; `scripts/fix-export-segments.mjs` runs as `postbuild` (no-op on Linux/Vercel).
- OG/canonical URLs say `http://localhost:3000` until `NEXT_PUBLIC_SITE_URL` is set or the site builds on Vercel.

## Waiting on the club (`docs/09-open-questions.md`)

Fest dates and deadline, final 2K27 events and Unstop links (all current links are the 2K26 ones), event details, sponsors (logos, URLs, email, deck), team (photos, roles), gallery photos (with width/height), FAQ answers, contact and socials, the About copy, the domain.

## Working notes

- Dev: `npx next dev -p 3123` from `solutions-website-kit`; `?tier=high|medium|lite|static` forces a tier in dev. `window.__gsap` (dev only) lets tests slow motion down.
- Test scripts used this session lived in the session scratchpad (Playwright `channel: "chromium"`, `--use-angle=d3d11` for the real GPU). In Git Bash set `MSYS_NO_PATHCONV=1` before passing `/route` arguments.
- GLB textures: `world/.venv/Scripts/python.exe scripts/models/downscale_glb.py in.glb out.glb 2048` (keeps WebP and meshopt).
- Sounds: `world/.venv/Scripts/python.exe scripts/audio/make_sounds.py`.
- Blender 5.3.1 at `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`; city pipeline in `world/`; full Shibuya kept, the site uses the camera-visible chunk only.
