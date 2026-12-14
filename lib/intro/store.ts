import { useSyncExternalStore } from "react";

/**
 * Mutable, non-React state shared by the scroll timeline (writes) and the R3F scene (reads
 * in useFrame). Never put this in React state (docs/04, 06).
 */
export const introStore = {
  /** Intro progress 0..1 (scrubbed by scroll). */
  intro: 0,
  /** Scroll position through the chapters in viewport heights (0 = chapters just entering). */
  chapterX: 0,
  /** Render only while the story is on screen and the tab is visible. */
  active: true,
  /** Normalised pointer -1..1. */
  pointer: { x: 0, y: 0 },
};

export const CHAPTER_RANGE = 5;

/* ---------- load progress (tiny external store so the loader never imports drei) ---------- */

interface LoadState {
  /** 0..1 */
  progress: number;
  /** True once the page can show (the loader closes; the 3D scene may still be warming). */
  ready: boolean;
  /** True once the intro's 3D scene is loaded, compiled and showing (High/Medium only). */
  sceneWarm: boolean;
}

let loadState: LoadState = { progress: 0, ready: false, sceneWarm: false };
const listeners = new Set<() => void>();

export function setLoad(patch: Partial<LoadState>): void {
  const next = { ...loadState, ...patch };
  if (patch.progress !== undefined)
    next.progress = Math.max(loadState.progress, patch.progress);
  if (
    next.progress === loadState.progress &&
    next.ready === loadState.ready &&
    next.sceneWarm === loadState.sceneWarm
  )
    return;
  loadState = next;
  listeners.forEach((l) => l());
}

export function resetLoad(): void {
  loadState = { progress: 0, ready: false, sceneWarm: false };
  listeners.forEach((l) => l());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export function useLoadState(): LoadState {
  return useSyncExternalStore(
    subscribe,
    () => loadState,
    () => loadState,
  );
}
