"use client";

import { useEffect, useMemo, useRef } from "react";
import { useGSAP } from "@gsap/react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { ease } from "@/lib/motion";
import { useQuality } from "@/lib/quality-provider";
import type { TeamMember } from "@/lib/data";
import { CardBack, MemberCard } from "./MemberCard";
import { pad2, r2, seeded, type TeamChapter } from "./team-data";
import styles from "./team.module.css";

/** Keep in sync with the gate in team.module.css. */
export const STAGE_QUERY =
  "(min-width: 768px) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

/* ---------- scene constants (px / deg) ---------- */
const PERSPECTIVE = 1200;
const RING = 1000; // radius of the ring the hands sit on
const DECK_RING = 1750; // radius of the face-down back row
const DECK_COUNT = 10;
const SPREAD = 11; // degrees between cards of one hand
const MAX_PER_HAND = 5; // the stage is the show; the roster lists everyone
const MIN_HAND = 3; // thin groups are padded with face-down cards
const CENTRE_SCALE = 1.15;
const HAND_STEP = 34; // z step between neighbouring cards of a hand

/* ---------- timeline units ---------- */
const SEG = 1.4; // one chapter: hold + move + hold
const MOVE = 1; // the move between two chapters
const EXIT = 1.3; // final dolly to the centre card and the fade to black
const SCROLL_PER_UNIT = 90; // % of viewport height scrolled per timeline second

/** Camera at rest on a chapter, pulled back between chapters, and at the exit. */
const REST = { x: 200, y: 150, z: -720, rx: 0, cy: -250 };
const PULLED = { x: 80, y: 70, z: -1550, rx: -9, cy: -180 };
const EXIT_POSE = { x: 0, y: 40, z: 260, rx: 0, cy: 0 };

type Slot =
  | { kind: "member"; key: string; member: TeamMember; a: number; r: number; t: string }
  | { kind: "filler"; key: string; a: number; r: number; t: string };

interface Layout {
  thetas: number[];
  slots: Slot[];
  deck: { key: string; a: number; t: string }[];
}

function buildLayout(chapters: TeamChapter[]): Layout {
  const n = chapters.length;
  const gap = Math.min(120, 360 / Math.max(n, 3));
  const thetas = chapters.map((_, k) => k * gap);
  const slots: Slot[] = [];

  chapters.forEach((ch, k) => {
    const shown: (TeamMember | null)[] = ch.members.slice(0, MAX_PER_HAND);
    // pad thin hands with face-down cards, alternating sides
    for (let i = 0; shown.length < MIN_HAND; i++) {
      if (i % 2 === 0) shown.unshift(null);
      else shown.push(null);
    }
    const mid = (shown.length - 1) / 2;
    shown.forEach((m, j) => {
      const rand = seeded(`slot:${ch.group}:${j}:${m?.id ?? "back"}`);
      const off = j - mid;
      const a = r2(thetas[k] + off * SPREAD);
      // a held hand: each card sits a little in front of the one to its left, so the
      // tangent planes never cross inside the overlap (no depth-sorting seams)
      // faces always sit in front of the face-down fillers of their hand
      const z = r2(RING + (j + (m ? shown.length : 0)) * HAND_STEP);
      const y = r2(off * off * 16 + (rand() - 0.5) * 12);
      const rz = r2(off * 4.5 + (rand() - 0.5) * 3);
      const t = `rotateY(${a}deg) translate3d(0px, ${y}px, ${z}px) rotateZ(${rz}deg)`;
      const key = `${ch.group}-${j}`;
      slots.push(
        m
          ? { kind: "member", key, member: m, a, r: z, t }
          : { kind: "filler", key, a, r: z, t },
      );
    });
  });

  const deck = Array.from({ length: DECK_COUNT }, (_, i) => {
    const rand = seeded(`deck:${i}`);
    const a = r2(i * (360 / DECK_COUNT) + 14 + (rand() - 0.5) * 10);
    const y = r2(-400 + (rand() - 0.5) * 90);
    const rz = r2((rand() - 0.5) * 16);
    return {
      key: `deck-${i}`,
      a,
      t: `rotateY(${a}deg) translate3d(0px, ${y}px, ${DECK_RING}px) rotateZ(${rz}deg) scale(0.85)`,
    };
  });

  return { thetas, slots, deck };
}

const worldTransform = (c: { x: number; y: number; z: number; rx: number; ry: number }) =>
  `translate3d(${c.x}px, ${c.y}px, ${c.z}px) rotateX(${c.rx}deg) rotateY(${c.ry}deg)`;
const centreTransform = (cy: number, cr: number) =>
  `translate3d(0px, ${cy}px, 0px) rotateY(${cr}deg) scale(${CENTRE_SCALE})`;

/** Hermite smoothstep, for depth fog. */
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/**
 * The /team show (reference video 1, adapted): a pinned, scroll-scrubbed CSS-3D stage. Each
 * team group is a fanned hand of playing-card portraits on a ring; a virtual camera (the
 * `.world` transform) orbits from hand to hand and dollies out and back in between them, then
 * pushes toward the centre card and fades to black before the roster takes over. Desktop with
 * a fine pointer only; hidden by CSS elsewhere (the roster carries all information).
 */
export function TeamStage({ chapters }: { chapters: TeamChapter[] }) {
  const root = useRef<HTMLDivElement>(null);
  // the entrance waits for the global quality probe (a heavy synchronous WebGL check that
  // runs right after hydration), so its first frames are not blocked
  const { ready } = useQuality();
  const readyRef = useRef(ready);
  const startRef = useRef<(() => void) | null>(null);
  const { thetas, slots, deck } = useMemo(() => buildLayout(chapters), [chapters]);
  const n = chapters.length;
  const restWorld = worldTransform({ ...REST, ry: -thetas[0] });

  useGSAP(
    () => {
      const stage = root.current;
      if (!stage || n === 0) return;
      const q = gsap.utils.selector(stage);
      const strike = ease.strike;
      const mm = gsap.matchMedia();

      mm.add(STAGE_QUERY, (ctx) => {
        // tweens created later (from scroll callbacks) are recorded in this matchMedia
        // context, so mm.revert() on unmount or breakpoint change kills them too
        const inCtx =
          <A extends unknown[]>(fn: (...args: A) => void) =>
          (...args: A) =>
            ctx.add(() => fn(...args));
        const scaler = q("[data-stage=scaler]")[0] as HTMLElement;
        const rig = q("[data-stage=rig]")[0] as HTMLElement;
        const world = q("[data-stage=world]")[0] as HTMLElement;
        const centre = q("[data-stage=centre]")[0] as HTMLElement;
        const dark = q("[data-stage=dark]")[0] as HTMLElement;
        const bar = q("[data-stage=bar]")[0] as HTMLElement;
        const hud = q("[data-stage=hud]")[0] as HTMLElement;
        const caps = q("[data-cap]") as HTMLElement[];
        const ghosts = q("[data-ghost]") as HTMLElement[];
        const rails = q("[data-rail]") as HTMLElement[];

        // fit the scene to the viewport (1440x900 is the design size); not per frame
        const fit = () => {
          const s = gsap.utils.clamp(
            0.62,
            1.25,
            Math.min(window.innerWidth / 1440, window.innerHeight / 900),
          );
          scaler.style.transform = `scale(${s})`;
        };
        fit();
        window.addEventListener("resize", fit);

        // fog targets: one entry per rendered card, angles cached (no layout reads)
        const fog = [
          ...slots.map((s) => ({
            els: q(`[data-slot="${s.key}"] > *`) as HTMLElement[],
            a: s.a,
            r: s.r,
            dim: 1,
            last: -1,
          })),
          ...deck.map((d) => ({
            els: q(`[data-deck="${d.key}"]`) as HTMLElement[],
            a: d.a,
            r: DECK_RING,
            dim: 0.5,
            last: -1,
          })),
        ];

        const cam = { ...REST, ry: -thetas[0], cr: thetas[0], dark: 0 };
        let active = 0;
        let moving = false;

        const showCap = inCtx<[next: number, delay?: number]>((next, delay = 0.12) => {
          const inn = caps[next];
          gsap.killTweensOf([inn, ...inn.querySelectorAll("*"), ghosts[next]]);
          gsap.set(inn, { autoAlpha: 1, y: 0, filter: "blur(0px)" });
          const tl = gsap.timeline({ delay });
          tl.fromTo(
            inn.querySelector("[data-kanji]"),
            { autoAlpha: 0, scale: 0.86 },
            { autoAlpha: 1, scale: 1, duration: 0.45, ease: "blade" },
            0,
          )
            .fromTo(
              inn.querySelectorAll("[data-meta]"),
              { autoAlpha: 0, y: 10 },
              { autoAlpha: 1, y: 0, duration: 0.4, ease: "settle", stagger: 0.06 },
              0.05,
            )
            .fromTo(
              inn.querySelectorAll("[data-word]"),
              { autoAlpha: 0, yPercent: 60, filter: "blur(6px)" },
              {
                autoAlpha: 1,
                yPercent: 0,
                filter: "blur(0px)",
                duration: 0.5,
                ease: "settle",
                stagger: 0.05,
                clearProps: "filter",
              },
              0,
            )
            .fromTo(
              inn.querySelector("[data-line]"),
              { scaleX: 0 },
              { scaleX: 1, duration: 0.25, ease: "blade" },
              0.08,
            );
          gsap.fromTo(
            ghosts[next],
            { autoAlpha: 0, scale: 1.06 },
            { autoAlpha: 0.06, scale: 1, duration: 0.6, ease: "settle", delay },
          );
          rails.forEach((el, i) => {
            if (i === next) el.setAttribute("data-active", "");
            else el.removeAttribute("data-active");
          });
        });

        const hideCap = inCtx<[prev: number]>((prev) => {
          const out = caps[prev];
          gsap.killTweensOf([out, ...out.querySelectorAll("*"), ghosts[prev]]);
          gsap.to(out, {
            autoAlpha: 0,
            y: -12,
            filter: "blur(8px)",
            duration: 0.3,
            ease: "power2.in",
          });
          gsap.to(ghosts[prev], { autoAlpha: 0, duration: 0.3 });
        });

        // entrance "deal": offsets added on top of the scroll camera, so scrolling during the
        // intro composes with it. It also sweeps every hand past the lens once, which
        // rasterises all card layers up front (no first-scroll stutter).
        const off = { ry: 0, z: 0, y: 0, rx: 0 };

        // one pass per rendered frame: pure maths + style writes, no layout reads
        const render = () => {
          const ry = cam.ry + off.ry;
          const camZ = cam.z + off.z;
          world.style.transform = worldTransform({
            x: cam.x,
            y: cam.y + off.y,
            z: camZ,
            rx: cam.rx + off.rx,
            ry,
          });
          centre.style.transform = centreTransform(cam.cy, cam.cr);
          for (const f of fog) {
            const phi = ((f.a + ry) * Math.PI) / 180;
            const d = PERSPECTIVE - (camZ + f.r * Math.cos(phi));
            const o =
              Math.round(
                f.dim * (1 - 0.84 * smooth(950, 2900, d)) * smooth(260, 560, d) * 100,
              ) / 100;
            if (o === f.last) continue;
            f.last = o;
            for (const el of f.els) {
              el.style.opacity = String(o);
              // hide only cards about to cross the camera (never rasterised huge);
              // far cards stay rendered so they are not re-rasterised on every return
              el.style.visibility = o < 0.02 && d < 600 ? "hidden" : "";
            }
          }
          const cd = PERSPECTIVE - camZ;
          centre.style.opacity = String(
            Math.round(smooth(380, 900, cd) * (1 - 0.35 * smooth(1200, 2000, cd)) * 100) /
              100,
          );
          dark.style.opacity = String(cam.dark);
        };

        const tl = gsap.timeline({
          paused: true,
          defaults: { ease: "power2.inOut" },
          onUpdate: () => {
            if (!moving) {
              // no hover hit-testing while cards slide under a resting pointer
              moving = true;
              stage.setAttribute("data-moving", "");
            }
            render();
            bar.style.transform = `scaleX(${tl.progress()})`;
            const next = Math.min(n - 1, Math.max(0, Math.round(tl.time() / SEG)));
            if (next !== active) {
              hideCap(active);
              showCap(next);
              active = next;
            }
          },
        });

        tl.addLabel("c0", 0);
        for (let k = 0; k < n - 1; k++) {
          const t0 = k * SEG + (SEG - MOVE) / 2;
          tl.to(
            cam,
            { ry: -thetas[k + 1], cr: 180 * (k + 1) + thetas[k + 1], duration: MOVE },
            t0,
          )
            .to(cam, { ...PULLED, duration: MOVE / 2, ease: "power2.out" }, t0)
            .to(cam, { ...REST, duration: MOVE / 2, ease: "power2.in" }, t0 + MOVE / 2)
            .addLabel(`c${k + 1}`, (k + 1) * SEG);
        }
        const tExit = (n - 1) * SEG + (SEG - MOVE) / 2;
        tl.to(
          cam,
          {
            ...EXIT_POSE,
            ry: -thetas[n - 1] - 58,
            cr: 180 * n + thetas[n - 1] + 58,
            duration: EXIT,
            ease: "power2.in",
          },
          tExit,
        )
          .to(
            cam,
            { dark: 1, duration: EXIT * 0.45, ease: "power1.in" },
            tExit + EXIT * 0.55,
          )
          .to(
            hud,
            { autoAlpha: 0, duration: EXIT * 0.3, ease: "none" },
            tExit + EXIT * 0.7,
          )
          .addLabel("end", tExit + EXIT);

        // chapter 1 caption visible, the rest hidden (CSS defaults) whenever this mode starts
        gsap.set([...caps, ...ghosts], { clearProps: "all" });
        rails.forEach((el, i) =>
          i === 0
            ? el.setAttribute("data-active", "")
            : el.removeAttribute("data-active"),
        );

        ScrollTrigger.create({
          trigger: stage,
          start: "top top",
          end: `+=${Math.round(tl.duration() * SCROLL_PER_UNIT)}%`,
          pin: true,
          scrub: 1,
          animation: tl,
          onScrubComplete: () => {
            moving = false;
            stage.removeAttribute("data-moving");
          },
          snap: {
            snapTo: "labels",
            duration: { min: 0.25, max: 0.7 },
            delay: 0.1,
            ease: strike,
          },
        });
        render();

        // Start the deal once the main thread is idle (hydration and the global quality
        // probe run right after this effect); the world stays hidden until then.
        const startIntro = () => {
          if (window.scrollY < 8) {
            gsap.set([caps[0], ghosts[0]], { autoAlpha: 0 });
            off.ry = 330;
            off.z = -1100;
            off.y = -60;
            off.rx = -10;
            render();
            ctx.add(() => {
              gsap.to(off, {
                ry: 0,
                z: 0,
                y: 0,
                rx: 0,
                duration: 2.1,
                ease: "power3.out",
                onUpdate: render,
              });
            });
            if (active === 0) showCap(0, 1.1);
          }
          stage.removeAttribute("data-intro");
        };
        let started = false;
        let raf = 0;
        const scheduleIntro = () => {
          if (started) return;
          started = true;
          raf = requestAnimationFrame(() => (raf = requestAnimationFrame(startIntro)));
        };
        startRef.current = scheduleIntro;
        if (readyRef.current) scheduleIntro();
        // never leave the stage hidden if the probe is slow or missing
        const fallback = window.setTimeout(scheduleIntro, 2500);

        // faint pointer parallax on the rig (stillness, not drift)
        const rotY = gsap.quickTo(rig, "rotationY", {
          duration: 1.4,
          ease: "power3.out",
        });
        const rotX = gsap.quickTo(rig, "rotationX", {
          duration: 1.4,
          ease: "power3.out",
        });
        let w = window.innerWidth;
        let h = window.innerHeight;
        const onResize = () => {
          w = window.innerWidth;
          h = window.innerHeight;
        };
        const onMove = (e: PointerEvent) => {
          rotY(((e.clientX / w) * 2 - 1) * 1.6);
          rotX(-((e.clientY / h) * 2 - 1) * 1.1);
        };
        window.addEventListener("resize", onResize);
        stage.addEventListener("pointermove", onMove);

        return () => {
          cancelAnimationFrame(raf);
          window.clearTimeout(fallback);
          startRef.current = null;
          stage.removeAttribute("data-intro");
          window.removeEventListener("resize", fit);
          window.removeEventListener("resize", onResize);
          stage.removeEventListener("pointermove", onMove);
        };
      });

      return () => mm.revert();
    },
    { scope: root, dependencies: [chapters] },
  );

  useEffect(() => {
    readyRef.current = ready;
    if (ready) startRef.current?.();
  }, [ready]);

  if (n === 0) return null;

  return (
    <div ref={root} className={styles.stage} data-team-stage="" data-intro="pending">
      {/* 3D world (decorative: the roster below carries every name and link) */}
      <div aria-hidden="true">
        <div data-stage="scaler" className={styles.space}>
          <div data-stage="rig" className={styles.space}>
            <div
              data-stage="world"
              className={styles.space}
              style={{ transform: restWorld }}
            >
              {deck.map((d) => (
                <div
                  key={d.key}
                  data-deck={d.key}
                  className={styles.deck}
                  style={{ transform: d.t }}
                >
                  <CardBack />
                </div>
              ))}
              <div
                data-stage="centre"
                className={styles.centre}
                style={{ transform: centreTransform(REST.cy, 0) }}
              >
                <CardBack />
              </div>
              {slots.map((s) => (
                <div
                  key={s.key}
                  data-slot={s.key}
                  className={styles.slot}
                  style={{ transform: s.t }}
                >
                  {s.kind === "member" ? (
                    <div className={styles.face}>
                      <MemberCard member={s.member} withName />
                    </div>
                  ) : (
                    <div className={styles.face}>
                      <CardBack />
                    </div>
                  )}
                  <div className={styles.faceBack}>
                    <CardBack />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* fade to black for the exit */}
      <div
        data-stage="dark"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-ink-950 opacity-0"
      />

      {/* captions, rail, watermark, HUD */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_12%_88%,rgba(7,8,11,0.85),rgba(7,8,11,0.4)_55%,transparent_80%)]" />

        {chapters.map((ch, k) => (
          <span
            key={ch.group}
            data-ghost={k}
            className={`${styles.ghost} absolute top-[18%] right-[3vw] font-kanji text-[min(34vw,52vh)] leading-none text-paper-100 select-none`}
          >
            {ch.kanji}
          </span>
        ))}

        {chapters.map((ch, k) => (
          <div
            key={ch.group}
            data-cap={k}
            className={`${styles.cap} absolute bottom-[calc(3.5rem+7vh)] left-5 flex items-end gap-5 md:left-10 lg:left-[max(2.5rem,calc((100vw-80rem)/2+2.5rem))]`}
          >
            <span
              data-kanji=""
              className="font-kanji text-[clamp(4.5rem,8vw,7.5rem)] leading-[0.85] text-blood-500"
            >
              {ch.kanji}
            </span>
            <div className="max-w-[34rem]">
              <p data-meta="" className="label text-gold-400">
                {pad2(k + 1)} / {pad2(n)}
                <span className="ml-4 text-paper-100/60">
                  {ch.members.length} {ch.members.length === 1 ? "member" : "members"}
                </span>
              </p>
              <p className="mt-2 font-display text-[clamp(2.25rem,3.6vw,3.75rem)] leading-[0.95] font-bold tracking-[-0.02em] text-paper-100 uppercase">
                {ch.title.split(" ").map((w, i) => (
                  <span key={i} data-word="" className={styles.word}>
                    {w}
                    {i < ch.title.split(" ").length - 1 ? " " : ""}
                  </span>
                ))}
              </p>
              <span
                data-line=""
                className="mt-3 block h-px w-24 origin-left bg-blood-500"
              />
              <p data-meta="" className="mt-3 font-mono text-small text-paper-100/70">
                {ch.subtitle}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* bottom HUD: progress + the way out for keyboard and impatient users */}
      <div
        data-stage="hud"
        className="absolute inset-x-0 bottom-0 flex items-center gap-6 border-t border-paper-100/10 bg-ink-950/60 px-5 md:px-10"
      >
        <ol aria-hidden="true" className="flex items-center gap-5">
          {chapters.map((ch, k) => (
            <li
              key={ch.group}
              data-rail={k}
              data-active={k === 0 ? "" : undefined}
              className={`${styles.railItem} flex items-center gap-2 label text-paper-100/40`}
            >
              <span className={`${styles.railMark} size-2 border border-paper-100/40`} />
              <span className="hidden xl:inline">{ch.title}</span>
              <span className="xl:hidden">{pad2(k + 1)}</span>
            </li>
          ))}
        </ol>
        <span aria-hidden="true" className="relative h-px flex-1 bg-paper-100/10">
          <span
            data-stage="bar"
            className="absolute inset-0 origin-left scale-x-0 bg-gold-400"
          />
        </span>
        <a
          href="#roster"
          className="inline-flex min-h-11 items-center label text-paper-100/80 transition-colors duration-200 hover:text-paper-100"
        >
          Skip to the roster
        </a>
      </div>
    </div>
  );
}
