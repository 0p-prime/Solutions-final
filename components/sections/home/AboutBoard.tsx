import { InkArt } from "@/components/sections/gallery/InkArt";
import { PlaceholderBadge, SectionHeader } from "@/components/ui";
import type { HomeData } from "./types";

/** About the Technical Board / AIT (docs/03 home §5): short plain text beside ink art. */
export function AboutBoard({
  about,
  organiser,
}: {
  about: HomeData["about"];
  organiser: string;
}) {
  if (!about) return null;
  return (
    <section
      aria-labelledby="about-heading"
      className="relative z-10 bg-ink-950 py-section-md md:py-section-lg"
    >
      <div className="mx-auto grid max-w-content items-center gap-12 px-5 md:px-10 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-6" id="about-heading">
          <SectionHeader label="Who runs the game" title={about.title} kanji="技">
            <div className="space-y-4 text-body text-paper-100/80">
              {about.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
              <p className="label text-ash-400">{organiser}</p>
              {about.placeholder && <PlaceholderBadge />}
            </div>
          </SectionHeader>
        </div>
        <div className="relative lg:col-span-6">
          <div className="relative overflow-hidden border border-ink-700">
            <InkArt
              variant={0}
              width={1200}
              height={800}
              className="block h-auto w-full"
            />
          </div>
          <span
            aria-hidden="true"
            className="absolute -bottom-3 left-6 bg-ink-950 px-3 label text-neon-cyan"
          >
            AIT · PUNE
          </span>
        </div>
      </div>
    </section>
  );
}
