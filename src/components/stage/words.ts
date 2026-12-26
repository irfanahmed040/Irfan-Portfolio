import * as THREE from "three";
import { projects, skills } from "@/data/profile";

/** A card of type that flies past inside the slab. Units are world units. */
export type DiveWord = {
  text: string;
  kind: "title" | "tech";
  /** project number, drawn small and red above a title */
  index?: string;
  x: number;
  y: number;
  /** depth at the start of the run; travel brings it to the camera */
  z: number;
  height: number;
  alpha: number;
};

/** Gap between project titles along the run. */
export const SPACING = 8;
/** How far ahead the first title is when the run starts at travel 0. */
export const FIRST_TITLE_AHEAD = 14;

/**
 * The work, in the order it flies past: every project title, and between
 * them the tools it was built with, out on the walls.
 */
export function diveWords(): DiveWord[] {
  const [llm, agentic, ...rest] = skills.clusters;
  const tech = [
    ...llm.items.slice(0, 3),
    ...agentic.items.slice(0, 3),
    ...rest.flatMap((c) => c.items.slice(0, 2)),
  ];
  const list: DiveWord[] = [];
  let side = 1;
  projects.forEach((p, i) => {
    const z = -FIRST_TITLE_AHEAD - i * SPACING;
    list.push({
      text: p.title,
      kind: "title",
      index: p.index,
      x: side * 0.5,
      y: ((i % 3) - 1) * 0.2,
      z,
      height: 0.34,
      alpha: 1,
    });
    for (let k = 0; k < 2; k++) {
      const t = tech[i * 2 + k];
      if (!t) continue;
      list.push({
        text: t,
        kind: "tech",
        x: -side * (1.5 + 0.4 * k),
        y: (k ? -1 : 1) * (0.62 + 0.12 * (i % 3)),
        z: z - SPACING * (0.35 + 0.3 * k),
        height: 0.11,
        alpha: 0.75,
      });
    }
    side = -side;
  });
  return list;
}

/** Set the canvas font (and the extras that setting width resets). */
function setFont(g: CanvasRenderingContext2D, font: string, stretch: CanvasFontStretch, spacing: string) {
  g.font = font;
  if ("fontStretch" in g) g.fontStretch = stretch;
  if ("letterSpacing" in g) g.letterSpacing = spacing;
}

/**
 * Draw one card into a canvas texture, in the page's own type: chrome Kalnia
 * for titles (as the hero name), Martian Mono for the stack.
 */
export function buildWord(w: DiveWord): { texture: THREE.CanvasTexture; aspect: number } | null {
  const root = getComputedStyle(document.documentElement);
  const display = root.getPropertyValue("--font-kalnia").trim() || "Georgia, serif";
  const mono = root.getPropertyValue("--font-martian").trim() || "ui-monospace, monospace";
  const title = w.kind === "title";
  const size = title ? 96 : 44;
  const font = title ? `560 ${size}px ${display}` : `400 ${size}px ${mono}`;
  const stretch: CanvasFontStretch = title ? "expanded" : "normal";
  const spacing = title ? "0px" : "0.18em";
  const text = w.text.toUpperCase();

  const c = document.createElement("canvas");
  const g = c.getContext("2d");
  if (!g) return null;
  setFont(g, font, stretch, spacing);
  const tw = g.measureText(text).width;
  if (!tw) return null;
  const padX = Math.ceil(size * 0.35);
  const top = title ? Math.ceil(size * 0.55) : Math.ceil(size * 0.2);
  c.width = Math.min(4096, Math.ceil(tw + padX * 2));
  c.height = Math.ceil(top + size * 1.2);

  setFont(g, font, stretch, spacing);
  g.textBaseline = "alphabetic";
  const base = top + size * 0.9;
  if (title) {
    const grad = g.createLinearGradient(0, base - size * 0.78, 0, base + size * 0.06);
    grad.addColorStop(0.06, "#f7f7f9");
    grad.addColorStop(0.52, "#cfcfd4");
    grad.addColorStop(1, "#75757c");
    g.fillStyle = grad;
    g.fillText(text, padX, base);
    if (w.index) {
      setFont(g, `400 ${Math.round(size * 0.24)}px ${mono}`, "normal", "0.24em");
      g.fillStyle = "#ff3b30";
      g.fillText(`${w.index} —`, padX + 3, Math.round(top * 0.62));
    }
  } else {
    g.fillStyle = "rgba(236, 236, 238, 0.92)";
    g.fillText(text, padX, base);
  }

  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, aspect: c.width / c.height };
}
