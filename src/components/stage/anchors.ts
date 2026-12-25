import { stage, type SceneId } from "@/lib/stage";

/**
 * The title shot has a DOM "anchor" box ([data-anchor="hero"]) that says
 * where the monolith stands and how tall it is. The WebGL loop reads it every
 * frame, so the slab moves with the layout instead of with fixed numbers.
 * Every later shot is type only: no anchor, no slab.
 */
let heroEl: HTMLElement | null = null;

/** Call on resize, in case the anchor was re-rendered. */
export function clearAnchorCache() {
  heroEl = null;
}

export type AnchorBox = { cx: number; cy: number; w: number; h: number };

/** Screen box of the slab for the current shot, or null when it has none. */
export function anchorBox(i: SceneId = stage.scene): AnchorBox | null {
  if (i !== 0) return null;
  if (!heroEl || !heroEl.isConnected) {
    heroEl = document.querySelector<HTMLElement>('[data-anchor="hero"]');
  }
  if (!heroEl) return null;
  const r = heroEl.getBoundingClientRect();
  return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height };
}

/** True when the slab would be anywhere near the screen. */
export function anchorOnScreen(box: AnchorBox | null, vh: number) {
  return !!box && box.h > 2 && box.cy + box.h > -vh * 0.2 && box.cy - box.h < vh * 1.2;
}
