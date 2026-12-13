import type { Metadata } from "next";
import { getSite, getTeam } from "@/lib/data";
import { buildChapters } from "@/components/sections/team/team-data";
import { TeamStage } from "@/components/sections/team/TeamStage";
import { TeamRoster } from "@/components/sections/team/TeamRoster";
import styles from "@/components/sections/team/team.module.css";

export const metadata: Metadata = {
  title: "Team",
  description:
    "The Technical Board behind Solutions 2K27: faculty coordinators, the core team, domain heads and event coordinators.",
};

export default function TeamPage() {
  const site = getSite();
  const chapters = buildChapters(getTeam().members);

  return (
    <main className="relative">
      <noscript>
        <style>{`[data-intro] [data-stage=scaler],[data-intro] [data-cap="0"],[data-intro] [data-ghost="0"]{visibility:visible!important}`}</style>
      </noscript>
      <header className={styles.header}>
        <div className="mx-auto w-full max-w-content px-5 pt-28 pb-12 md:px-10 md:pt-36 md:pb-16">
          <p className="label text-neon-cyan">{site.organiser}</p>
          <h1 className="mt-3 max-w-[14ch] font-display text-h1 font-bold text-paper-100">
            The people dealing the cards
          </h1>
          <p className="mt-4 max-w-xl text-paper-100/75">
            Every game at {site.name} {site.edition} is run by the Technical Board. Meet the people
            behind every round.
          </p>
        </div>
      </header>
      <TeamStage chapters={chapters} />
      <TeamRoster chapters={chapters} />
    </main>
  );
}
