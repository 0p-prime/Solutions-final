import type { ReactNode } from "react";

export type TagKind = "online" | "offline" | "hybrid" | "team" | "prize" | "neutral";

interface TagProps {
  kind?: TagKind;
  children: ReactNode;
  className?: string;
}

/** Text colour per kind: quiet by default; gold is kept for prize money (docs/02). */
const KIND: Record<TagKind, string> = {
  online: "text-paper-100",
  offline: "text-paper-100",
  hybrid: "text-paper-100",
  team: "text-ash-400",
  prize: "text-gold-400",
  neutral: "text-ash-400",
};

/** Small quiet pill for a fact: mode, team size, prize. Sentence case, no border. */
export function Tag({ kind = "neutral", children, className = "" }: TagProps) {
  return (
    <span
      className={`inline-flex min-h-7 items-center rounded-full bg-ink-900 px-3 py-1 label whitespace-nowrap ${KIND[kind]} ${className}`}
    >
      {children}
    </span>
  );
}
