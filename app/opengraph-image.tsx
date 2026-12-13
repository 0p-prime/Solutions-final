import { getSite } from "@/lib/data";
import { OG_SIZE, renderOg } from "@/lib/og";

export const dynamic = "force-static";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = `${getSite().name} ${getSite().edition}: ${getSite().theme}`;

export default async function Image() {
  const site = getSite();
  return renderOg({
    kicker: `${site.name.toUpperCase()} ${site.edition} · TECH FEST`,
    title: site.theme,
    meta: [site.tagline.toUpperCase()],
    footnote: site.organiser,
  });
}
