"use client";

import { useRef, type CSSProperties } from "react";
import { useGSAP } from "@gsap/react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import type { TeamMember } from "@/lib/data";
import { PlaceholderBadge, SUIT_META } from "@/components/ui";
import { MemberCard } from "./MemberCard";
import { SocialLinks } from "./SocialLinks";
import { r2, seeded, type TeamChapter } from "./team-data";
import styles from "./team.module.css";

const TOUCH_QUERY = "(max-width: 767px), (pointer: coarse)";

function Member({ member }: { member: TeamMember }) {
  const tilt = r2((seeded(`tilt:${member.id}`)() - 0.5) * 6);
  return (
    <li data-reveal="">
      <article className={`${styles.member} group`}>
        <div className={styles.tilt} style={{ "--tilt": `${tilt}deg` } as CSSProperties}>
          <MemberCard member={member} className="text-[13px] sm:text-[15px]" />
        </div>
        <p className="mt-4 font-display text-h3 leading-tight font-bold text-ink-950">
          {member.name}
        </p>
        <p className="mt-1 font-mono text-small tracking-[0.06em] text-ink-700 uppercase">
          {member.role}
        </p>
        {member.suit && member.rank && (
          <p className="sr-only">
            Card: {member.rank} of {SUIT_META[member.suit].label}
          </p>
        )}
        <SocialLinks member={member} />
        {member.placeholder && <PlaceholderBadge className="mt-3 text-ink-700!" />}
      </article>
    </li>
  );
}

/**
 * The information layer: every member, grouped, in a plain grid on rice paper. Always
 * rendered (the 3D stage is an optional show before it). On touch/narrow screens the cards
 * tilt slightly and rise in once; with reduced motion nothing moves.
 */
export function TeamRoster({ chapters }: { chapters: TeamChapter[] }) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(
        { touch: TOUCH_QUERY, reduce: "(prefers-reduced-motion: reduce)" },
        (ctx) => {
          const { touch, reduce } = ctx.conditions as { touch: boolean; reduce: boolean };
          if (!touch || reduce) return;
          const items = gsap.utils.toArray<HTMLElement>("[data-reveal]", root.current);
          gsap.set(items, { autoAlpha: 0, y: 60, scale: 0.94 });
          ScrollTrigger.batch(items, {
            start: "top 92%",
            once: true,
            onEnter: (batch) =>
              gsap.to(batch, {
                autoAlpha: 1,
                y: 0,
                scale: 1,
                duration: 0.75,
                ease: "settle",
                stagger: 0.08,
                overwrite: true,
              }),
          });
        },
      );
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      id="roster"
      aria-label="Team roster"
      tabIndex={-1}
      className="relative bg-paper-50 text-ink-950 outline-none"
    >
      <div className="mx-auto max-w-content space-y-section-sm px-5 py-section-sm md:space-y-section-md md:px-10 md:py-section-md">
        {chapters.map((ch) => (
          <section key={ch.group} aria-labelledby={`team-${ch.group}`}>
            <div className="flex items-end gap-4 border-b border-ink-950/15 pb-5 md:gap-6">
              <span
                aria-hidden="true"
                className="font-kanji text-[clamp(3rem,6vw,4.5rem)] leading-[0.85] text-blood-500"
              >
                {ch.kanji}
              </span>
              <div className="min-w-0 flex-1">
                <h2
                  id={`team-${ch.group}`}
                  className="font-display text-h2 font-bold text-ink-950"
                >
                  {ch.title}
                </h2>
                <p className="mt-1 text-small text-ink-700">{ch.subtitle}</p>
              </div>
              <p className="hidden shrink-0 label text-ink-700 sm:block">
                {ch.members.length} {ch.members.length === 1 ? "member" : "members"}
              </p>
            </div>

            {ch.domains.map((block) => (
              <div key={block.domain ?? "_"} className="mt-8 md:mt-10">
                {block.domain && (
                  <h3 className="mb-6 flex items-center gap-3 label text-blood-500">
                    <span aria-hidden="true" className="h-px w-8 bg-blood-500" />
                    {block.domain}
                  </h3>
                )}
                <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-8">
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
