/**
 * Theme-only constants for the Monolith build. All facts come from
 * profile.ts; this file only frames them (labels, scene names, ordering).
 */

/** Hyderabad, for the title card. */
export const COORDS = "17.385° N · 78.487° E";

/** One shot per section, in page order. Index = scene id. */
export const SCENES = [
  "SC.01 — Title",
  "SC.02 — About",
  "SC.03 — Experience",
  "SC.04 — Projects",
  "SC.05 — Skills",
  "SC.06 — Contact",
] as const;

/** Section ids after the hero, in page order: scene id = index + 1. */
export const NAV = [
  { id: "about", label: "About" },
  { id: "log", label: "Experience" },
  { id: "work", label: "Projects" },
  { id: "skills", label: "Skills" },
  { id: "contact", label: "Contact" },
] as const;
