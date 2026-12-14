import { PlaceholderBadge, ScrollRise, ScrollWords } from "@/components/ui";
import type { HomeData } from "./types";

/** About the Technical Board / AIT (docs/03 home §5): a headline beside plain paragraphs. */
export function AboutBoard({
  about,
  organiser,
}: {
  about: HomeData["about"];
  organiser: string;
}) {
  if (!about) return null;
  return (
    <section aria-labelledby="about-heading" className="relative z-10 py-section-lg">
      <div className="mx-auto grid max-w-content gap-8 px-5 md:px-10 lg:grid-cols-12 lg:gap-16">
        <ScrollRise className="lg:col-span-5">
          <h2
            id="about-heading"
            data-rise
            className="max-w-[14ch] headline text-h2 text-paper-100"
          >
            {about.title}.
          </h2>
        </ScrollRise>
        {/* the paragraphs light up word by word as they are read */}
        <div className="space-y-5 text-lead text-paper-100 lg:col-span-6 lg:col-start-7">
          {about.paragraphs.map((p) => (
            <ScrollWords key={p} text={p} />
          ))}
          <p className="text-small text-ash-600">{organiser}</p>
          {about.placeholder && <PlaceholderBadge />}
        </div>
      </div>
    </section>
  );
}
