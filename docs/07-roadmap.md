# 07 · Roadmap (build in stages)

Do one stage at a time. At the end of each stage: pass `docs/08-quality-gates.md`,
take screenshots (desktop + mobile), commit, and stop for human review.

---

## Stage 0: Setup and foundations
**Build:** Next.js + TS + Tailwind v4 project, ESLint/Prettier, folder structure from
doc 06, fonts, design tokens, `lib/gsap.ts`, `lib/motion.ts`, Lenis provider,
`lib/quality.ts` (tier detection, with a dev-only overlay showing the tier and FPS),
zod data loaders, placeholder data files, `CREDITS.md`.
**Accept when:** `npm run build` passes; a `/styleguide` dev page shows colours, type
scale, and spacing; the tier overlay reports a sensible tier on desktop and on mobile
emulation.

## Stage 1: Design system and layout shell
**Build:** all components from doc 02 (`Button`, `PlayingCard`, `SuitIcon`, `VisaTimer`,
`SectionHeader`, `HudFrame` and `InkReveal` (both removed in the redesign), `Tag`, `SoundToggle`), `Nav` (desktop + mobile
menu), `Footer`, paper grain overlay, every page route with a plain placeholder layout,
404 GAME OVER page.
**Accept when:** every component appears on `/styleguide` in all states; keyboard
navigation works across the shell; reduced motion verified; no layout shift.

## Stage 2: Content pages (no heavy motion yet)
**Build:** `/events` (filters in URL, search, grouped grid), `/events/[slug]` (all
sections, sticky register panel), `/sponsors`, `/team`, `/gallery` (lightbox), `/faq`.
All data-driven. Basic section reveals only.
**Accept when:** all 23 events render from data and every Register button opens the
correct Unstop URL in a new tab; missing fields are hidden cleanly; Lighthouse mobile
targets met on `/events` and one event page.

## Stage 3: Motion layer
**Build:** route `SlashTransition`, card tilt/gleam/flip, card-to-hero transition,
SplitText heading reveals, brush underlines, counters, custom cursor, sound system
(muted by default) with all UI sounds.
**Accept when:** route changes feel instant and smooth (≤ 700ms total); no animation leaks
between routes (check that ScrollTriggers are killed); cursor never lags; everything
degrades properly with reduced motion and on touch devices.

## Stage 4: Home intro, lite tier first
**Build:** the full intro storyboard (doc 04) in the **Lite (2.5D)** version and the
**Static** version first, plus the loading screen and Skip intro. Then the rest of the
home sections.
**Accept when:** home works beautifully on a phone and with reduced motion before any
real-time 3D exists; LCP < 2.5s on mobile emulation; the intro is skippable at any point.

## Stage 5: Home intro, real-time 3D (High/Medium tiers)
**Build:** `IntroCanvas` with city, card, samurai, katana, leaves, slash VFX,
postprocessing; scroll-scrubbed camera on a spline; automatic tier fallback; asset
pipeline per doc 05.
**Accept when:** 60 fps on a mid laptop (High), 45+ fps (Medium); budgets in doc 05 met;
switching tiers never breaks the page; canvas disposes on route change (no memory
growth after 10 route changes).

## Stage 6: Extras and polish
**Build:** Hidden Duel easter egg, ambient sound and ducking, OG images per event,
sitemap/robots, final copywriting pass, CREDITS page, favicon/seal set.
**Accept when:** full quality gate passes on every page; cross-browser check (Chrome,
Safari iOS, Firefox, Samsung Internet).

## Stage 7: Launch
**Build:** deploy to Vercel, custom domain, analytics (privacy-friendly, e.g. Vercel
Analytics), final real-device testing on 2–3 phones.
**Accept when:** production URL live, all links verified, the club signs off.
