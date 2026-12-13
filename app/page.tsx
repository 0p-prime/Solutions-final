import { getSite } from "@/lib/data";

/** Minimal holding page. The real home (intro, sections) arrives in Stage 4. */
export default function HomePage() {
  const site = getSite();
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center gap-6 overflow-hidden px-6 text-center">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center font-kanji text-[60vmin] leading-none text-paper-100/[0.04] select-none"
      >
        力
      </span>
      <p className="label text-neon-cyan">{site.theme}</p>
      <h1 className="font-display text-[13vw] leading-[0.95] font-bold text-paper-100 uppercase sm:text-display">
        {site.name} <span className="text-blood-500">{site.edition}</span>
      </h1>
      <p className="font-display text-h3 text-paper-100/90">{site.tagline}</p>
      <p className="label text-ash-400">{site.dates.label}</p>
    </main>
  );
}
