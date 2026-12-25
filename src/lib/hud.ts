import type { SceneId } from "./stage";

type NoteFn = (scene: SceneId, note: string) => void;

let impl: NoteFn | null = null;

/** The letterbox registers how a scene's HUD note is shown. */
export function registerHud(fn: NoteFn | null) {
  impl = fn;
}

/** A short note after the scene label, e.g. "03 / 07" while projects scroll. */
export function hudNote(scene: SceneId, note: string) {
  impl?.(scene, note);
}
