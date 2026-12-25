/**
 * Whether this browser can draw WebGL. Cached: the hero needs the answer
 * while it sets up its scroll (a layout effect, before the stage mounts),
 * and a throwaway context should only be made once.
 */
let cached: boolean | null = null;

export function webglAvailable() {
  if (cached !== null) return cached;
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") ?? c.getContext("webgl");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    cached = !!gl;
  } catch {
    cached = false;
  }
  return cached;
}
