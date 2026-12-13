import type { TeamMember } from "@/lib/data";
import { PlaceholderBadge, SUIT_META } from "@/components/ui";
import { MemberCard } from "./MemberCard";
import { SocialLinks } from "./SocialLinks";
import type { TeamChapter, TeamGroup } from "./team-data";

/** Card size steps down the groups: faculty and core largest, coordinators smallest. */
const GRID: Record<TeamGroup, string> = {
  faculty: "grid-cols-2 sm:grid-cols-3 gap-x-4 sm:gap-x-6 lg:gap-x-8",
  core: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 sm:gap-x-6 lg:gap-x-8",
  head: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 sm:gap-x-6 lg:gap-x-8",
  coordinator: "grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-x-4 sm:gap-x-5",
};

function Member({ member }: { member: TeamMember }) {
  return (
    <li>
      <article>
        <MemberCard member={member} className="text-[13px] sm:text-[15px]" />
        <p className="mt-4 font-medium text-pretty text-paper-100">{member.name}</p>
        <p className="mt-0.5 text-small text-ash-400">{member.role}</p>
        {member.suit && member.rank && (
          <p className="sr-only">
            Card: {member.rank} of {SUIT_META[member.suit].label}
          </p>
        )}
        <SocialLinks member={member} />
        {member.placeholder && <PlaceholderBadge className="mt-3" />}
      </article>
    </li>
  );
}

/**
 * Every member, grouped, in plain grids on the page's black. Always rendered: the 3D stage
 * above is an optional show on desktop, this carries all names and links.
 */
export function TeamRoster({ chapters }: { chapters: TeamChapter[] }) {
  return (
    <section
      id="roster"
      aria-label="Team roster"
      tabIndex={-1}
      className="scroll-mt-16 outline-none"
    >
      <div className="mx-auto max-w-content space-y-section-sm px-5 pt-8 pb-section-sm md:space-y-section-md md:px-10 md:pt-section-sm md:pb-section-md">
        {chapters.map((ch) => (
          <section key={ch.group} aria-labelledby={`team-${ch.group}`}>
            <h2 id={`team-${ch.group}`} className="headline text-h2 text-paper-100">
              {ch.title}
            </h2>
            <p className="mt-2 text-lead text-ash-400">{ch.subtitle}</p>

            {ch.domains.map((block) => (
              <div key={block.domain ?? "_"} className="mt-10 md:mt-12">
                {block.domain && (
                  <h3 className="mb-6 headline text-h3 text-paper-100">{block.domain}</h3>
                )}
                <ul className={`grid gap-y-10 ${GRID[ch.group]}`}>
                  {block.members.map((m) => (
                    <Member key={m.id} member={m} />
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </div>
    </section>
  );
}
