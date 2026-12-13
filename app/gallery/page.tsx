import type { Metadata } from "next";
import { getGallery } from "@/lib/data";
import { PageMain } from "@/components/layout/PageMain";
import { SectionHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Moments from past editions of Solutions.",
};

export default function GalleryPage() {
  const items = getGallery();
  return (
    <PageMain>
      <SectionHeader as="h1" label="Past editions" title="Gallery" kanji="影">
        Placeholder layout. Photos and the lightbox arrive in Stage 2.
      </SectionHeader>
      <ul className="mt-section-sm grid grid-cols-2 gap-4 md:grid-cols-3">
        {items.map((it) => (
          <li
            key={it.id}
            className="flex aspect-[4/3] items-end border border-dashed border-ink-700 bg-ink-900 p-3"
          >
            <span className="label text-ash-400">{it.edition}</span>
          </li>
        ))}
      </ul>
    </PageMain>
  );
}
