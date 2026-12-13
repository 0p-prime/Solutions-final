# 06 · Architecture

## Stack

- **Next.js** (latest stable, App Router, TypeScript strict). Prefer static rendering /
  `generateStaticParams` for event pages; the whole site should build to static output.
- **Tailwind CSS v4** with design tokens from doc 02.
- **3D:** `three`, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`.
- **Animation:** `gsap` (+ ScrollTrigger, SplitText, CustomEase; all free) with `@gsap/react`.
- **Scroll:** `lenis`.
- **Sound:** `howler`.
- **Quality:** ESLint, Prettier, TypeScript, Playwright for smoke and visual tests.
- **Hosting:** Vercel (`deploy-to-vercel` skill).

## Folder structure

```
app/
  layout.tsx            # fonts, providers (Quality, Sound, SmoothScroll), nav, footer
  page.tsx              # Home
  events/page.tsx
  events/[slug]/page.tsx
  sponsors/page.tsx
  team/page.tsx
  gallery/page.tsx
  faq/page.tsx
  not-found.tsx         # GAME OVER
components/
  ui/                   # Button, PlayingCard, SuitIcon, VisaTimer, Tag, ...
  layout/               # Nav, Footer, SlashTransition, Cursor, Loader, SoundToggle
  sections/             # Home sections, event detail sections
  three/                # IntroCanvas, City, Card, Samurai, Katana, Leaves, Effects
  easter-egg/           # HiddenDuel (lazy)
lib/
  quality.ts            # tier detection + context
  gsap.ts               # register plugins, custom eases (single place)
  smooth-scroll.tsx     # Lenis + ScrollTrigger sync
  sound.ts              # Howler wrapper
  data.ts               # typed loaders for data/*.json (zod validation)
data/
  events.json  sponsors.json  team.json  gallery.json  faq.json  site.json
public/
  models/  textures/  images/  gallery/  audio/  og/
docs/                   # these docs
.claude/skills/         # agent skills
CREDITS.md              # every third-party asset with licence
```

## Data

- `data/events.json` is seeded (see its `_note`). Validate all data files with **zod**
  schemas in `lib/data.ts`; the build fails on invalid data.
- `data/site.json`: fest dates, tagline, socials, contact, fest Unstop URL, stats.
- Missing data files (`sponsors`, `team`, `gallery`, `faq`, `site`) are created in
  Stage 1 with clearly marked placeholder content (`"placeholder": true`), and the UI
  shows a small dev-only badge on placeholder items.

## Conventions

- Server components by default; `"use client"` only for interactive/animated parts.
- Animation code lives with its component inside `useGSAP(() => {...}, { scope })`.
- Register GSAP plugins and eases once, in `lib/gsap.ts`.
- No inline magic numbers for motion: durations and eases come from `lib/motion.ts`.
- Images through `next/image`; fonts through `next/font`.
- Accessibility: semantic landmarks, one `h1` per page, alt text for every image,
  `aria-label` on icon buttons, focus trapped in menus/lightbox/dialogs.
- SEO: metadata per page, OG images per event (generated), `sitemap.ts`, `robots.ts`.
