/**
 * Letterbox geometry. Keep in step with --frame-h in globals.css:
 * desktop frames the hero at 2.39:1, everything else gets thin bars.
 */
export const RATIO = 2.39;
export const DESKTOP = 1024;

/** Height of each bar while the hero (title shot) is on screen. */
export function heroBarPx() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (vw < DESKTOP) return 56;
  const frame = Math.min(vh - 128, vw / RATIO);
  return Math.max(56, (vh - frame) / 2);
}

/** [top, bottom] bar heights for content shots: room for nav and HUD. */
export function thinBars(): [number, number] {
  return window.innerWidth >= DESKTOP ? [56, 40] : [52, 36];
}
