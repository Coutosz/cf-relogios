"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { playCue, type SoundCue } from "./engine";

type SoundState = {
  /** OFF by default; the choice is remembered in localStorage. */
  enabled: boolean;
  setEnabled: (on: boolean) => void;
};

export const useSoundPrefs = create<SoundState>()(
  persist(
    (set) => ({
      enabled: false,
      setEnabled: (enabled) => set({ enabled }),
    }),
    {
      name: "cf-sound-v1",
      storage: createJSONStorage(() => localStorage),
      merge: (persisted, current) => ({
        ...current,
        enabled: (persisted as Partial<SoundState> | undefined)?.enabled === true,
      }),
    },
  ),
);

/** Plays a cue only when the visitor enabled sound. Call it from user-initiated handlers. */
export function playSound(cue: SoundCue) {
  if (!useSoundPrefs.getState().enabled) return;
  if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches && cue === "tick") return;
  playCue(cue);
}
