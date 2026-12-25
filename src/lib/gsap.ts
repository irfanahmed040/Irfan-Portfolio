"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { MorphSVGPlugin } from "gsap/MorphSVGPlugin";
import { useGSAP } from "@gsap/react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, SplitText, MorphSVGPlugin, useGSAP);
}

/** Media queries for gsap.matchMedia(): full show, lighter mobile show, or none. */
export const MQ = {
  desktop: "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
  /** desktop AND tall enough for viewport-height pinned set pieces */
  desktopTall:
    "(min-width: 1024px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)",
  mobile: "(max-width: 1023.98px) and (prefers-reduced-motion: no-preference)",
  motion: "(prefers-reduced-motion: no-preference)",
  reduce: "(prefers-reduced-motion: reduce)",
} as const;

/** Round for SVG attrs so server and client agree on the last float bit. */
export const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * A fixed "random" number in [0, 1) for item i: scattered start positions
 * stay the same on every refresh and re-split, so a scrubbed scene never
 * jumps when the window is resized.
 */
export function rand(i: number, salt = 0) {
  let t = (Math.imul(i + 1, 0x6d2b79f5) + Math.imul(salt + 1, 0x9e3779b9)) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export { gsap, ScrollTrigger, SplitText, MorphSVGPlugin, useGSAP };
