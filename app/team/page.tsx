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
        <style>{`[data-intro] [data-stage=scaler],[data-intro] [data-cap="0"]{visibility:visible!important}`}</style>
      </noscript>
      <header className={styles.header}>
        <div className="mx-auto w-full max-w-content px-5 pt-28 pb-12 md:px-10 md:pt-36 md:pb-16">
          <h1 className="max-w-[16ch] headline text-h1 text-balance text-paper-100">
            The people behind every game
          </h1>
          <p className="mt-5 max-w-[34rem] text-lead text-pretty text-ash-400">
            {site.name} {site.edition} is planned and run by the {site.organiser}.
          </p>
        </div>
      </header>
      <TeamStage chapters={chapters} />
      <TeamRoster chapters={chapters} />
    </main>
  );
}
