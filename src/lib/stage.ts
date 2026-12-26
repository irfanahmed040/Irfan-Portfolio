/**
 * Shared scene state. DOM-side code (GSAP, pointer, scroll) writes it and the
 * WebGL loop reads it every frame, so nothing per-frame goes through React.
 */

/** 0 title (the only shot with the monolith), then one per section. */
export type SceneId = number;

export const stage = {
  /** pointer target in -1..1, +y up */
  pointer: { x: 0, y: 0 },
  /** cold-open reveal, 0..1 */
  open: 0,
  /** hero scroll, 0..1 (pinned on tall desktops) */
  hero: 0,
  /** the hero pin turns the slab once (tall desktop with WebGL) */
  dive: false,
  /** set once the WebGL layer has drawn its first frame */
  ready: false,
  /** this load opens with the flight through the slab (tall desktop with WebGL) */
  flightIntro: false,
  /** the cold-open flight through the slab, 0..1; the slab shows as it ends */
  flight: 0,
  /** every card of type for the run inside the slab is built and uploaded */
  insideReady: false,
  /** cold-open hairline around the slab: 0..1 draws it, 1..2 fades it out */
  outline: 0,
  /** current shot: 0 title, 1 about, 2 experience, 3 projects, 4 skills, 5 contact */
  scene: 0 as SceneId,
  /** copy of the hero name around the slab, which the glass shows through */
  glass: null as HTMLCanvasElement | null,
  glassVersion: 0,
  /** where that copy sits on screen, in CSS px */
  glassRect: { x: 0, y: 0, w: 0, h: 0 },
  /** redraws the glass copy if it is stale; the render loop calls it */
  repaint: null as (() => void) | null,
  /** prefers-reduced-motion: no pointer sway */
  still: false,
};

/** Value of stage.hero at which the slab's turn is complete. */
export const TURN_END = 0.3;

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** The turn, 0..1 over the hero pin; 0 when the pin does not turn the slab. */
export function turnProgress() {
  return stage.dive ? clamp01(stage.hero / TURN_END) : 0;
}

/** The cold-open flight is under way (the slab stays hidden while it runs). */
export function flying() {
  return stage.flight > 0 && stage.flight < 1;
}

