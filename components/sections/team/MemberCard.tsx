import Image from "next/image";
import type { TeamMember } from "@/lib/data";
import { PlaceholderBadge, SuitIcon, SUIT_META } from "@/components/ui";
import { InkPortrait } from "./InkPortrait";
import styles from "./team.module.css";

function CornerIndex({ member, flip = false }: { member: TeamMember; flip?: boolean }) {
  if (!member.suit || !member.rank) return null;
  return (
    <span
      aria-hidden="true"
      className={`absolute z-10 flex flex-col items-center leading-none ${
        flip ? "right-2.5 bottom-2.5 rotate-180" : "top-2.5 left-2.5"
      }`}
    >
      <span
        className={`font-display text-[1.35em] font-bold ${SUIT_META[member.suit].text}`}
      >
        {member.rank}
      </span>
      <SuitIcon suit={member.suit} size="0.95em" className="mt-0.5" />
    </span>
  );
}

/**
 * The portrait as a playing card: the member's photo (or a quiet placeholder portrait)
 * and, when the club has chosen one, the member's rank and suit as the corner index.
 * `withName` prints the name on the card (3D stage); the roster prints it below instead.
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
            className="object-cover"
          />
        ) : (
          <InkPortrait
            id={member.id}
            name={member.name}
            placeholder={member.placeholder}
          />
        )}
      </div>
      <CornerIndex member={member} />
      <CornerIndex member={member} flip />
      {withName && (
        <span className={styles.caption}>
          <span className="block headline text-[1.35em] leading-tight text-paper-100">
            {member.name}
          </span>
          <span className="mt-1 block text-[0.9em] text-ash-400">{member.role}</span>
          {member.placeholder && <PlaceholderBadge className="mt-2" />}
        </span>
      )}
    </div>
  );
}

/** Face-down card: one quiet spade on a plain surface. Fills thin hands. */
export function CardBack({ className = "" }: { className?: string }) {
  return (
    <div className={`${styles.card} ${styles.back} ${className}`} aria-hidden="true">
      <span className={styles.backSeal}>
        <svg
          viewBox="0 0 24 24"
          className="size-full"
          fill="currentColor"
          focusable="false"
        >
          <path d="M12 2C12 2 4 8.5 4 13.5a4 4 0 0 0 7 2.6C10.8 18.5 10 20 8.5 22h7c-1.5-2-2.3-3.5-2.5-5.9a4 4 0 0 0 7-2.6C20 8.5 12 2 12 2z" />
        </svg>
      </span>
    </div>
  );
}
