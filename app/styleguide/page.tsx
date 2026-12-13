import type { Metadata } from "next";
import { getSuits } from "@/lib/data";
import { EaseDemo } from "./EaseDemo";

export const metadata: Metadata = {
  title: "Styleguide",
  robots: { index: false, follow: false },
};

const COLORS = [
  {
    group: "Ink and paper",
    items: [
      { name: "ink-950", hex: "#07080B", use: "Page background", cls: "bg-ink-950" },
      { name: "ink-900", hex: "#0E1015", use: "Panels, cards", cls: "bg-ink-900" },
      { name: "ink-700", hex: "#22252E", use: "Borders, dividers", cls: "bg-ink-700" },
      { name: "ash-400", hex: "#8A8D96", use: "Secondary text", cls: "bg-ash-400" },
      {
        name: "paper-100",
        hex: "#EDEAE3",
        use: "Primary text on dark",
        cls: "bg-paper-100",
      },
      { name: "paper-50", hex: "#F6F4EF", use: "Light sections", cls: "bg-paper-50" },
    ],
  },
  {
    group: "Accents",
    items: [
      {
        name: "blood-500",
        hex: "#C8102E",
        use: "CTAs, slashes, seals",
        cls: "bg-blood-500",
      },
      {
        name: "blood-700",
        hex: "#8B0A1F",
        use: "CTA hover / pressed",
        cls: "bg-blood-700",
      },
      {
        name: "gold-400",
        hex: "#C9A45C",
        use: "Ranks, prizes, gleam",
        cls: "bg-gold-400",
      },
      { name: "neon-cyan", hex: "#3EE6F0", use: "HUD details only", cls: "bg-neon-cyan" },
      {
        name: "neon-magenta",
        hex: "#FF3D7F",
        use: "Rare city-sign glow",
        cls: "bg-neon-magenta",
      },
    ],
  },
  {
    group: "Suits",
    items: [
      { name: "suit-spades", hex: "#9AA3AE", use: "Steel", cls: "bg-suit-spades" },
      { name: "suit-hearts", hex: "#E2475A", use: "Crimson", cls: "bg-suit-hearts" },
      {
        name: "suit-diamonds",
        hex: "#3EA6F0",
        use: "Water blue",
        cls: "bg-suit-diamonds",
      },
      { name: "suit-clubs", hex: "#5FBF8F", use: "Jade", cls: "bg-suit-clubs" },
    ],
  },
];

const TYPE = [
  {
    token: "display",
    cls: "font-display text-display font-bold uppercase",
    spec: "64 → 160px · Shippori Mincho B1",
    sample: "Draw your blade",
  },
  {
    token: "h1",
    cls: "font-display text-h1 font-bold",
    spec: "40 → 88px · Shippori Mincho B1",
    sample: "Borderland: Way of the Blade",
  },
  {
    token: "h2",
    cls: "font-display text-h2 font-semibold",
    spec: "28 → 48px · Shippori Mincho B1",
    sample: "Choose your game",
  },
  {
    token: "h3",
    cls: "font-display text-h3 font-semibold",
    spec: "20 → 28px · Shippori Mincho B1",
    sample: "Robo Sumo, King of Spades",
  },
  {
    token: "body",
    cls: "font-sans text-body",
    spec: "16 → 18px · Inter",
    sample:
      "Solutions is the annual tech fest of the Technical Board, Army Institute of Technology, Pune. Pick a card, enter the arena and prove your skill.",
  },
  {
    token: "small",
    cls: "font-sans text-small text-ash-400",
    spec: "13 → 14px · Inter",
    sample: "Secondary information, captions and fine print stay readable at this size.",
  },
  {
    token: "label",
    cls: "label text-neon-cyan",
    spec: "12px · JetBrains Mono · uppercase · 0.12em",
    sample: "Game: Robo Sumo · Sector 07 · Shibuya",
  },
];

const SPACING = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 40];
const SECTION_PAD = [
  { cls: "h-section-sm", label: "section-sm · 64px (mobile min)" },
  { cls: "h-section-md", label: "section-md · 96px" },
  { cls: "h-section-lg", label: "section-lg · 160px (desktop max)" },
];

const RADII = [
  { name: "none", cls: "rounded-none", note: "0px · most UI" },
  { name: "xs", cls: "rounded-xs", note: "2px · sharp UI" },
  { name: "card", cls: "rounded-card", note: "12px · playing cards" },
  { name: "full", cls: "rounded-full", note: "pills, dots" },
];

const SUIT_GLYPH = { spades: "♠", hearts: "♥", diamonds: "♦", clubs: "♣" } as const;
const SUIT_CLS = {
  spades: "text-suit-spades border-suit-spades",
  hearts: "text-suit-hearts border-suit-hearts",
  diamonds: "text-suit-diamonds border-suit-diamonds",
  clubs: "text-suit-clubs border-suit-clubs",
} as const;

function Section({
  id,
  label,
  title,
  children,
}: {
  id: string;
  label: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="border-t border-ink-700 py-section-sm md:py-section-md"
    >
      <p className="label text-neon-cyan">{label}</p>
      <h2 id={id} className="mt-2 mb-10 font-display text-h2 font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function StyleguidePage() {
  const suits = getSuits();
  return (
    <main className="mx-auto w-full max-w-content px-5 pb-section-md md:px-10">
      <header className="pt-section-sm pb-section-sm">
        <p className="label text-ash-400">Dev page · not linked from the site</p>
        <h1 className="mt-3 font-display text-h1 font-bold">
          Styleguide <span className="text-blood-500">2K27</span>
        </h1>
        <p className="mt-4 max-w-2xl text-ash-400">
          Every design token from docs/02, rendered from the live Tailwind theme. If it is
          not here, it should not be in a page.
        </p>
      </header>

      <Section id="colour" label="01 · Colour" title="Palette">
        <div className="space-y-10">
          {COLORS.map((g) => (
            <div key={g.group}>
              <p className="mb-4 label text-ash-400">{g.group}</p>
              <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
                {g.items.map((c) => (
                  <li
                    key={c.name}
                    className="overflow-hidden rounded-xs border border-ink-700 bg-ink-900"
                  >
                    <div className={`${c.cls} h-20 border-b border-ink-700`} />
                    <div className="p-3">
                      <p className="font-mono text-small text-paper-100">{c.name}</p>
                      <p className="label text-gold-400">{c.hex}</p>
                      <p className="mt-1 text-small text-ash-400">{c.use}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <Section id="suits" label="02 · Suits" title="Four suits">
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(Object.keys(SUIT_GLYPH) as (keyof typeof SUIT_GLYPH)[]).map((s) => (
            <li
              key={s}
              className={`flex items-start gap-4 border bg-ink-900 p-4 ${SUIT_CLS[s]}`}
            >
              <span aria-hidden="true" className="text-5xl leading-none">
                {SUIT_GLYPH[s]}
              </span>
              <div>
                <p className="label">{s}</p>
                <p className="mt-1 font-kanji text-h3 text-paper-100">{suits[s].kanji}</p>
                <p className="mt-1 text-small text-ash-400">{suits[s].meaning}</p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="type" label="03 · Typography" title="Type scale">
        <div className="divide-y divide-ink-700 border-y border-ink-700">
          {TYPE.map((t) => (
            <div
              key={t.token}
              className="grid gap-3 py-6 md:grid-cols-[12rem_1fr] md:gap-8"
            >
              <div>
                <p className="font-mono text-small text-paper-100">{t.token}</p>
                <p className="mt-1 label text-ash-400">{t.spec}</p>
              </div>
              <p className={`${t.cls} break-words`}>{t.sample}</p>
            </div>
          ))}
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <div className="border border-ink-700 bg-ink-900 p-6">
            <p className="label text-ash-400">Japanese accents · Noto Serif JP</p>
            <p className="mt-3 font-kanji text-display leading-none text-paper-100/90">
              力心智和
            </p>
          </div>
          <div className="border border-ink-700 bg-ink-900 p-6">
            <p className="label text-ash-400">Weights · Shippori Mincho B1</p>
            <p className="mt-3 font-display text-h3 font-normal">
              Regular 400 · The empty city
            </p>
            <p className="font-display text-h3 font-medium">
              Medium 500 · The empty city
            </p>
            <p className="font-display text-h3 font-semibold">
              Semibold 600 · The empty city
            </p>
            <p className="font-display text-h3 font-bold">Bold 700 · The empty city</p>
            <p className="font-display text-h3 font-extrabold">
              Extrabold 800 · The empty city
            </p>
          </div>
        </div>
      </Section>

      <Section id="spacing" label="04 · Space" title="Spacing and sections">
        <p className="mb-6 max-w-2xl text-ash-400">
          4px base unit. Utility number × 4 = pixels.
        </p>
        <ul className="space-y-2">
          {SPACING.map((n) => (
            <li key={n} className="flex items-center gap-4">
              <span className="w-24 font-mono text-small text-paper-100">
                {n} · {n * 4}px
              </span>
              <span
                className="h-4 bg-blood-500"
                style={{ width: `calc(var(--spacing) * ${n})` }}
              />
            </li>
          ))}
        </ul>
        <p className="mt-10 mb-4 label text-ash-400">Section padding</p>
        <ul className="space-y-3">
          {SECTION_PAD.map((s) => (
            <li key={s.cls} className="flex items-center gap-4">
              <span className={`${s.cls} w-3 bg-gold-400`} />
              <span className="font-mono text-small text-paper-100">{s.label}</span>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-small text-ash-400">
          Max content width 1280px (<code className="font-mono">max-w-content</code>).
          12-column grid desktop, 4-column mobile.
        </p>
      </Section>

      <Section id="radius" label="05 · Shape" title="Radii and hairlines">
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {RADII.map((r) => (
            <li key={r.name} className="flex flex-col gap-3">
              <div className={`${r.cls} h-28 border border-ink-700 bg-ink-900`} />
              <div>
                <p className="font-mono text-small text-paper-100">rounded-{r.name}</p>
                <p className="text-small text-ash-400">{r.note}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-8 flex items-center gap-4">
          <div className="h-px w-40 bg-ink-700" />
          <span className="label text-ash-400">1px hairline · ink-700</span>
        </div>
      </Section>

      <Section id="motion" label="06 · Motion" title="Eases">
        <EaseDemo />
      </Section>
    </main>
  );
}
