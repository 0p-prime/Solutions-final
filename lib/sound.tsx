"use client";

import {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

/**
 * Sound state (docs/04): muted by default, choice remembered in localStorage.
 * Stage 1 owns the on/off state only; `play` stays a no-op until Stage 3 wires Howler.
 * Audio must never start before the user turns it on.
 */
export interface SoundState {
  enabled: boolean;
  toggle: () => void;
  play: (name: string) => void;
}

const KEY = "solutions:sound";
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

function toggleStored() {
  try {
    window.localStorage.setItem(KEY, read() ? "off" : "on");
  } catch {
    /* private mode: keep silent */
  }
  listeners.forEach((l) => l());
}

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
  const value = useMemo<SoundState>(
    () => ({ enabled, toggle: toggleStored, play: noop }),
    [enabled],
  );
  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}
