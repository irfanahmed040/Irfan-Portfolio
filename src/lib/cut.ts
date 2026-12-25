import { stage, type SceneId } from "./stage";

type CutFn = (scene: SceneId, instant?: boolean) => void;

let impl: CutFn | null = null;

/** The letterbox registers the real cut (bars shut, swap shot, bars open). */
export function registerCut(fn: CutFn | null) {
  impl = fn;
}

/** Cut to another shot. Before the letterbox mounts, just swap the shot. */
export function cut(scene: SceneId, instant = false) {
  if (impl) impl(scene, instant);
  else stage.scene = scene;
}
