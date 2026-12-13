import Image from "next/image";
import type { TeamMember } from "@/lib/data";
import { PlaceholderBadge, SuitIcon, SUIT_META } from "@/components/ui";
import { InkPortrait } from "./InkPortrait";
import styles from "./team.module.css";

function CornerIndex({
  member,
  flip = false,
}: {
  member: TeamMember;
  flip?: boolean;
}) {
  if (!member.suit || !member.rank) return null;
  return (
    <span
      aria-hidden="true"
      className={`absolute z-10 flex flex-col items-center leading-none ${
        flip ? "right-2.5 bottom-2.5 rotate-180" : "top-2.5 left-2.5"
      }`}
    >
      <span className={`font-display text-[1.35em] font-bold ${SUIT_META[member.suit].text}`}>
        {member.rank}
      </span>
      <SuitIcon suit={member.suit} size="0.95em" className="mt-0.5" />
    </span>
  );
}

/**
 * The portrait as a playing card: duotone ink photo (or an ink placeholder portrait), gold
 * hairline frame and, when the club has chosen one, the member's rank and suit as the corner
 * index. Colour returns on hover/focus via CSS (styles.card). `withName` prints the name on
 * the card (3D stage); the roster prints it below the card instead.
 */
export function MemberCard({
  member,
  withName = false,
  className = "",
}: {
  member: TeamMember;
  withName?: boolean;
  className?: string;
}) {
  return (
    <div className={`${styles.card} ${className}`}>
      <div className={styles.photo}>
        {member.photo ? (
          <Image
            src={member.photo}
            alt=""
            fill
            sizes="(min-width: 1024px) 18rem, (min-width: 640px) 30vw, 45vw"
            className={`object-cover ${styles.photoImg}`}
          />
        ) : (
          <InkPortrait id={member.id} name={member.name} placeholder={member.placeholder} />
        )}
      </div>
      <span className={styles.tint} aria-hidden="true" />
      <span className={styles.frame} aria-hidden="true" />
      <CornerIndex member={member} />
      <CornerIndex member={member} flip />
      {withName && (
        <span className={styles.caption}>
          <span className="block font-display text-[1.3em] leading-tight font-bold text-paper-100">
            {member.name}
          </span>
          <span className="mt-1 block font-mono text-[0.7em] tracking-[0.12em] text-paper-100/70 uppercase">
            {member.role}
          </span>
          {member.placeholder && <PlaceholderBadge className="mt-2" />}
        </span>
      )}
    </div>
  );
}

/** Face-down card: the board's seal field. Used to fill thin hands and the back row. */
export function CardBack({ className = "" }: { className?: string }) {
  return (
    <div className={`${styles.card} ${styles.back} ${className}`} aria-hidden="true">
      <span className={styles.frame} />
      <span className={styles.backSeal}>
        <svg viewBox="0 0 64 64" className="size-full" focusable="false">
          <rect x="2" y="2" width="60" height="60" rx="5" className="fill-blood-500" />
          <rect
            x="7"
            y="7"
            width="50"
            height="50"
            rx="2"
            fill="none"
            strokeWidth="1.5"
            className="stroke-paper-50/80"
          />
          <circle cx="32" cy="32" r="13" fill="none" strokeWidth="3" className="stroke-paper-50" />
          <path d="M13 51L51 13" strokeWidth="4.5" className="stroke-blood-500" />
          <path d="M15 49L49 15" strokeWidth="2" className="stroke-ink-950" />
        </svg>
      </span>
    </div>
  );
}
