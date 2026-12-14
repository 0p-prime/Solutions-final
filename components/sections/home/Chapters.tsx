"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { forwardRef, useRef } from "react";
import { useGSAP } from "@gsap/react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { Button, SUIT_META, SuitIcon } from "@/components/ui";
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

/**
 * The suit's card, on the side away from the text (desktop): it swings in as the chapter
 * arrives, faces the reader while the chapter is read and turns away as it leaves (scrubbed
 * in `Chapters`). Shows the suit and how many games it holds.
 */
function SuitCard({ chapter, right }: { chapter: ChapterData; right: boolean }) {
  const corner = (
    <span className="flex flex-col items-center gap-1 leading-none">
      <span className="headline text-[1.75rem] text-paper-100 tabular-nums">
        {chapter.total}
      </span>
      <SuitIcon suit={chapter.suit} size="1.1rem" />
    </span>
  );
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute top-1/2 hidden -translate-y-1/2 [perspective:1400px] md:block ${
        right ? "left-[6%] lg:left-[9%]" : "right-[6%] lg:right-[9%]"
      }`}
    >
      <div
        data-ch="card"
        className="relative flex aspect-[5/7] w-[clamp(13rem,19vw,20rem)] flex-col items-center justify-center rounded-card border border-paper-100/10 bg-ink-900 shadow-[0_50px_90px_-30px_rgba(0,0,0,0.9)] will-change-transform"
      >
        <span className="absolute top-4 left-4">{corner}</span>
        <span className="absolute right-4 bottom-4 rotate-180">{corner}</span>
        <SuitIcon suit={chapter.suit} size="42%" />
        <span className="mt-5 text-small text-ash-400">
          {chapter.total} {chapter.total === 1 ? "game" : "games"}
        </span>
      </div>
    </div>
  );
}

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
      {overCanvas && <SuitCard chapter={chapter} right={right} />}
      <div className="relative mx-auto w-full max-w-content px-5 md:px-10">
        <div data-ch="text" className={`w-full md:w-[44%] ${right ? "md:ml-auto" : ""}`}>
          <p
            data-ch="kicker"
            className="flex items-center gap-2 text-body text-paper-100/80"
          >
            <SuitIcon suit={chapter.suit} size="1rem" />
            {SUIT_META[chapter.suit].label}
          </p>

          <h2
            id={`chapter-${chapter.suit}`}
            data-ch="title"
            className="display-rust mt-3 text-[clamp(3rem,-0.5rem+7.2vw,5.5rem)] leading-[0.95] uppercase rust-iron"
          >
            {chapter.meaning}
          </h2>

          <p data-ch="body" className="mt-5 max-w-[30rem] text-lead text-ash-400">
            {chapter.rule}. Our games: {chapter.detail}.
          </p>

          <ul data-ch="events" className="mt-8 max-w-[30rem]">
            {chapter.events.map((e) => (
              <li key={e.slug}>
                <Link
                  href={`/events/${e.slug}`}
                  className="group flex min-h-11 items-center justify-between gap-4 py-1.5 text-[1.1875rem] font-medium text-paper-100/90 transition-colors duration-200 hover:text-paper-100"
                >
                  {e.name}
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 text-ash-600 transition-[color,transform] duration-200 group-hover:translate-x-0.5 group-hover:text-paper-100"
                  />
                </Link>
              </li>
            ))}
          </ul>

          <div data-ch="cta" className="mt-6">
            <Button href={`/events?suit=${chapter.suit}`} variant="ghost">
              See all {SUIT_META[chapter.suit].label} games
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
  const rail = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = local.current;
      if (!root || mode === "static") return;
      if (window.matchMedia(REDUCED).matches) return;

      // Each chapter is played by the scroll (scrubbed, so it runs backwards on the way up):
      // the suit card swings in and the text arrives, both hold while it is read, then the
      // text lifts away and the card turns aside.
      const secs = root.querySelectorAll<HTMLElement>("[data-chapter]");
      secs.forEach((sec, i) => {
        const title = sec.querySelector<HTMLElement>("[data-ch=title]");
        const rest = gsap.utils.toArray<HTMLElement>(
          "[data-ch=kicker], [data-ch=body], [data-ch=events] li, [data-ch=cta]",
          sec,
        );
        const card = sec.querySelector<HTMLElement>("[data-ch=card]");
        const dir = i % 2 === 1 ? -1 : 1; // the card sits right of the text, then left
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: sec,
            start: "top bottom",
            end: "bottom top",
            scrub: 0.6,
          },
        });
        if (card) {
          tl.fromTo(
            card,
            { yPercent: 60, rotationY: -70 * dir, rotationZ: 12 * dir, autoAlpha: 0 },
            {
              yPercent: 0,
              rotationY: -8 * dir,
              rotationZ: 3 * dir,
              autoAlpha: 1,
              duration: 0.38,
              ease: "power2.out",
            },
            0.04,
          )
            .to(card, { yPercent: -8, rotationY: 6 * dir, duration: 0.32 }, 0.42)
            .to(
              card,
              {
                yPercent: -60,
                rotationY: 70 * dir,
                rotationZ: -8 * dir,
                autoAlpha: 0,
                duration: 0.26,
                ease: "power2.in",
              },
              0.74,
            );
        }
        if (title)
          tl.fromTo(
            title,
            { yPercent: 50, autoAlpha: 0 },
            { yPercent: 0, autoAlpha: 1, duration: 0.2, ease: "power2.out" },
            0.14,
          );
        tl.fromTo(
          rest,
          { y: 48, autoAlpha: 0 },
          { y: 0, autoAlpha: 1, duration: 0.18, stagger: 0.02, ease: "power2.out" },
          0.18,
        );
        tl.to(
          [title, ...rest].filter(Boolean),
          { y: -56, autoAlpha: 0, duration: 0.16, stagger: 0.008, ease: "power1.in" },
          0.8,
        );

        // which suit is on screen, for the tracker
        ScrollTrigger.create({
          trigger: sec,
          start: "top center",
          end: "bottom center",
          onToggle: (self) => {
            if (!self.isActive || !rail.current) return;
            rail.current
              .querySelectorAll<HTMLElement>("[data-rail]")
              .forEach((el, j) => (el.dataset.on = String(j === i)));
          },
        });
      });
      if (rail.current) {
        const el = rail.current;
        ScrollTrigger.create({
          trigger: root,
          start: "top 60%",
          end: "bottom 40%",
          onToggle: (self) =>
            gsap.to(el, {
              autoAlpha: self.isActive ? 1 : 0,
              duration: 0.3,
              overwrite: true,
            }),
        });
      }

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
      {mode !== "static" && (
        // where the reader is among the four suits (the headings carry it for assistive tech)
        <div
          ref={rail}
          aria-hidden="true"
          className="pointer-events-none invisible fixed bottom-6 left-1/2 z-20 flex -translate-x-1/2 items-center gap-5 rounded-full bg-ink-950/60 px-5 py-2.5 opacity-0 backdrop-blur-md"
        >
          {chapters.map((c, i) => (
            <span
              key={c.suit}
              data-rail
              data-on={i === 0}
              className="group flex items-center gap-2 text-small text-paper-100/35 transition-colors duration-300 data-[on=true]:text-paper-100"
            >
              <SuitIcon
                suit={c.suit}
                size="0.95rem"
                className="opacity-40 transition-opacity duration-300 group-data-[on=true]:opacity-100"
              />
              <span className="hidden group-data-[on=true]:inline">{c.meaning}</span>
            </span>
          ))}
        </div>
      )}
      {chapters.map((c, i) => (
        <Chapter key={c.suit} chapter={c} index={i} mode={mode} />
      ))}
    </div>
  );
});
