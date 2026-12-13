"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * Stub until Stage 3 (docs/04: Howler, muted by default, remembered in localStorage).
 * The shape is final enough for components to depend on.
 */
export interface SoundState {
  enabled: boolean;
  toggle: () => void;
  play: (name: string) => void;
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
  return (
    <SoundContext.Provider value={{ enabled: false, toggle: noop, play: noop }}>
      {children}
    </SoundContext.Provider>
  );
}
