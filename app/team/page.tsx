import type { Metadata } from "next";
import { getTeam } from "@/lib/data";
import { PageMain } from "@/components/layout/PageMain";
import { SectionHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Team",
  description: "The Technical Board behind Solutions 2K27.",
};

const GROUP_LABEL = {
  faculty: "Faculty coordinators",
  core: "Core team",
  head: "Heads",
  coordinator: "Coordinators",
} as const;

export default function TeamPage() {
  const { groups, members } = getTeam();
  return (
    <PageMain>
      <SectionHeader as="h1" label="Technical Board" title="The team" kanji="和">
        Placeholder layout. The member gallery arrives in Stage 2.
      </SectionHeader>
      <div className="mt-section-sm space-y-12">
        {groups.map((g) => {
          const list = members.filter((m) => m.group === g);
          if (list.length === 0) return null;
          return (
            <section key={g} aria-labelledby={`group-${g}`}>
              <h2 id={`group-${g}`} className="label text-gold-400">
                {GROUP_LABEL[g]}
              </h2>
              <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {list.map((m) => (
                  <li key={m.id} className="border border-ink-700 bg-ink-900 p-5">
                    <div
                      aria-hidden="true"
                      className="mb-4 aspect-[4/5] border border-dashed border-ink-700"
                    />
                    <p className="font-display text-h3 font-bold">{m.name}</p>
                    <p className="text-small text-ash-400">{m.role}</p>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </PageMain>
  );
}
