import type { SceneId } from "@/lib/stage";

/**
 * Letterbox owns the scene state and the chrome's frame loop; the nav and its
 * phone menu listen here, so nothing in the nav keeps scroll state of its own.
 */

type SceneFn = (s: SceneId) => void;

const sceneSubs = new Set<SceneFn>();
let current: SceneId = 0;

/** Called with the current shot now, then on every change. */
export function onScene(fn: SceneFn) {
  sceneSubs.add(fn);
  fn(current);
  return () => {
    sceneSubs.delete(fn);
  };
}

export function emitScene(s: SceneId) {
  current = s;
  sceneSubs.forEach((fn) => fn(s));
}

const ticks = new Set<() => void>();

/** Runs inside Letterbox's ticker, once per frame. Keep it cheap: bail when nothing moved. */
export function onChromeTick(fn: () => void) {
  ticks.add(fn);
  return () => {
    ticks.delete(fn);
  };
}

export function chromeTick() {
  ticks.forEach((fn) => fn());
}
