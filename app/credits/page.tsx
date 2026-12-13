import type { Metadata } from "next";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PageMain } from "@/components/layout/PageMain";
import { SectionHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Credits",
  description: "Fonts, libraries and assets used by the Solutions 2K27 website.",
};

export default function CreditsPage() {
  // Read at build time (static export). CREDITS.md stays the single source.
  const text = readFileSync(join(process.cwd(), "CREDITS.md"), "utf8");
  return (
    <PageMain>
      <SectionHeader as="h1" label="Thanks" title="Credits" kanji="謝" />
      <pre className="mt-section-sm font-mono text-small leading-relaxed whitespace-pre-wrap text-ash-400">
        {text}
      </pre>
    </PageMain>
  );
}
