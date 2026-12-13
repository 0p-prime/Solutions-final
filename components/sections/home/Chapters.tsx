"use client";

import Link from "next/link";
import { forwardRef, useRef } from "react";
import { useGSAP } from "@gsap/react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { Button, SuitIcon } from "@/components/ui";
import { KatanaSvg } from "./NightScene";
import type { ChapterData } from "./types";

type Mode = "scrub3d" | "lite" | "static";

const REDUCED = "(prefers-reduced-motion: reduce)";

/** Lite tier: one pose per chapter in viewport units (portrait-friendly: peeks top/bottom). */
const LITE_POSES = [
  { x: "8vw", y: "16vh", r: -10, s: 1 },
  { x: "-14vw", y: "84vh", r: 8, s: 1 },
  { x: "6vw", y: "14vh", r: 18, s: 1.15 },
  { x: "-12vw", y: "86vh", r: -6, s: 1 },
];

function Chapter({
  chapter,
  index,
  mode,
}: {
  chapter: ChapterData;
  index: number;
  mode: Mode;
}) {
  const right = index % 2 === 1;
  const num = String(index + 1).padStart(2, "0");
  const overCanvas = mode !== "static";

  return (
    <section
      data-chapter={index}
      aria-labelledby={`chapter-${chapter.suit}`}
      className="relative flex min-h-dvh items-center overflow-hidden py-section-sm md:py-section-md"
    >
      {/* readability scrim on the text side */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${
          right
            ? "bg-gradient-to-l from-ink-950/85 via-ink-950/55 to-transparent md:from-ink-950/80 md:via-ink-950/40"
            : "bg-gradient-to-r from-ink-950/85 via-ink-950/55 to-transparent md:from-ink-950/80 md:via-ink-950/40"
        } ${overCanvas ? "" : "opacity-60"}`}
      />
      {/* ghost numeral */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 font-display text-[min(62vw,44vh)] leading-none font-bold text-paper-100/[0.05] select-none ${
          right ? "left-[-4vw]" : "right-[-4vw]"
        }`}
      >
        {num}
      </span>

      <div className="relative mx-auto w-full max-w-content px-5 md:px-10">
        <div data-ch="text" className={`w-full md:w-[46%] ${right ? "md:ml-auto" : ""}`}>
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="font-kanji text-[clamp(3.5rem,8vw,6rem)] leading-none text-blood-500"
            >
              {chapter.kanji}
            </span>
            <span className="h-px w-10 bg-paper-100/30" aria-hidden="true" />
            <p className="flex items-center gap-2 label text-paper-100/80">
              <SuitIcon suit={chapter.suit} size="1rem" />
              <span>
                {num} &middot; {chapter.meaning}
              </span>
            </p>
          </div>

          <h2
            id={`chapter-${chapter.suit}`}
            data-ch="title"
            className="mt-4 font-display text-[clamp(3.25rem,10vw,7rem)] leading-[0.95] font-bold tracking-[-0.02em] text-paper-100 uppercase"
          >
            {chapter.stance}
          </h2>

          <p data-ch="body" className="mt-4 max-w-[30rem] text-body text-paper-100/85">
            <span className="font-semibold text-paper-100">{chapter.meaning}.</span>{" "}
            <span className="capitalize">{chapter.detail}</span>.
          </p>

          <ul
            data-ch="events"
            className="mt-6 max-w-[30rem] divide-y divide-paper-100/10 border-y border-paper-100/10"
          >
            {chapter.events.map((e) => (
              <li key={e.slug}>
                <Link
                  href={`/events/${e.slug}`}
                  className="group flex min-h-11 items-center gap-4 py-2 text-paper-100 transition-colors duration-200 hover:text-white"
                >
                  <span className="w-6 label text-gold-400">{e.rank}</span>
                  <span className="flex-1 font-display text-h3">{e.name}</span>
                  <span
                    aria-hidden="true"
                    className="text-blood-500 transition-transform duration-200 group-hover:translate-x-1"
                  >
                    &rarr;
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <div data-ch="cta" className="mt-7">
            <Button href={`/events?suit=${chapter.suit}`} variant="secondary" arrow>
              Enter the {chapter.stance} games
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * The four suit chapters. In the 3D tiers the same katana (fixed canvas) changes pose behind
 * them; in Lite a fixed SVG katana does the same; in Static they are plain sections.
 */
export const Chapters = forwardRef<
  HTMLDivElement,
  { chapters: ChapterData[]; mode: Mode }
>(function Chapters({ chapters, mode }, ref) {
  const local = useRef<HTMLDivElement | null>(null);
  const katana = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = local.current;
      if (!root || mode === "static") return;
      if (window.matchMedia(REDUCED).matches) return;

      // text reveals: heading by line with a mask, the rest rises
      root.querySelectorAll<HTMLElement>("[data-chapter]").forEach((sec) => {
        const title = sec.querySelector<HTMLElement>("[data-ch=title]");
        const rest = sec.querySelectorAll(
          "[data-ch=body], [data-ch=events] li, [data-ch=cta]",
        );
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: sec,
            start: "top 62%",
            toggleActions: "play none none reverse",
          },
        });
        if (title)
          tl.from(title, { autoAlpha: 0, y: 44, duration: 0.8, ease: "settle" }, 0);
        tl.from(
          rest,
          { autoAlpha: 0, y: 28, duration: 0.7, ease: "settle", stagger: 0.07 },
          0.12,
        );
      });

      // lite tier: the SVG katana changes pose per chapter, scrubbed
      if (mode === "lite" && katana.current) {
        const el = katana.current;
        const poseT = (i: number) => (1.5 + i) / 5;
        gsap.set(el, { x: "120vw", y: "50vh", rotation: 0, autoAlpha: 0 });
        const tl = gsap.timeline({
          defaults: { ease: "power2.inOut" },
          scrollTrigger: {
            trigger: root,
            start: "top bottom",
            end: "bottom top",
            scrub: 1,
          },
        });
        tl.to(el, { autoAlpha: 0.7, duration: 0.1, ease: "none" }, 0.1);
        LITE_POSES.forEach((p, i) => {
          tl.to(
            el,
            { x: p.x, y: p.y, rotation: p.r, scale: p.s, duration: 0.2 },
            poseT(i) - 0.14,
          );
        });
        tl.to(el, { autoAlpha: 0, duration: 0.06, ease: "none" }, 0.96);
        // a gold gleam on each pose
        const gleam = el.querySelector("[data-lite=gleam]");
        if (gleam) {
          LITE_POSES.forEach((_, i) => {
            tl.fromTo(
              gleam,
              { x: 0, opacity: 0 },
              { x: 430, opacity: 1, duration: 0.08, ease: "none" },
              poseT(i) - 0.02,
            );
            tl.to(gleam, { opacity: 0, duration: 0.02, ease: "none" }, poseT(i) + 0.06);
          });
        }
      }
      ScrollTrigger.refresh();
    },
    { scope: local, dependencies: [mode, chapters] },
  );

  return (
    <div
      ref={(node) => {
        local.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      }}
      className={`relative z-10 ${
        mode === "static"
          ? "bg-[radial-gradient(ellipse_at_50%_100%,rgba(200,16,46,0.2),transparent_60%)]"
          : mode === "lite"
            ? "bg-[radial-gradient(ellipse_at_50%_20%,rgba(200,16,46,0.28),transparent_55%),linear-gradient(to_bottom,#07080b,#1a090b_50%,#07080b)]"
            : ""
      }`}
    >
      {mode === "lite" && (
        <div
          ref={katana}
          aria-hidden="true"
          className="pointer-events-none fixed top-0 left-0 z-0 h-[6.5vw] min-h-9 w-[86vw] max-w-[40rem] opacity-0"
        >
          <KatanaSvg />
        </div>
      )}
      {chapters.map((c, i) => (
        <Chapter key={c.suit} chapter={c} index={i} mode={mode} />
      ))}
    </div>
  );
});
