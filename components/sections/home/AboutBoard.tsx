import { PlaceholderBadge } from "@/components/ui";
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
        <h2
          id="about-heading"
          className="max-w-[14ch] headline text-h2 text-paper-100 lg:col-span-5"
        >
          {about.title}.
        </h2>
        <div className="space-y-5 text-lead text-ash-400 lg:col-span-6 lg:col-start-7">
          {about.paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
          <p className="text-small text-ash-600">{organiser}</p>
          {about.placeholder && <PlaceholderBadge />}
        </div>
      </div>
    </section>
  );
}
