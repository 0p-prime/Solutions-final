"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "@/lib/gsap";
import { sceneFileUrls } from "@/lib/intro/assets";
import { CHAPTER_RANGE, introStore, resetLoad, setLoad } from "@/lib/intro/store";
import { stepDown, type Tier } from "@/lib/quality";
import { useQuality } from "@/lib/quality-provider";
import { useLenis } from "@/lib/smooth-scroll";
import { Chapters } from "./Chapters";
import { SamuraiShowcase } from "./SamuraiShowcase";
import { buildIntroTimeline } from "./intro-timeline";
import { IntroOverlay } from "./IntroOverlay";
import { Loader } from "./Loader";
import { NightScene } from "./NightScene";
import { SceneBoundary } from "./SceneBoundary";
import { SkipIntro } from "./SkipIntro";
import type { HomeData } from "./types";
import { FinalCta, VisaStrip } from "./VisaStrip";
import { FeaturedGames } from "./FeaturedGames";
import { AboutBoard } from "./AboutBoard";
import { SponsorsTeaser } from "./SponsorsTeaser";

// The 3D chunk (three, R3F, drei, postprocessing, scene) loads lazily, after first paint.
const IntroCanvas = dynamic(() => import("@/components/three/IntroCanvas"), {
  ssr: false,
});
// Lite tier: the hero katana alone through the chapters (no city), loaded near them.
const KatanaStage = dynamic(() => import("@/components/three/KatanaStage"), {
  ssr: false,
});

const SKIP_KEY = "solutions:intro-skipped";
const skipListeners = new Set<() => void>();
const readSkip = () => {
  try {
    return window.sessionStorage.getItem(SKIP_KEY) === "1";
  } catch {
    return false;
  }
};
const subscribeSkip = (cb: () => void) => {
  skipListeners.add(cb);
  return () => skipListeners.delete(cb);
};

/** The loader plays once per page load session of the SPA; client navigations back skip it. */
let loaderPlayed = false;

type Mode = "pending" | "scrub3d" | "lite" | "static";

export function HomeExperience({ data }: { data: HomeData }) {
  const quality = useQuality();
  const lenis = useLenis();
  const skipped = useSyncExternalStore(subscribeSkip, readSkip, () => false);

  const [failed, setFailed] = useState(false);
  const [degradeSteps, setDegradeSteps] = useState(0);
  const [lockedTier, setLockedTier] = useState<Tier | null>(null);
  const [mount3d, setMount3d] = useState(false);
  const [paused, setPaused] = useState(false);
  const [inIntro, setInIntro] = useState(true);
  const [loaderDone, setLoaderDone] = useState(loaderPlayed);
  const [stageOn, setStageOn] = useState(false);

  // Lock the first detected tier (the quality provider's early FPS samples would otherwise
  // step down while shaders compile); the 3D scene reports its own sustained decline later.
  if (quality.ready && lockedTier === null) setLockedTier(quality.tier);

  let tier: Tier = failed ? "static" : (lockedTier ?? "static");
  // the scene's own frame-rate monitor can step High down to Medium, never out of 3D: the
  // katana and the chapters stay the same on every device that started in 3D
  for (let i = 0; i < degradeSteps; i++) {
    const next = stepDown(tier);
    if (next === "lite" && (tier === "high" || tier === "medium")) break;
    tier = next;
  }
  const mode: Mode =
    lockedTier === null
      ? "pending"
      : tier === "high" || tier === "medium"
        ? "scrub3d"
        : tier === "lite"
          ? "lite"
          : "static";

  const rootRef = useRef<HTMLDivElement>(null);
  const storyRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLElement>(null);
  const chaptersRef = useRef<HTMLDivElement>(null);

  const final = mode === "static" || mode === "pending" || skipped;
  // the lite tier still gets the real katana in the chapters, unless the device asked to
  // save data or renders WebGL in software
  const liteKatana =
    mode === "lite" && !/saveData|software/i.test(quality.detection?.reason ?? "");

  /* ---- load state ---- */
  useEffect(() => {
    resetLoad();
  }, []);
  useEffect(() => {
    // The page never waits for the 3D: the intro opens on black, and the scene fades in
    // underneath once its shaders are compiled (IntroCanvas LoadReporter)
    if (mode !== "pending") setLoad({ progress: 1, ready: true });
  }, [mode]);

  /* ---- start the 3D downloads at first paint on desktop-class screens ----
     Tier detection waits for idle and probes WebGL (~0.5-2 s); the 3D code and the models
     do not depend on its answer (one set of files for High and Medium), so they download
     meanwhile. Phones, touch screens and reduced motion skip this. */
  useEffect(() => {
    const capable = window.matchMedia(
      "(pointer: fine) and (min-width: 768px) and (prefers-reduced-motion: no-preference)",
    ).matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection?.saveData;
    if (!capable || saveData) return;
    // download only: parsing would block the main thread while the loader is up
    for (const url of sceneFileUrls())
      fetch(url)
        .then((r) => r.arrayBuffer())
        .catch(() => {});
    import("@/components/three/IntroCanvas").catch(() => {});
  }, []);

  /* ---- lazy-mount the 3D chunk after first paint ---- */
  // built once the loader has opened (its models are already downloading), so building the
  // scene never stalls the loader's closing cut
  useEffect(() => {
    if (mode !== "scrub3d" || !loaderDone) return;
    const id = window.setTimeout(() => setMount3d(true), 60);
    return () => window.clearTimeout(id);
  }, [mode, loaderDone]);

  /* ---- pause rendering off-screen / hidden tab ---- */
  useEffect(() => {
    const onVis = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  /* ---- pointer for wind / parallax (fine pointers only) ---- */
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const onMove = (e: PointerEvent) => {
      introStore.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      introStore.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  /* ---- scroll: intro timeline, chapter progress, on-screen detection ---- */
  useGSAP(
    () => {
      const root = rootRef.current;
      const intro = introRef.current;
      if (!root || !intro || mode === "pending") return;

      introStore.chapterX = 0;
      let cleanup: (() => void) | undefined;
      if (final) {
        introStore.intro = 1;
      } else {
        introStore.intro = 0;
        cleanup = buildIntroTimeline(
          root,
          intro,
          mode === "scrub3d" ? "scrub3d" : "lite",
        );
      }

      const triggers: ScrollTrigger[] = [];
      if (chaptersRef.current && liteKatana) {
        triggers.push(
          ScrollTrigger.create({
            trigger: chaptersRef.current,
            start: "top 250%",
            once: true,
            onEnter: () => setStageOn(true),
          }),
        );
      }
      if (chaptersRef.current && (mode === "scrub3d" || liteKatana)) {
        triggers.push(
          ScrollTrigger.create({
            trigger: chaptersRef.current,
            start: "top bottom",
            end: "bottom top",
            onUpdate: (self) => {
              introStore.chapterX = self.progress * CHAPTER_RANGE;
            },
          }),
        );
      }
      if (storyRef.current) {
        triggers.push(
          ScrollTrigger.create({
            trigger: storyRef.current,
            start: "top bottom",
            end: "bottom top",
            onToggle: (self) => setPaused(document.hidden || !self.isActive),
          }),
        );
      }
      if (!final) {
        triggers.push(
          ScrollTrigger.create({
            trigger: intro,
            start: "top top",
            end: "bottom bottom",
            // progress-based (not just onToggle) so a fast jump past the intro, e.g. an
            // anchor or End key, still hides Skip intro; React drops same-value updates
            onToggle: (self) => setInIntro(self.progress < 1),
            onUpdate: (self) => setInIntro(self.progress < 1),
            onRefresh: (self) => setInIntro(self.progress < 1),
          }),
        );
      } else {
        setInIntro(false);
      }
      ScrollTrigger.refresh();
      return () => {
        cleanup?.();
        triggers.forEach((t) => t.kill());
      };
    },
    { scope: rootRef, dependencies: [mode, final, liteKatana], revertOnUpdate: true },
  );

  const handleSkip = useCallback(() => {
    try {
      window.sessionStorage.setItem(SKIP_KEY, "1");
    } catch {
      /* private mode: still skip for this view */
    }
    skipListeners.forEach((l) => l());
    lenis?.scrollTo(0, { immediate: true });
    window.scrollTo(0, 0);
  }, [lenis]);

  const handleLoaderDone = useCallback(() => {
    loaderPlayed = true;
    setLoaderDone(true);
  }, []);

  const handleFail = useCallback(() => setFailed(true), []);
  const handleDegrade = useCallback(() => setDegradeSteps((n) => n + 1), []);

  const tier3d: "high" | "medium" = tier === "high" ? "high" : "medium";

  return (
    <div ref={rootRef} className="relative">
      {!loaderDone && <Loader onDone={handleLoaderDone} />}

      {/* story = intro + chapters; the fixed 3D canvas is clipped to it */}
      <div ref={storyRef} className="relative [clip-path:inset(0)]">
        {mode === "scrub3d" && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-0 bg-black"
          >
            {mount3d && (
              <SceneBoundary onError={handleFail}>
                <IntroCanvas
                  tier={tier3d}
                  paused={paused}
                  onFail={handleFail}
                  onDegrade={loaderDone ? handleDegrade : undefined}
                  visa={{ target: data.visaTarget, label: data.visaLabel }}
                />
              </SceneBoundary>
            )}
            {tier3d === "medium" && (
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_48%,rgba(4,4,8,0.7)_100%)]" />
            )}
          </div>
        )}

        <section
          ref={introRef}
          aria-label="Solutions 2K27"
          className={`relative z-10 w-full ${final ? "h-dvh" : "h-[350vh] md:h-[500vh]"}`}
        >
          <IntroOverlay
            data={data}
            final={final}
            backdrop={
              mode === "lite" || mode === "static" ? (
                <NightScene
                  visaLabel={data.visaLabel}
                  still={mode === "static" || skipped}
                />
              ) : undefined
            }
          />
        </section>

        {liteKatana && stageOn && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_at_50%_20%,rgba(200,16,46,0.22),transparent_60%),linear-gradient(to_bottom,#07080b,#140809)]"
          >
            <SceneBoundary onError={() => setStageOn(false)}>
              <KatanaStage paused={paused} />
            </SceneBoundary>
          </div>
        )}

        <Chapters
          ref={chaptersRef}
          chapters={data.chapters}
          mode={mode === "pending" ? "static" : mode}
          katana3d={liteKatana}
        />
      </div>

      {data.showcase && <SamuraiShowcase data={data.showcase} mode={mode} />}
      <VisaStrip data={data} />
      <FeaturedGames games={data.featured} />
      <AboutBoard about={data.about} organiser={data.organiser} />
      <SponsorsTeaser sponsors={data.sponsors} />
      <FinalCta data={data} />

      {loaderDone && inIntro && !final && <SkipIntro onSkip={handleSkip} />}
    </div>
  );
}
