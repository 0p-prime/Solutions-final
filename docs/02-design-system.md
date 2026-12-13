# 02 · Design system

> **Redesign, 2026-12-13 (overrides the rest of this file where they disagree).** The human
> found the first UI "AI slop" and the home sections' contrasting backgrounds jarring, and
> chose **shadcn/ui + Radix** restyled with **Apple-like restraint**. Rules:
>
> - **One page colour.** Every section sits on true black `#000` (`ink-950`). No light or
>   cream bands (`bg-paper-50` / `bg-paper-100` sections are gone). Raised things are
>   tiles in `ink-900 #141416`, hover `ink-800 #1d1d1f`; no borders unless a line carries
>   meaning (then `ink-700 #2c2c2e`), no drop shadows, no gradient washes.
> - **Text:** `paper-100 #f5f5f7` primary, `ash-400 #a1a1a6` secondary, `ash-600 #6e6e73`
>   tertiary. Red `blood-500` only for Register and the cut motif. Gold only for the blade
>   and prize money. Neon is retired from the UI (the 3D city keeps its signs). Suit colours
>   only on suit icons and card pips.
> - **Type:** Inter does the work. Headings use the `headline` utility (Inter 600, tracking
>   -0.028em) at `text-h1` / `text-h2` / `text-h3`; intro paragraphs `text-lead` in
>   `ash-400`. Display moments (the SOLUTIONS 2K27 title, the four suit chapter titles,
>   the 404 "Game over") use the **rust-and-blood lettering**: the `display-rust` utility
>   (Anton, `font-title`, with an original rust/blood texture inside the glyphs; add
>   `rust-iron` for the bone-white tone). Shippori Mincho (`font-display`) stays on
>   playing-card faces, team ranks and the duel easter egg.
>   **No** all-caps tracked labels, **no** monospace labels, **no** eyebrow labels above
>   headings, **no** `01 / 02` numbering unless the content is a real sequence, **no**
>   `A · B · C` meta strings, **no** `→` characters (links get a lucide `ChevronRight`).
>   `label` = small sentence-case Inter 500.
> - **Shape:** tiles `rounded-tile` (28px) for big media/feature tiles, `rounded-tile-sm`
>   (18px) for small ones, playing cards keep `rounded-card` (12px), buttons are pills.
> - **Layout:** Apple product-page rhythm: big statement, generous space (`py-section-lg`
>   between sections), text column ≤ 38rem, content max `max-w-content`. Left-aligned by
>   default; centre only short statements.
> - **Motion:** only where the user acts, plus one orchestrated moment per page (home: the
>   3D intro and the samurai showcase). No fade-up on every section, no hover gleam on
>   every card, no HUD corner brackets, no kanji watermarks, no brush underlines.
> - **Components:** start from `components/primitives/*` (shadcn: button, accordion,
>   dialog, sheet, toggle-group, tooltip; add more with
>   `npx shadcn@latest add <name>`; fix its import to `@/lib/cn`). Site wrappers live in
>   `components/ui/` (`Button` variants: `primary` red pill, `light` light pill,
>   `secondary` quiet pill, `ghost` text link with chevron).
>
> The tables below are the original kit; token names are kept but their values changed
> (see `app/globals.css`).

Build these as Tailwind v4 theme tokens (`@theme` in `globals.css`) and as a small set of
React components in `components/ui/`. No one-off colours or sizes in pages.

## Colour

Dark-first. Mostly ink and paper; red is precious; neon is a rare accent.

| Token | Hex | Use |
|---|---|---|
| `ink-950` | `#07080B` | Page background |
| `ink-900` | `#0E1015` | Panels, cards |
| `ink-700` | `#22252E` | Borders, dividers |
| `ash-400` | `#8A8D96` | Secondary text |
| `paper-100` | `#EDEAE3` | Primary text on dark |
| `paper-50` | `#F6F4EF` | Light sections (rice paper) |
| `blood-500` | `#C8102E` | Primary accent: CTAs, slashes, seals |
| `blood-700` | `#8B0A1F` | CTA hover/pressed |
| `gold-400` | `#C9A45C` | Ranks, prize numbers, katana gleam |
| `neon-cyan` | `#3EE6F0` | Borderland HUD details only (timers, scan lines) |
| `neon-magenta` | `#FF3D7F` | Rare city-sign glow only |

Suit colours (borders, icons, small accents, never big fills):
♠ `#9AA3AE` steel · ♥ `#E2475A` crimson · ♦ `#3EA6F0` water blue · ♣ `#5FBF8F` jade.

Rules: body text contrast at least 4.5:1, large text 3:1. Red never used for body text
on black. Neon never used for text longer than a label.

## Typography

All fonts must be free for commercial use (Google Fonts or similar). Self-host with
`next/font`.

| Role | Font (proposal) | Notes |
|---|---|---|
| Display moments (`font-title`) | **Anton** (OFL) | Heavy condensed caps, always with the `display-rust` utility; only the hero title, suit chapter titles and the 404 headline. Not the show's logo face, and no copy of its logo |
| Card faces (`font-display`) | **Shippori Mincho B1** | Brush-serif feel: playing-card faces, team ranks, duel easter egg |
| UI / body | **Inter** or **Geist** | Clean, readable, professional |
| Share-image numbers | **JetBrains Mono** (build time only, `lib/og.tsx`) | Not loaded on the site since the redesign |

**Rust-and-blood lettering (`display-rust`, `app/globals.css`).** Real, selectable text;
`background-clip: text` paints a static WebP inside the glyphs, one tile per line
(`background-size: auto 1lh`), so the darker pooled blood baked into the lower third of
the tile lands at the foot of every line. Transparent chips and scratches in the texture
are the wear (no `mask-image`, no SVG `filter`, nothing animated). Tones: blood red
(default, `public/images/type/rust-blood.webp`, 23 KB) and `rust-iron` bone enamel with
rust and blood (`rust-iron.webp`, 44 KB). Textures are generated by
`scripts/type/make_rust_texture.py` (original, procedural). Put the class on the element
that moves (a transformed child escapes the text clip). Elements that appear mid-scroll
need the GPU warm-up glyphs in `IntroOverlay.tsx` at their size, or the first draw builds
GPU pipelines on the spot (~180 ms on Edge / Radeon 780M). Use it for display moments
only, at 48 px and up; never for body text, labels or buttons.

Type scale (fluid with `clamp`): display 64→160px, h1 40→88, h2 28→48, h3 20→28,
body 16→18, small 13–14, label 12 mono uppercase with 0.12em tracking.
Below 640px, long display words (e.g. "SOLUTIONS") may drop under 64px (about 13vw) so
they never overflow a 390px screen.

## Space, grid, shape

- 4px base unit; section padding 96–160px desktop, 64–96px mobile.
- 12-column grid desktop, 4-column mobile, max content width 1280px.
- Corners: sharp (0–2px) for most UI; playing cards use 12px radius.
- Thin 1px hairline borders in `ink-700`; "cut" corners (a 45° clip) on HUD panels.

## Texture and graphic language

- Subtle paper grain overlay (CSS/SVG noise, 3–5% opacity) on everything.
- Ink-brush strokes as section dividers (SVG paths, animated with stroke-dashoffset).
- Red hanko-style seal for the Solutions mark (original design).
- Faint HUD layer: corner brackets, small mono labels like `SECTOR 07 · SHIBUYA`.

## Core components

| Component | Description |
|---|---|
| `Button` | Primary (blood red, text "Enter the game →"), secondary (outline), ghost. Hover: a quick blade-shine sweep. Min tap size 44px |
| `SuitIcon` | ♠♥♦♣ as crisp SVGs in suit colour |
| `PlayingCard` | 2.5:3.5 ratio. Front: rank + suit + event name + mono "GAME" label. Back: Solutions seal pattern. 3D tilt on hover, flip on click (CSS 3D, not WebGL) |
| `VisaTimer` | Mono countdown `DD : HH : MM : SS` with a thin cyan progress line |
| `SectionHeader` | Kanji watermark + mono label + display title + brush underline |
| `SlashTransition` | Full-screen diagonal red slash used between routes |
| `Tag` | Online/offline, team size, prize chips |
| `SoundToggle` | Speaker icon, muted by default, remembers choice |
| `Nav` | Minimal top bar: seal logo, Events, Sponsors, Team, Gallery, FAQ, Register CTA. Mobile: full-screen menu opening with a slash |

Every component must have hover, focus-visible (clear red/white outline), active and
disabled states, and must work with reduced motion.
