import type { TeamMember } from "@/lib/data";

type Platform = keyof TeamMember["links"];

const LABEL: Record<Platform, string> = {
  linkedin: "LinkedIn",
  instagram: "Instagram",
  github: "GitHub",
};

const ORDER: Platform[] = ["linkedin", "instagram", "github"];

/** Simple original pictograms (not the platforms' logo files). */
function Icon({ platform }: { platform: Platform }) {
  const common = {
    viewBox: "0 0 24 24",
    width: 18,
    height: 18,
    "aria-hidden": true,
    focusable: "false" as const,
  };
  if (platform === "linkedin")
    return (
      <svg {...common} fill="currentColor">
        <rect x="3" y="9" width="4" height="12" rx="0.5" />
        <circle cx="5" cy="5" r="2.2" />
        <path d="M10 9h3.8v1.8c.6-1.1 2-2.1 4-2.1 3.3 0 4.2 2.1 4.2 5.2V21h-4v-6.3c0-1.5-.4-2.6-1.8-2.6-1.5 0-2.2 1.1-2.2 2.6V21h-4z" />
      </svg>
    );
  if (platform === "instagram")
    return (
      <svg {...common} fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.3" cy="6.7" r="0.6" fill="currentColor" />
      </svg>
    );
  return (
    <svg
      {...common}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8.5 7 3.5 12l5 5M15.5 7l5 5-5 5M13.5 4.5l-3 15" />
    </svg>
  );
}

/** Optional profile links as 44px icon buttons, each labelled with the member's name. */
export function SocialLinks({ member }: { member: TeamMember }) {
  const links = ORDER.flatMap((p) => {
    const href = member.links[p];
    return href ? [{ p, href }] : [];
  });
  if (links.length === 0) return null;
  return (
    <ul className="mt-2 -ml-3 flex">
      {links.map(({ p, href }) => (
        <li key={p}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${member.name} on ${LABEL[p]} (opens in a new tab)`}
            className="inline-flex size-11 items-center justify-center rounded-full text-ash-400 transition-colors duration-200 hover:bg-paper-100/10 hover:text-paper-100 motion-reduce:transition-none"
          >
            <Icon platform={p} />
          </a>
        </li>
      ))}
    </ul>
  );
}
