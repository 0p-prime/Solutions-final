# 02 · Design system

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
| Display / headings | **Shippori Mincho B1** or **Zen Antique** | Brush-serif feel, for big titles |
| UI / body | **Inter** or **Geist** | Clean, readable, professional |
| HUD / numbers / labels | **JetBrains Mono** or **Geist Mono** | Timers, ranks, "GAME:" labels |
| Japanese accents | **Noto Serif JP** | Kanji only (力 心 智 和), decorative |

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
| `HudFrame` | Corner brackets that draw in on reveal |
| `InkReveal` | Wrapper that reveals children with an ink-mask wipe |
| `SlashTransition` | Full-screen diagonal red slash used between routes |
| `Tag` | Online/offline, team size, prize chips |
| `SoundToggle` | Speaker icon, muted by default, remembers choice |
| `Nav` | Minimal top bar: seal logo, Events, Sponsors, Team, Gallery, FAQ, Register CTA. Mobile: full-screen menu opening with a slash |

Every component must have hover, focus-visible (clear red/white outline), active and
disabled states, and must work with reduced motion.
