"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { Howl } from "howler";

/**
 * Sound (docs/04): muted by default, choice remembered in localStorage. Howler and the
 * files load only after the visitor turns sound on (the toggle click is the user gesture),
 * so nothing is fetched or played before that. Files are original, procedurally
 * synthesised by scripts/audio/make_sounds.py (CREDITS.md).
 *
 * `sfx` is a plain module so non-React code (the R3F scene, GSAP timelines) can trigger
 * sounds and ducking; React code uses `useSound()`.
 */
export type SoundName = "draw" | "slash" | "flip" | "tick" | "start";

export interface SoundState {
  enabled: boolean;
  toggle: () => void;
  play: (name: SoundName) => void;
}

const KEY = "solutions:sound";
const FILES: Record<SoundName | "ambient", { src: string; volume: number }> = {
  ambient: { src: "/audio/ambient.wav", volume: 0.32 },
  draw: { src: "/audio/draw.wav", volume: 0.55 },
  slash: { src: "/audio/slash.wav", volume: 0.7 },
  flip: { src: "/audio/flip.wav", volume: 0.35 },
  tick: { src: "/audio/tick.wav", volume: 0.25 },
  start: { src: "/audio/start.wav", volume: 0.5 },
};

/* ---------- stored on/off ---------- */

const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function setStored(on: boolean) {
  try {
    window.localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* private mode: the choice lasts for this page only */
  }
  listeners.forEach((l) => l());
}

/* ---------- engine ---------- */

let howls: Partial<Record<keyof typeof FILES, Howl>> = {};
let loading: Promise<void> | null = null;
let on = false;
let duckTimer: ReturnType<typeof setTimeout> | undefined;

function load(): Promise<void> {
  loading ??= import("howler").then(({ Howl }) => {
    howls = Object.fromEntries(
      Object.entries(FILES).map(([name, f]) => [
        name,
        new Howl({
          src: [f.src],
          volume: f.volume,
          loop: name === "ambient",
          preload: true,
        }),
      ]),
    );
  });
  return loading;
}

function startAmbient() {
  const a = howls.ambient;
  if (!a || a.playing()) return;
  a.volume(0);
  a.play();
  a.fade(0, FILES.ambient.volume, 1200);
}

function stopAmbient() {
  const a = howls.ambient;
  if (!a || !a.playing()) return;
  a.fade(a.volume(), 0, 400);
  a.once("fade", () => a.pause());
}

/** Shared sound bus (no-ops while sound is off). */
export const sfx = {
  play(name: SoundName) {
    if (!on) return;
    const h = howls[name];
    if (h) h.play();
    else void load().then(() => on && howls[name]?.play());
  },
  /** Lower the ambient for a moment (e.g. under the slash), then bring it back. */
  duck(level = 0.25, holdMs = 700) {
    const a = howls.ambient;
    if (!on || !a?.playing()) return;
    const full = FILES.ambient.volume;
    a.fade(a.volume(), full * level, 120);
    clearTimeout(duckTimer);
    duckTimer = setTimeout(() => a.fade(a.volume(), full, 900), holdMs);
  },
};

function apply(enabled: boolean) {
  on = enabled;
  if (enabled) void load().then(() => on && !document.hidden && startAmbient());
  else stopAmbient();
}

/* ---------- React ---------- */

const noop = () => {};
const SoundContext = createContext<SoundState>({
  enabled: false,
  toggle: noop,
  play: noop,
});

export function useSound(): SoundState {
  return useContext(SoundContext);
}

export function SoundProvider({ children }: { children: ReactNode }) {
  // Server and first client render are always "muted"; the stored choice applies after hydration.
  const enabled = useSyncExternalStore(subscribe, read, () => false);

  useEffect(() => {
    // A stored "on" from a previous visit still waits for a gesture: browsers block audio
    // until then, so start on the first pointer/key interaction.
    if (!enabled) {
      apply(false);
      return;
    }
    if (on) return;
    const arm = () => apply(true);
    window.addEventListener("pointerdown", arm, { once: true });
    window.addEventListener("keydown", arm, { once: true });
    return () => {
      window.removeEventListener("pointerdown", arm);
      window.removeEventListener("keydown", arm);
    };
  }, [enabled]);

  useEffect(() => {
    // one delegated UI tick for every link and button (no per-component wiring)
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest("a[href], button:not([disabled])");
      if (el && !el.hasAttribute("data-no-tick")) sfx.play("tick");
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  useEffect(() => {
    const onVis = () => {
      if (!on) return;
      if (document.hidden) howls.ambient?.pause();
      else startAmbient();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const value = useMemo<SoundState>(
    () => ({
      enabled,
      toggle: () => {
        const next = !read();
        setStored(next);
        apply(next); // the toggle click is the user gesture
      },
      play: sfx.play,
    }),
    [enabled],
  );
  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}
