"use client";

import { useRef } from "react";
import { gsap, useGSAP, MQ, rand } from "@/lib/gsap";
import { stage, diveProgress } from "@/lib/stage";

const FINE = "(hover: hover) and (pointer: fine)";

/*
 * The hall behind the page. Black glass slabs (the hero monolith's kin) stand
 * along both sides of a corridor that ends in a strip of red light, over a
 * floor that reflects them. Scrolling walks the camera down the corridor; the
 * pointer carries a soft red light that stands behind the slabs, so their
 * edges catch it and the slit in each one glows as it passes, and the slabs
 * turn a little toward it. Each section rearranges the lights.
 * Nothing moves on its own: with the pointer and the page still, it stops
 * drawing.
 */

/** world units between slabs along the corridor */
const SPACING = 1.15;
const NEAR = 0.55;
const FAR = 14;
/** eye height above the floor */
const EYE = 0.62;
/** world units walked per px scrolled: about one slab every 520px */
const DOLLY = 0.0022;

/** One arrangement per shot. k = the red key light, f = the cool fill
 * (positions as a share of the screen, a = strength), hz = horizon height,
 * glow = the strip at the end of the hall, field = how present the slabs are. */
type Look = {
  kx: number;
  ky: number;
  ka: number;
  fx: number;
  fy: number;
  fa: number;
  hz: number;
  glow: number;
  field: number;
};

const LOOKS: Look[] = [
  // title: the monolith is the subject, so the hall stays back
  { kx: 0.74, ky: 0.22, ka: 0.6, fx: 0.16, fy: 0.88, fa: 0.6, hz: 0.68, glow: 0.62, field: 0.5 },
  // about
  { kx: 0.22, ky: 0.3, ka: 1, fx: 0.86, fy: 0.78, fa: 0.85, hz: 0.6, glow: 0.34, field: 0.85 },
  // experience
  { kx: 0.8, ky: 0.26, ka: 0.9, fx: 0.12, fy: 0.72, fa: 0.7, hz: 0.56, glow: 0.7, field: 1 },
  // projects
  { kx: 0.5, ky: 0.14, ka: 0.8, fx: 0.9, fy: 0.9, fa: 0.6, hz: 0.64, glow: 0.5, field: 0.85 },
  // skills
  { kx: 0.3, ky: 0.7, ka: 0.9, fx: 0.8, fy: 0.2, fa: 0.8, hz: 0.5, glow: 0.42, field: 1 },
  // contact: its own glow follows the pointer, so this light steps back
  { kx: 0.68, ky: 0.42, ka: 0.55, fx: 0.2, fy: 0.24, fa: 0.7, hz: 0.72, glow: 0.58, field: 0.9 },
];

const clamp = (lo: number, hi: number, v: number) => Math.min(hi, Math.max(lo, v));
const rgba = (r: number, g: number, b: number, a: number) =>
  `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a)).toFixed(3)})`;

type Pt = { sx: number; top: number; bot: number; X: number; Z: number };

export default function Backdrop() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const el = root.current!;
    const canvas = el.querySelector<HTMLCanvasElement>(".bd-field")!;
    const keyEl = el.querySelector<HTMLElement>(".bd-key")!;
    const fillEl = el.querySelector<HTMLElement>(".bd-fill")!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia(MQ.reduce).matches;
    const fine = !reduce && window.matchMedia(FINE).matches;
    const look: Look = { ...LOOKS[reduce ? 1 : clamp(0, LOOKS.length - 1, stage.scene)] };
    let scene = reduce ? 1 : stage.scene;
    let sceneTween: gsap.core.Tween | null = null;

    const setKey = { x: gsap.quickSetter(keyEl, "x", "px"), y: gsap.quickSetter(keyEl, "y", "px") };
    const setFill = { x: gsap.quickSetter(fillEl, "x", "px"), y: gsap.quickSetter(fillEl, "y", "px") };

    let W = 0;
    let H = 0;
    let dpr = 1;
    let dirty = true;
    let lastScroll = -1;
    /** where the light is, eased (-1..1, +y up): it trails the pointer like a
     * heavy lamp, and stands at the shot's mark until the pointer first moves */
    const p = { x: look.kx * 2 - 1, y: 1 - look.ky * 2 };
    let live = false;

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1) * (W < 1024 ? 0.75 : 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      dirty = true;
    };
    resize();
    window.addEventListener("resize", resize);

    const draw = (lx: number, ly: number) => {
      const A = look.field;
      const HZ = H * look.hz;
      const f = H * 0.95;
      const camZ = reduce ? 0 : window.scrollY * DOLLY;
      const camX = reduce ? 0 : p.x * 0.16;
      const camY = reduce ? 0 : -p.y * 0.05;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // ---- the strip of light where the hall ends, and its sheen on the floor
      const gx = W * (0.5 - camX * 0.3);
      ctx.save();
      ctx.translate(gx, HZ);
      ctx.scale(1, 0.14);
      let g = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.62);
      g.addColorStop(0, rgba(255, 59, 48, 0.2 * look.glow));
      g.addColorStop(0.32, rgba(255, 59, 48, 0.07 * look.glow));
      g.addColorStop(1, rgba(255, 59, 48, 0));
      ctx.fillStyle = g;
      ctx.fillRect(-W * 0.7, -W * 0.7, W * 1.4, W * 1.4);
      ctx.restore();

      g = ctx.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, rgba(255, 235, 228, 0));
      g.addColorStop(clamp(0.05, 0.95, gx / W), rgba(255, 235, 228, 0.18 * look.glow));
      g.addColorStop(1, rgba(255, 235, 228, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, HZ - 0.5, W, 1);

      g = ctx.createLinearGradient(0, HZ, 0, H);
      g.addColorStop(0, rgba(255, 255, 255, 0.024 * look.glow));
      g.addColorStop(0.5, rgba(255, 255, 255, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, HZ, W, H - HZ);

      const project = (X: number, Z: number, h: number): Pt => {
        const k = f / Math.max(0.05, Z - camZ);
        return {
          sx: W / 2 + (X - camX) * k,
          bot: HZ + (EYE - camY) * k,
          top: HZ + (EYE - h - camY) * k,
          X,
          Z,
        };
      };

      // a vertical line whose glow peaks at the light's height, with its
      // reflection fading into the floor
      const line = (q: Pt, alpha: number, hot: number, width: number, r = 255, gg = 92, b = 80) => {
        const t = clamp(0.02, 0.98, (ly - q.top) / Math.max(1, q.bot - q.top));
        const lg = ctx.createLinearGradient(0, q.top, 0, q.bot);
        lg.addColorStop(0, rgba(255, 255, 255, alpha));
        lg.addColorStop(t, rgba(r, gg, b, hot));
        lg.addColorStop(1, rgba(255, 255, 255, alpha * 0.5));
        ctx.strokeStyle = lg;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(q.sx, q.top);
        ctx.lineTo(q.sx, q.bot);
        ctx.stroke();

        const len = (q.bot - q.top) * 0.3;
        const rg = ctx.createLinearGradient(0, q.bot, 0, q.bot + len);
        rg.addColorStop(0, rgba(r, gg, b, hot * 0.3));
        rg.addColorStop(1, rgba(r, gg, b, 0));
        ctx.strokeStyle = rg;
        ctx.beginPath();
        ctx.moveTo(q.sx, q.bot);
        ctx.lineTo(q.sx, q.bot + len);
        ctx.stroke();
      };

      // ---- the slabs, far to near
      const first = Math.max(0, Math.floor((camZ + NEAR) / SPACING) - 1);
      const last = Math.ceil((camZ + FAR) / SPACING);
      for (let i = last; i >= first; i--) {
        const z = (i + 1) * SPACING;
        const dz = z - camZ;
        if (dz < NEAR || dz > FAR) continue;
        // fade in out of the dark at the far end, out as one passes the camera
        const fa = A * clamp(0, 1, (FAR - dz) / (FAR * 0.32)) * clamp(0, 1, (dz - NEAR) / 1.5);
        if (fa < 0.01) continue;

        const side = i % 2 ? 1 : -1;
        // out to the sides, so the nearer ones frame the page instead of
        // standing behind its text
        const x = side * (0.8 + rand(i, 41) * 1.0);
        const a = 0.12 + rand(i, 42) * 0.08;
        const b = 0.022;
        const h = 1.6 + rand(i, 43) * 1.6;
        const cxs = W / 2 + (x - camX) * (f / dz);
        // each slab faces into the corridor, and turns a little toward the light
        const turn = clamp(-1, 1, (lx - cxs) / W) * 0.34;
        const th = -side * (0.26 + rand(i, 44) * 0.32) + turn;
        const cs = Math.cos(th);
        const sn = Math.sin(th);

        const P = [
          [-a, -b],
          [a, -b],
          [a, b],
          [-a, b],
        ].map(([u, v]) => project(x + u * cs - v * sn, z + u * sn + v * cs, h));
        const N = [
          [sn, -cs],
          [cs, sn],
          [-sn, cs],
          [-cs, -sn],
        ];

        let left = P[0];
        let right = P[0];
        let front = false;
        for (let k = 0; k < 4; k++) {
          const q1 = P[k];
          const q2 = P[(k + 1) % 4];
          const mx = (q1.X + q2.X) / 2;
          const mz = (q1.Z + q2.Z) / 2;
          if (N[k][0] * (camX - mx) + N[k][1] * (camZ - mz) <= 0) continue;
          if (k === 0) front = true;
          const top = Math.min(q1.top, q2.top);
          const bot = Math.max(q1.bot, q2.bot);
          const fg = ctx.createLinearGradient(0, top, 0, bot);
          // black glass: darker than the hall, a little sky caught at the top
          if (k % 2 === 0) {
            fg.addColorStop(0, rgba(19, 19, 24, 0.96 * fa));
            fg.addColorStop(0.35, rgba(8, 8, 10, 0.96 * fa));
            fg.addColorStop(1, rgba(2, 2, 3, 0.96 * fa));
          } else {
            fg.addColorStop(0, rgba(36, 36, 42, 0.94 * fa));
            fg.addColorStop(1, rgba(7, 7, 9, 0.94 * fa));
          }
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.moveTo(q1.sx, q1.top);
          ctx.lineTo(q2.sx, q2.top);
          ctx.lineTo(q2.sx, q2.bot);
          ctx.lineTo(q1.sx, q1.bot);
          ctx.closePath();
          ctx.fill();
          for (const q of [q1, q2]) {
            if (q.sx < left.sx) left = q;
            if (q.sx > right.sx) right = q;
          }
        }

        // rims: the outline catches the light behind, hottest on its side
        const width = Math.max(0.6, Math.min(1.6, (f / dz) * 0.004));
        for (const [q, dir] of [
          [left, -1],
          [right, 1],
        ] as const) {
          const dx = (lx - q.sx) / W;
          const near = Math.exp(-(dx * dx) / 0.03) * (dir * dx > 0 ? 1 : 0.35);
          line(q, 0.06 * fa, (0.08 + 0.62 * near) * fa, width);
        }

        // the slit down the face lets the light through as it passes
        if (front) {
          const m = project((P[0].X + P[1].X) / 2, (P[0].Z + P[1].Z) / 2, h);
          const span = m.bot - m.top;
          const s: Pt = { ...m, top: m.top + span * 0.16, bot: m.top + span * 0.84 };
          const dx = (lx - s.sx) / W;
          const near = Math.exp(-(dx * dx) / 0.018);
          const hot = (0.14 + 0.78 * near) * fa;
          const sw = Math.max(0.6, Math.min(2, (f / dz) * 0.006));
          ctx.globalAlpha = 0.3;
          line(s, 0, hot, sw * 3.5, 255, 59, 48);
          ctx.globalAlpha = 1;
          line(s, 0, hot, sw, 255, 96, 84);
        }
      }
    };

    // ---- the lights: painted once, moved by transform only
    const place = (lx: number, ly: number) => {
      setKey.x(lx);
      setKey.y(ly);
      keyEl.style.opacity = String(look.ka);
      setFill.x(look.fx * W - (live ? p.x * 60 : 0));
      setFill.y(look.fy * H + (live ? p.y * 40 : 0));
      fillEl.style.opacity = String(look.fa);
    };

    const tick = () => {
      // a new shot: the lights move to their next marks
      if (!reduce && stage.scene !== scene) {
        scene = stage.scene;
        sceneTween?.kill();
        sceneTween = gsap.to(look, {
          ...LOOKS[clamp(0, LOOKS.length - 1, scene)],
          duration: 1.8,
          ease: "power2.inOut",
          onUpdate: () => {
            dirty = true;
          },
        });
      }
      // the dive covers the screen: nothing to draw behind it
      if (stage.scene === 0 && stage.dive && diveProgress() > 0.32) return;

      let moving = false;
      if (!reduce) {
        if (fine && !live && (stage.pointer.x !== 0 || stage.pointer.y !== 0)) live = true;
        const tx = live ? stage.pointer.x : look.kx * 2 - 1;
        const ty = live ? stage.pointer.y : 1 - look.ky * 2;
        const nx = p.x + (tx - p.x) * 0.06;
        const ny = p.y + (ty - p.y) * 0.06;
        moving = Math.abs(nx - p.x) > 1e-4 || Math.abs(ny - p.y) > 1e-4;
        p.x = Math.abs(tx - nx) < 5e-4 ? tx : nx;
        p.y = Math.abs(ty - ny) < 5e-4 ? ty : ny;
        const sy = window.scrollY;
        if (sy !== lastScroll) {
          lastScroll = sy;
          dirty = true;
        }
      }
      if (!dirty && !moving) return;
      dirty = false;

      const lx = ((p.x + 1) / 2) * W;
      const ly = ((1 - p.y) / 2) * H;
      place(lx, ly);
      draw(lx, ly);
    };

    gsap.ticker.add(tick);
    tick();

    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener("resize", resize);
      sceneTween?.kill();
    };
  });

  return (
    <div ref={root} className="bd" aria-hidden="true">
      <div className="bd-base" />
      <div className="bd-fill" />
      <div className="bd-key" />
      <canvas className="bd-field" />
    </div>
  );
}
