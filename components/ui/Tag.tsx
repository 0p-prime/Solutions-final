import type { ReactNode } from "react";

export type TagKind = "online" | "offline" | "hybrid" | "team" | "prize" | "neutral";

interface TagProps {
  kind?: TagKind;
  children: ReactNode;
  className?: string;
}

const KIND: Record<TagKind, { chip: string; dot: string }> = {
  online: { chip: "border-neon-cyan/50 text-paper-100", dot: "bg-neon-cyan" },
  offline: { chip: "border-paper-100/40 text-paper-100", dot: "bg-paper-100" },
  hybrid: { chip: "border-paper-100/40 text-paper-100", dot: "bg-neon-cyan" },
  team: { chip: "border-ink-700 text-ash-400", dot: "" },
  prize: { chip: "border-gold-400/60 text-gold-400", dot: "" },
  neutral: { chip: "border-ink-700 text-ash-400", dot: "" },
};

/** Small mono chip: mode (online/offline), team size, prize. */
export function Tag({ kind = "neutral", children, className = "" }: TagProps) {
  const k = KIND[kind];
  return (
    <span
      className={`inline-flex min-h-6 items-center gap-1.5 rounded-xs border bg-ink-900 px-2 py-1 label whitespace-nowrap ${k.chip} ${className}`}
    >
      {k.dot && <span aria-hidden="true" className={`size-1.5 rounded-full ${k.dot}`} />}
      {children}
    </span>
  );
}
