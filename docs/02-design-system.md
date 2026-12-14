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
>   (18px) for small ones, playing cards keep a real card's corner (`5.5cqw`, about 12px), buttons are pills.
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
- Corners: sharp (0–2px) for most UI; playing cards use a real card's corner (5.5% of the width).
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
| `PlayingCard` | A card from a premium illustrated art deck, 5:7 (see "Playing cards" below). Front: giant red corner indices, one engraved plate filling the card (woodcut portraits for K/Q/J, framed scenes with inscriptions and a pip row for numbers), the event name in small type under it. Back: oxblood lacquer with the cut-spade motif. 3D tilt, edge, flip (CSS 3D, not WebGL) |
| `VisaTimer` | Mono countdown `DD : HH : MM : SS` with a thin cyan progress line |
| `SectionHeader` | Kanji watermark + mono label + display title + brush underline |
| `SlashTransition` | Full-screen diagonal red slash used between routes |
| `Tag` | Online/offline, team size, prize chips |
| `SoundToggle` | Speaker icon, muted by default, remembers choice |
| `Nav` | Minimal top bar: seal logo, Events, Sponsors, Team, Gallery, FAQ, Register CTA. Mobile: full-screen menu opening with a slash |

Every component must have hover, focus-visible (clear red/white outline), active and
disabled states, and must work with reduced motion.

## Playing cards (December 2026)

The human found the dark UI-tile cards "very AI", then the first printed deck "generic",
and gave three art-deck screenshots as the target (a woodcut king, an engraved ace, a
nine-card deck). We follow their **fashion only** (layout, engraving and woodcut technique,
palette): every picture is our own. `components/ui/PlayingCard.tsx` + `card-art.tsx`,
utilities `pc-*` in `app/globals.css`.

- **Layout (card = 100 x 140 `cqw`, so it scales).** Giant corner indices in the side
  margins: the rank in a heavy serif (Shippori Mincho B1 700, squeezed to fit) in **red
  `#b0141f` on every suit**, a big black pip under it; turned at bottom right. One
  **engraved plate** fills the card between them (72 x 112 cqw). The **event name** sits in
  small type under the plate, prize and mode in smaller print. Radius `5.5cqw`.
- **Court cards (K/Q/J)** are dark woodcuts: a black ground cut with scratchy white
  strokes, the figure in white line-work with gold (crest, fittings) and blood-red (silk,
  lacing, the moon) spot colour, a ragged inked edge. Kings and queens are close portraits
  of our samurai (kabuto as the crown, the menpo mask, the lacing; each a different angle);
  jacks are the katana (hilt, blade over the moon, tsuba) and the hand on the hilt.
- **Number cards (and aces)** are light engravings of our world (the red moon over the
  Shibuya towers, the airship, the card on the tower, the drawn blade) set in an engraved
  frame (outer rule, hatched band, corner rosettes with a gold boss). The frame carries
  original inscriptions from the site's data: the **suit's meaning** along the top
  (`events.json` `suits`), **"Solutions 2K27"** down the left margin (`fest`) and the
  **theme** up the right (`site.json`), and a **row of pips** along the foot. On cards
  under 200 px wide the fine print drops out; the index, plate and name stay.
- **Inks.** Rank red `#b0141f` is 4.0:1 on the darkest stained stock (the rank is large
  bold text: 3:1 needed); pip and caption ink `#1f1b17` 9.6:1; prize `#654813` 4.8:1.
  Checked by the texture generator. The UI suit colours stay for icons on black.
- **How the art is made (reproducible, no image models, no tracing).**
  `scripts/cards/render_card_art.py` renders each card's scene headless in Blender from
  the site's own assets (samurai hero blend with its poses, `katana_v2`, the crossing
  chunk, `airship`, `card`, a red moon disc): a print-lit luminance pass, world position
  and normal passes, and a flat accent-ID pass. `scripts/cards/engrave_card_art.py` turns
  them into a print: line hatching as isolines of world position (so lines wrap the
  forms) in up to three directions, crossing in the shadows; contour lines from normal,
  depth and part edges; paper highlights and a woodcut black; red and gold spot plates
  slightly off register; ink dropouts and scratches; then the court edge or number frame.
  23 plates in `public/images/cards/art/` (`k_spades`, ..., `n10_hearts`, ...).
- **Age.** A transparent wear layer over everything (`wear-1..3.webp`, about 28 KB each;
  chosen per card from a hash, mirrored / rotated for 12 looks): black ink chips and specks
  in patches along the edges, fine dark scratches, faint rust tide-lines, foxing, rubbed
  corners. Distressed like a well-shuffled deck, never a prop.
- **Back.** An ivory margin around a printed oxblood field with a fine lattice and a brass
  double rule (`back.webp`, 33 KB), the cut-spade motif as inline SVG, the same wear.
- **Thickness.** Flat link cards: a three-step stacked edge under the face (box-shadow in
  stock greys) that slides toward the side turning away as the card tilts (`--ex/--ey`).
  3D cards (`[data-3d]`: flip cards and the morph clone): four side walls, a core filling
  the rounded corners, face and back at plus/minus half the thickness.
- **Performance.** Plates are static WebP, no CSS filters: `<plate>-360.webp` (fan, grid,
  phones; about displayed size x DPR) and `<plate>.webp` (up to 540 px, the event page's
  card), each under 90 KB, chosen by `srcset` with `sizes` from each caller. `loading=lazy`
  (eager + high priority on the event page's own card) and `decoding=async`, so no frame
  waits on a decode; the home fan decodes its four plates at idle. The fan's `<li>`s are
  their own layers (`will-change: transform`); /events deal-in promotes cards only while
  dealing; card textures are decoded at idle by `CardMorph`.
