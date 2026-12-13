# 08 · Quality gates

Run this checklist before reporting any stage as done. Report the results.

## Automated
- [ ] `npm run lint` and `npm run typecheck`: zero errors.
- [ ] `npm run build`: passes, no warnings you introduced.
- [ ] Playwright smoke test: every route loads, no console errors, every Register link
      has `target="_blank"` and an `unstop.com` URL (or is flagged in `needsReview`).
- [ ] Lighthouse (mobile) on Home, `/events` and one event page meets doc 05 targets.

## Visual (use the `webapp-testing` and `threejs-visual-validation` skills)
- [ ] Screenshots at 1440×900 and 390×844 of every page touched, reviewed by you.
- [ ] Text readable over every background; nothing overlaps; no cut-off text.
- [ ] The theme is clearly present but the page still looks like a professional
      event site (compare against doc 01's "avoid" list).

## Motion and interaction
- [ ] Smooth scroll with no stutter; no double scrollbars; anchor links work.
- [ ] `prefers-reduced-motion: reduce`: no scrubs, parallax, trails or camera flight;
      all content reachable.
- [ ] Keyboard only: can reach and use nav, filters, cards, Register, lightbox, sound
      toggle, easter egg close. Visible focus everywhere.
- [ ] Touch: no hover-only content; tap targets ≥ 44px.
- [ ] Sound is off until the user turns it on.

## Performance
- [ ] FPS check in each tier (use the dev tier overlay), recorded in the report.
- [ ] No memory growth after navigating between 10 pages (DevTools memory snapshot).
- [ ] Bundle analysis: budgets in doc 05 respected; 3D chunk lazy-loaded.

## Content and legal
- [ ] All event content comes from `data/`; nothing hard-coded.
- [ ] Every third-party asset is listed in `CREDITS.md` with its licence.
- [ ] No franchise logos, fonts, stills, music or character likenesses.
