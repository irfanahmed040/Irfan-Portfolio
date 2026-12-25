"use client";

import { useSyncExternalStore } from "react";

/**
 * Cold-open state lives on <html data-intro="run|skip|still|done">.
 * An inline script in <head> sets it before first paint (see layout.tsx),
 * so CSS can hold the letterbox shut with no flash.
 */
export const INTRO_DONE_EVENT = "monolith:open";

const subscribe = (cb: () => void) => {
  window.addEventListener(INTRO_DONE_EVENT, cb);
  return () => window.removeEventListener(INTRO_DONE_EVENT, cb);
};
const getSnapshot = () => document.documentElement.dataset.intro !== "run";
const getServerSnapshot = () => false;

/** true once the cold open has finished (or was skipped). */
export function useIntroDone() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function finishIntro() {
  document.documentElement.dataset.intro = "done";
  window.dispatchEvent(new Event(INTRO_DONE_EVENT));
}
