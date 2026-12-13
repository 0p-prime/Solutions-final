# 11 · Handoff (end of session 2, 2026-12-13)

Start here in a new session. Read `CLAUDE.md`, then this file, then `docs/10-decisions.md`.

## Where things stand

Stages 0–6 are built (session 2 did Stages 2–6 back to back, at the human's request). Stage 7
(launch) is not started. Everything is committed on `main` (local only, no remote).

| Stage | State |
|---|---|
| 0–1 foundations, design system, shell | Done (session 1) |
| 2 content pages | Done. `/events` (suit/mode chips + search in the URL, grouped grid, phone swipe rows), `/events/[slug]` (GAME START hero, sticky entry panel, mobile register bar, rounds/rules/coordinators/FAQ when present, suit deck nav), `/sponsors`, `/faq` (accordion, contact, venue map card), `/gallery` (masonry + lightbox), `/team` (video-1 pinned 3D card stage on desktop, roster everywhere) |
| 3 motion layer | Done. Slash route transition, card → event morph (video 3), SplitText heading reveals, brush underlines, `CountUp`, custom cursor (fine pointer only), sound system (muted by default; ambient, draw/slash cues in the intro with ducking, UI tick, flip, GAME START sting) |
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
- Card and airship are still the stylised models; samurai is small on screen; procedural city textures look CG-uniform.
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
