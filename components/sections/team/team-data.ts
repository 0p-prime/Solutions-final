import type { TeamMember } from "@/lib/data";

export type TeamGroup = TeamMember["group"];

export interface DomainBlock {
  /** null for members of non-head groups, or heads without a domain. */
  domain: string | null;
  members: TeamMember[];
}

/** One group of the team = one chapter on the stage and one block in the roster. */
export interface TeamChapter {
  group: TeamGroup;
  /** Decorative kanji (red glyph + ghost watermark). */
  kanji: string;
  title: string;
  subtitle: string;
  /** All members in page order (heads already grouped by domain). */
  members: TeamMember[];
  domains: DomainBlock[];
}

/** Page order (docs/03): faculty coordinators, core team, heads by domain, coordinators. */
const ORDER: readonly TeamGroup[] = ["faculty", "core", "head", "coordinator"];

const META: Record<TeamGroup, { kanji: string; title: string; subtitle: string }> = {
  faculty: { kanji: "師", title: "Faculty coordinators", subtitle: "Guidance from the AIT faculty" },
  core: { kanji: "核", title: "Core team", subtitle: "Plans and runs the fest" },
  head: { kanji: "頭", title: "Heads", subtitle: "One lead per domain" },
  coordinator: { kanji: "結", title: "Coordinators", subtitle: "Run the games on the day" },
};

function groupByDomain(members: TeamMember[]): DomainBlock[] {
  const blocks: DomainBlock[] = [];
  for (const m of members) {
    const key = m.domain ?? null;
    let block = blocks.find((b) => b.domain === key);
    if (!block) {
      block = { domain: key, members: [] };
      blocks.push(block);
    }
    block.members.push(m);
  }
  // heads without a domain first, then domains in the order the club listed them
  return blocks.sort((a, b) => (a.domain === null ? -1 : b.domain === null ? 1 : 0));
}

function listDomains(domains: string[]): string {
  if (domains.length <= 1) return domains[0] ?? "";
  return `${domains.slice(0, -1).join(", ")} and ${domains[domains.length - 1]}`;
}

export function buildChapters(members: TeamMember[]): TeamChapter[] {
  return ORDER.flatMap((group) => {
    const list = members.filter((m) => m.group === group);
    if (list.length === 0) return [];
    const meta = META[group];
    const domains = group === "head" ? groupByDomain(list) : [{ domain: null, members: list }];
    const named = domains.flatMap((d) => (d.domain ? [d.domain] : []));
    return [
      {
        group,
        kanji: meta.kanji,
        title: meta.title,
        subtitle:
          group === "head" && named.length > 0
            ? `Leads for ${listDomains(named)}`
            : meta.subtitle,
        members: domains.flatMap((d) => d.members),
        domains,
      },
    ];
  });
}

/* ---------- deterministic pseudo-random (no Math.random at render: hydration-safe) ---------- */

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32 seeded by a string: same sequence on the server and the client. */
export function seeded(seed: string): () => number {
  let a = hashString(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Round for inline styles so server and client strings match exactly. */
export const r2 = (n: number) => Math.round(n * 100) / 100;

/** Initials for a real member without a photo ("Asha Rao" -> "AR"). */
export function initials(name: string): string {
  const words = name
    .replace(/\(.*?\)/g, " ")
    .split(/\s+/)
    .filter((w) => w && w.toUpperCase() !== "TBA");
  return words
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

export const pad2 = (n: number) => String(n).padStart(2, "0");
