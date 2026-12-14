"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { cn } from "@/lib/cn";
import { useQuality } from "@/lib/quality-provider";
import type { Tier } from "@/lib/quality";
import { galleryStage, type StageFrame } from "@/components/three/GalleryCanvas";
import { SceneBoundary } from "@/components/sections/home/SceneBoundary";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";
import { Lightbox } from "./Lightbox";
import type { GalleryTile } from "./types";
import styles from "./gallery.module.css";

const GalleryCanvas = dynamic(() => import("@/components/three/GalleryCanvas"), {
  ssr: false,
});

type Mode = "pending" | "stage3d" | "stills" | "static";

interface Chapter {
  title: string;
  body: string;
  placeholder: boolean;
}

interface Props {
  label: string;
  chapters: Chapter[];
  /** The frames in the ring, in order (real photos first, then interim renders). */
  ring: GalleryTile[];
}

/** Progress at which each chapter starts (camera beats in GalleryCanvas). */
const STARTS = [0, 0.2, 0.46, 0.76];

/**
 * Stills rendered from the stage itself, one per chapter (phones, Lite tier, reduced
 * motion, no WebGL). `-p` files are the portrait crops for narrow screens.
 */
const STILLS = [1, 2, 3, 4].map((n) => ({
  wide: `/images/gallery-stage/beat-${n}.webp`,
  tall: `/images/gallery-stage/beat-${n}-p.webp`,
}));

function chapterAt(p: number, count: number): number {
  const starts = count === STARTS.length ? STARTS : STARTS.filter((_, i) => i !== 2);
  let c = 0;
  starts.slice(0, count).forEach((s, i) => {
    if (p >= s) c = i;
  });
  return c;
}

function Still({
  n,
  priority,
  className,
}: {
  n: number;
  priority?: boolean;
  className?: string;
}) {
  const s = STILLS[Math.min(n, STILLS.length - 1)];
  return (
    <picture className={className}>
      <source media="(max-aspect-ratio: 3/4)" srcSet={s.tall} />
      <Image
        src={s.wide}
        alt=""
        fill
        loading="eager"
        fetchPriority={priority ? "high" : "auto"}
        sizes="100vw"
        className="object-cover"
      />
    </picture>
  );
}

/**
 * The /gallery stage (reference video 1): a film camera at the centre of a ring of frames.
 * The section is ~6 screens tall with a sticky stage; scroll drives the camera (rest,
 * pull up into the ring, orbit, dolly into the lens) while a short caption crossfades per
 * chapter. 3D on High/Medium; stills of the same stage on phones and Lite; no pin with
 * reduced motion or without WebGL. Every frame is also in the grid below.
 */
export function GalleryStage({ label, chapters, ring }: Props) {
  const root = useRef<HTMLElement>(null);
  const fade = useRef<HTMLDivElement>(null);
  const quality = useQuality();
  const [lockedTier, setLockedTier] = useState<Tier | null>(null);
  const [reduce, setReduce] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready3d, setReady3d] = useState(false);
  const [chapter, setChapter] = useState(0);
  const [visible, setVisible] = useState(true);
  const [index, setIndex] = useState<number | null>(null);

  // lock the first detected tier, as the home page does: no mid-visit swaps
  if (quality.ready && lockedTier === null) setLockedTier(quality.tier);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduce(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const mode: Mode =
    lockedTier === null
      ? "pending"
      : reduce || lockedTier === "static"
        ? "static"
        : (lockedTier === "high" || lockedTier === "medium") && !failed
          ? "stage3d"
          : "stills";

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    obs.observe(el);
    return () => obs.disconnect();
  }, [mode]);

  const live3d = mode === "stage3d" && ready3d && !failed;
  const show = useCallback(
    (p: number) => {
      setChapter(chapterAt(p, chapters.length));
      // the dolly ends in black; the grid below then scrolls up on the same black
      if (fade.current)
        fade.current.style.opacity = String(Math.min(1, Math.max(0, (p - 0.9) / 0.08)));
    },
    [chapters.length],
  );

  useGSAP(
    () => {
      if (mode === "static" || !root.current) return;
      const st = ScrollTrigger.create({
        trigger: root.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          galleryStage.p = self.progress;
          if (!live3d) show(self.progress);
        },
      });
      galleryStage.p = st.progress;
      // with the 3D stage live, captions and the closing fade follow the camera, not the
      // scrollbar: the camera is speed-capped, so after a fast flick it is still rolling
      // and diving into the lens, and the fade must not cover it
      const tick = () => show(galleryStage.shown);
      if (live3d) gsap.ticker.add(tick);
      else show(st.progress);
      return () => {
        st.kill();
        gsap.ticker.remove(tick);
      };
    },
    { scope: root, dependencies: [mode, chapters.length, live3d, show] },
  );

  const onReady = useCallback(() => setReady3d(true), []);
  const onFail = useCallback(() => setFailed(true), []);
  const frames: StageFrame[] = ring
    .filter((t): t is GalleryTile & { src: string } => !!t.src)
    .map((t, i) => ({ src: t.src, width: t.width, height: t.height, index: i }));

  const lightbox = (
    <Lightbox
      items={ring}
      index={index}
      onIndexChange={setIndex}
      onClose={() => setIndex(null)}
    />
  );

  if (mode === "static") {
    return (
      <section
        aria-label={label}
        data-stage="static"
        className="mx-auto max-w-content px-5 pt-28 md:px-10 md:pt-40"
      >
        <div className="relative aspect-[16/10] overflow-hidden rounded-tile bg-ink-900 max-md:aspect-[4/5]">
          <Still n={1} priority className="absolute inset-0" />
        </div>
        <div className="mt-12 grid gap-10 md:mt-16 md:grid-cols-2">
          {chapters.map((c, i) => {
            const H = i === 0 ? "h1" : "h2";
            return (
              <div key={c.title}>
                <H
                  className={cn(
                    "headline text-paper-100",
                    i === 0 ? "text-h1" : "text-h3",
                  )}
                >
                  {c.title}
                </H>
                <p className="mt-3 max-w-[32rem] text-lead text-ash-400">
                  {c.body}{" "}
                  {c.placeholder && <PlaceholderBadge className="align-middle" />}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  const show3d = mode === "stage3d";

  return (
    <section
      ref={root}
      aria-label={label}
      data-stage={mode}
      data-stage-ready={show3d && ready3d ? "" : undefined}
      className="relative h-[600vh]"
    >
      <div className="sticky top-0 h-dvh overflow-hidden bg-black">
        {/* stills: the whole stage on phones/Lite, the poster under the canvas until it is warm */}
        <div
          aria-hidden="true"
          className={cn(
            "absolute inset-0 transition-opacity duration-700",
            show3d && ready3d && "opacity-0",
          )}
        >
          {STILLS.slice(0, chapters.length).map((_, i) => (
            <Still
              key={i}
              n={i}
              priority={i === 0}
              className={cn(
                "absolute inset-0 transition-opacity duration-700 ease-(--ease-settle) will-change-[opacity]",
                i === chapter || (show3d && i === 0) ? "opacity-100" : "opacity-[0.01]",
              )}
            />
          ))}
        </div>

        {show3d && (
          <div
            aria-hidden="true"
            className={cn(
              "absolute inset-0 transition-opacity duration-700",
              ready3d ? "opacity-100" : "opacity-0",
            )}
          >
            <SceneBoundary onError={onFail}>
              <GalleryCanvas
                frames={frames}
                paused={!visible || index !== null}
                near={visible}
                onReady={onReady}
                onOpen={setIndex}
                onFail={onFail}
              />
            </SceneBoundary>
          </div>
        )}

        {/* keep the caption readable over bright frames */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-black/85 via-black/35 to-transparent"
        />
        <div
          ref={fade}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-black opacity-0"
        />

        <div className="pointer-events-none relative mx-auto flex h-full max-w-content items-end px-5 pb-14 md:px-10 md:pb-20">
          <div className="relative min-h-[11rem] w-full max-w-[34rem] md:min-h-[13rem]">
            {chapters.map((c, i) => {
              const H = i === 0 ? "h1" : "h2";
              return (
                <div
                  key={c.title}
                  aria-hidden={i !== chapter}
                  className={cn(
                    styles.caption,
                    "absolute inset-x-0 bottom-0",
                    i === chapter ? styles.captionOn : styles.captionOff,
                    i < chapter && styles.captionPast,
                  )}
                >
                  <H className="headline text-h2 text-balance text-paper-100">
                    {c.title}
                  </H>
                  <p className="mt-3 text-lead text-pretty text-ash-400">
                    {c.body}
                    {c.placeholder && <PlaceholderBadge className="ml-2 align-middle" />}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {lightbox}
    </section>
  );
}
