"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "@/lib/gsap";
import { cn } from "@/lib/cn";
import { showcase } from "@/components/three/ShowcaseCanvas";
import { useLoadState } from "@/lib/intro/store";
import { whenScrollQuiet } from "@/lib/scroll-quiet";
import { SceneBoundary } from "./SceneBoundary";
import type { HomeData } from "./types";

const ShowcaseCanvas = dynamic(() => import("@/components/three/ShowcaseCanvas"), {
  ssr: false,
});

type Mode = "pending" | "scrub3d" | "lite" | "static";

/** Stills rendered from the showcase scene, one per beat (phones, no WebGL, reduced motion). */
const STILLS = [
  "/images/showcase/beat-1.webp",
  "/images/showcase/beat-2.webp",
  "/images/showcase/beat-3.webp",
];

interface Props {
  data: NonNullable<HomeData["showcase"]>;
  mode: Mode;
}

/**
 * The samurai, lit like a product shot: a sticky stage about three screens long. Scroll
 * moves the camera through three beats (full figure, helmet, the draw) while the copy
 * beside him changes. 3D on High/Medium; image stills on phones; no pin with reduced motion.
 */
export function SamuraiShowcase({ data, mode }: Props) {
  const root = useRef<HTMLElement>(null);
  const [beat, setBeat] = useState(0);
  // once armed the canvas stays mounted (remounting would re-upload and recompile)
  const [armed, setArmed] = useState(false);
  // the intro scene is loaded and compiled: its models are decoded and the GPU is free
  const { sceneWarm: ready } = useLoadState();
  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduce(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Arm the canvas soon after the intro is ready (it warms up behind the hero: texture
  // uploads and shader links there are cheap; mid-scroll they were a ~0.4 s hitch), or
  // when the section comes within two screens, whichever is first. Render only on screen.
  useEffect(() => {
    if (!ready) return;
    let dead = false;
    const id = window.setTimeout(() => {
      // mounting the canvas is ~0.2 s of main-thread work: do it while the visitor is still
      void whenScrollQuiet(600, () => dead).then(() => setArmed(true));
    }, 1200);
    return () => {
      dead = true;
      window.clearTimeout(id);
    };
  }, [ready]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const nearObs = new IntersectionObserver(
      ([e]) => {
        setNear(e.isIntersecting);
        if (e.isIntersecting) setArmed(true);
      },
      {
        rootMargin: "200% 0px",
      },
    );
    const visObs = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    nearObs.observe(el);
    visObs.observe(el);
    return () => {
      nearObs.disconnect();
      visObs.disconnect();
    };
  }, []);

  useGSAP(
    () => {
      if (reduce) return;
      const st = ScrollTrigger.create({
        trigger: root.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          showcase.p = self.progress;
          setBeat(self.progress < 0.3 ? 0 : self.progress < 0.62 ? 1 : 2);
        },
      });
      return () => st.kill();
    },
    { scope: root, dependencies: [reduce] },
  );

  const use3d = mode === "scrub3d" && !failed && !reduce;

  if (reduce || mode === "static") {
    return (
      <section aria-label={data.label} className="px-5 py-section-lg md:px-10">
        <div className="mx-auto grid max-w-content items-center gap-10 md:grid-cols-2">
          <div className="relative aspect-[4/5] overflow-hidden rounded-tile bg-ink-900">
            <Image
              src={STILLS[0]}
              alt="The armoured samurai of Solutions 2K27, lit in a dark studio"
              fill
              sizes="(min-width: 768px) 50vw, 100vw"
              className="object-cover"
            />
          </div>
          <div className="space-y-10">
            {data.beats.map((b) => (
              <div key={b.title}>
                <h2 className="headline text-h2 text-paper-100">{b.title}</h2>
                <p className="mt-3 max-w-[30rem] text-lead text-ash-400">{b.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section ref={root} aria-label={data.label} className="relative h-[320vh]">
      <div className="sticky top-0 h-dvh overflow-hidden">
        {use3d && armed ? (
          <SceneBoundary onError={() => setFailed(true)}>
            <ShowcaseCanvas
              paused={!visible}
              near={near}
              onFail={() => setFailed(true)}
            />
          </SceneBoundary>
        ) : (
          STILLS.map((src, i) => (
            <Image
              key={src}
              src={src}
              alt=""
              fill
              sizes="100vw"
              className={cn(
                "object-cover object-[65%_50%] transition-opacity duration-700",
                i === beat ? "opacity-100" : "opacity-0",
              )}
            />
          ))
        )}

        {/* keep the copy readable over the figure on narrow screens */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent md:bg-gradient-to-r md:via-black/10"
        />

        <div className="relative mx-auto flex h-full max-w-content items-end px-5 pb-16 md:items-center md:px-10 md:pb-0">
          <div className="relative min-h-[14rem] w-full max-w-[30rem]">
            {data.beats.map((b, i) => (
              <div
                key={b.title}
                aria-hidden={i !== beat}
                className={cn(
                  "absolute inset-x-0 bottom-0 transition-[opacity,transform] duration-500 ease-(--ease-settle) md:top-1/2 md:bottom-auto md:-translate-y-1/2",
                  i === beat ? "opacity-100" : "pointer-events-none opacity-0",
                  i < beat && "md:-translate-y-[60%]",
                  i > beat && "md:-translate-y-[40%]",
                )}
              >
                <h2 className="headline text-h1 text-paper-100">{b.title}</h2>
                <p className="mt-4 text-lead text-ash-400">{b.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
