"use client";

import { useRef } from "react";
import { identity } from "@/data/profile";
import { COORDS } from "@/data/monolith";
import { gsap, useGSAP, MQ } from "@/lib/gsap";
import { finishIntro } from "@/lib/intro";
import { heroBarPx } from "@/lib/frame";
import { stage, TURN_END } from "@/lib/stage";
import { webglAvailable } from "@/lib/webgl";
import { FLIGHT_DISSOLVE, FLIGHT_SECONDS } from "@/components/stage/flight";
import Roll from "@/components/ui/Roll";

const STRETCH: [number, CanvasFontStretch][] = [
  [50, "ultra-condensed"],
  [62.5, "extra-condensed"],
  [75, "condensed"],
  [87.5, "semi-condensed"],
  [100, "normal"],
  [112.5, "semi-expanded"],
  [125, "expanded"],
  [150, "extra-expanded"],
  [200, "ultra-expanded"],
];

/** CSS font-stretch % → the canvas keyword closest to it. */
function stretchKeyword(v: string): CanvasFontStretch {
  const n = parseFloat(v);
  if (!Number.isFinite(n)) return "normal";
  return STRETCH.reduce((a, b) => (Math.abs(b[0] - n) < Math.abs(a[0] - n) ? b : a))[1];
}

/** Chrome stops of .hero-name, repeated per line (see globals.css). */
const CHROME: [number, string][] = [
  [0.06, "#f7f7f9"],
  [0.52, "#cfcfd4"],
  [1, "#75757c"],
];

export default function Hero() {
  const root = useRef<HTMLElement>(null);
  const midRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLHeadingElement>(null);
  const words = identity.name.split(" ");

  useGSAP(
    () => {
      const mode = document.documentElement.dataset.intro;
      const name = nameRef.current!;
      const mid = midRef.current!;
      const anchor = root.current!.querySelector<HTMLElement>('[data-anchor="hero"]')!;
      const spans = Array.from(name.querySelectorAll<HTMLElement>(".w"));
      const copy = gsap.utils.toArray<HTMLElement>("[data-copy]", root.current);
      const out = gsap.utils.toArray<HTMLElement>("[data-out]", root.current);
      stage.still = mode === "still" || window.matchMedia(MQ.reduce).matches;
      const cleanups: (() => void)[] = [];

      // ---- the red light follows the pointer across the name (and its copy)
      const ptr = { x: 0, y: 0, tx: 0, ty: 0, on: false };

      // ---- glass copy: the name as it looks on the page, redrawn for the slab.
      // Only the area around the slab is drawn: the glass shows nothing else.
      const glass = document.createElement("canvas");
      stage.glass = glass;
      let dirty = true;
      let empty = false;
      const markDirty = () => {
        dirty = true;
      };

      const paint = () => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const ar = anchor.getBoundingClientRect();
        // a fixed-size crop around the slab (wide enough for its turn and
        // push-in), so the texture keeps its size while the page scrolls
        const padX = Math.ceil(ar.width * 0.6);
        const padY = Math.ceil(ar.height * 0.3);
        const x0 = Math.floor(ar.left) - padX;
        const y0 = Math.floor(ar.top) - padY;
        const cw = Math.max(2, Math.ceil(ar.width) + padX * 2);
        const ch = Math.max(2, Math.ceil(ar.height) + padY * 2);
        if (glass.width !== cw || glass.height !== ch) {
          glass.width = cw;
          glass.height = ch;
        }
        const ctx = glass.getContext("2d");
        if (!ctx) return;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;

        const nr = name.getBoundingClientRect();
        const alpha = Number(gsap.getProperty(name, "opacity"));
        const visible =
          alpha > 0.01 && nr.bottom > y0 && nr.top < y0 + ch && nr.right > x0 && nr.left < x0 + cw;
        // nothing to show twice in a row: skip the clear and the upload
        if (!visible && empty) return;
        empty = !visible;
        ctx.clearRect(0, 0, cw, ch);
        stage.glassRect.x = x0;
        stage.glassRect.y = y0;
        stage.glassRect.w = cw;
        stage.glassRect.h = ch;

        if (visible) {
          const cs = getComputedStyle(name);
          const sc = Number(gsap.getProperty(name, "scale")) || 1;
          const ky = (parseFloat(cs.fontSize) * sc) / 100;
          // draw in page coordinates; the crop is just an offset
          ctx.setTransform(1, 0, 0, 1, -x0, -y0);
          ctx.font = `${cs.fontWeight} 100px ${cs.fontFamily}`;
          if ("fontStretch" in ctx) ctx.fontStretch = stretchKeyword(cs.fontStretch);
          ctx.textBaseline = "alphabetic";
          ctx.fillStyle = "#fff";
          ctx.globalAlpha = alpha;
          const m = ctx.measureText("HMA");
          const asc = m.fontBoundingBoxAscent || 90;
          const desc = m.fontBoundingBoxDescent || 22;
          const lines: DOMRect[] = [];
          for (const s of spans) {
            const r = s.getBoundingClientRect();
            const text = (s.textContent ?? "").toUpperCase();
            const tw = ctx.measureText(text).width;
            if (!tw || !r.width) continue;
            lines.push(r);
            // fit each word to its DOM box: absorbs tracking and stretch gaps
            const base = r.top + (r.height - (asc + desc) * ky) / 2 + asc * ky;
            ctx.save();
            ctx.translate(r.left, base);
            ctx.scale(r.width / tw, ky);
            ctx.fillText(text, 0, 0);
            ctx.restore();
          }

          // the same paint as the page: chrome per line, then the red light,
          // then (during the cold open) the band of light
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = "source-atop";
          for (const r of lines) {
            const g = ctx.createLinearGradient(0, r.top, 0, r.bottom);
            for (const [at, c] of CHROME) g.addColorStop(at, c);
            ctx.fillStyle = g;
            ctx.fillRect(nr.left - 8, r.top, nr.width + 16, r.height);
          }
          if (ptr.on) {
            const rad = Math.min(vw * 0.26, 380) * sc;
            const g = ctx.createRadialGradient(ptr.x, ptr.y, 0, ptr.x, ptr.y, rad);
            g.addColorStop(0, "rgba(255,59,48,0.95)");
            g.addColorStop(0.38, "rgba(255,59,48,0.32)");
            g.addColorStop(0.7, "rgba(255,59,48,0)");
            ctx.fillStyle = g;
            ctx.fillRect(ptr.x - rad, ptr.y - rad, rad * 2, rad * 2);
          }
          const sweep = Number(gsap.getProperty(name, "--sweep"));
          if (Number.isFinite(sweep) && sweep < 0.999) {
            const band = sweep * 1.35 - 0.22;
            const g = ctx.createLinearGradient(nr.left, 0, nr.right, 0);
            const stop = (t: number, c: string) => {
              if (t > 0 && t < 1) g.addColorStop(t, c);
            };
            g.addColorStop(0, "rgba(255,255,255,0)");
            stop(band - 0.09, "rgba(255,255,255,0)");
            stop(band, "rgba(255,255,255,0.95)");
            stop(band + 0.09, "rgba(255,255,255,0)");
            g.addColorStop(1, "rgba(255,255,255,0)");
            ctx.fillStyle = g;
            ctx.fillRect(nr.left, nr.top, nr.width, nr.height);

            // and the soft-edged reveal of the CSS mask
            const a = Math.min(1, Math.max(0, sweep * 1.35 - 0.35));
            const b = Math.min(1, Math.max(0, sweep * 1.35 - 0.1));
            const mask = ctx.createLinearGradient(nr.left, 0, nr.right, 0);
            mask.addColorStop(a, "rgba(0,0,0,1)");
            mask.addColorStop(b, "rgba(0,0,0,0)");
            ctx.globalCompositeOperation = "destination-in";
            ctx.fillStyle = mask;
            ctx.fillRect(x0, y0, cw, ch);
          }
        }
        stage.glassVersion += 1;
      };
      // the render loop calls this right before it draws, after Lenis has
      // moved the page, so the copy and the page never disagree by a frame
      const repaint = () => {
        if (!dirty) return;
        dirty = false;
        paint();
      };
      stage.repaint = repaint;

      const onMove = (e: PointerEvent) => {
        ptr.tx = e.clientX;
        ptr.ty = e.clientY;
        if (!ptr.on) {
          ptr.on = true;
          ptr.x = e.clientX;
          ptr.y = e.clientY;
        }
      };
      window.addEventListener("pointermove", onMove, { passive: true });

      const tick = () => {
        if (!ptr.on) return;
        const px = ptr.x;
        const py = ptr.y;
        ptr.x += (ptr.tx - ptr.x) * 0.12;
        ptr.y += (ptr.ty - ptr.y) * 0.12;
        const r = name.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) return;
        // the copy in the glass carries the light too
        if (Math.abs(ptr.x - px) + Math.abs(ptr.y - py) > 0.3) markDirty();
        const sc = Number(gsap.getProperty(name, "scale")) || 1;
        name.style.setProperty("--mx", `${((ptr.x - r.left) / sc).toFixed(1)}px`);
        name.style.setProperty("--my", `${((ptr.y - r.top) / sc).toFixed(1)}px`);
      };
      gsap.ticker.add(tick);

      // ---- fit the stacked name: widest word to the frame, block to its row
      const fit = () => {
        const desktop = window.innerWidth >= 1024;
        name.style.fontSize = "100px";
        const w = Math.max(...spans.map((s) => s.offsetWidth));
        const h = name.offsetHeight;
        if (!w || !h) return;
        let k = (mid.clientWidth * (desktop ? 0.86 : 0.92)) / w;
        if (desktop) k = Math.min(k, (mid.clientHeight * 0.96) / h);
        name.style.fontSize = `${(100 * k).toFixed(2)}px`;
        markDirty();
      };
      fit();
      document.fonts?.ready.then(fit);
      const ro = new ResizeObserver(fit);
      ro.observe(mid);
      window.addEventListener("resize", markDirty);
      // the copy must follow the name as it scrolls away unpinned, too
      window.addEventListener("scroll", markDirty, { passive: true });

      // ---- cold open
      const skipOn = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
      let skip = () => {};
      const onSkip = () => skip();

      if (mode === "run") {
        // outside this section: useGSAP's scope would hide them from selector text
        const bars = Array.from(document.querySelectorAll<HTMLElement>(".bar"));
        const seam = document.querySelector<HTMLElement>(".seam");
        const chrome = Array.from(document.querySelectorAll<HTMLElement>(".nav, .hud"));
        const ld = document.querySelector<HTMLElement>(".ld");
        const ldCore = ld?.querySelector<HTMLElement>(".ld-core") ?? null;
        const ldCount = ld?.querySelector<HTMLElement>("[data-count]") ?? null;
        const ldMeta = ld ? Array.from(ld.querySelectorAll<HTMLElement>(".ld-meta")) : [];

        // the red line stands exactly where the slab's core will light up
        if (ld) {
          const r = anchor.getBoundingClientRect();
          ld.style.setProperty("--cx", `${(r.left + r.width / 2).toFixed(1)}px`);
          ld.style.setProperty("--cy", `${(r.top + r.height / 2).toFixed(1)}px`);
          ld.style.setProperty("--ch", `${(r.height * 0.8).toFixed(1)}px`);
        }

        stage.open = 0;
        stage.outline = 0;
        // tall desktops with WebGL open by flying through the slab; the
        // words for the run inside are built while the counter runs
        const canFly = window.matchMedia(MQ.desktopTall).matches && webglAvailable();
        stage.flightIntro = canFly;
        stage.flight = 0;
        gsap.set(name, { "--sweep": 0 });
        gsap.set(copy, { opacity: 0, y: 16 });
        gsap.set(chrome, { opacity: 0 });

        const count = { v: 0 };
        const writeCount = () => {
          if (ldCount) ldCount.textContent = String(Math.round(count.v)).padStart(3, "0");
        };
        let finished = false;
        const finish = () => {
          if (finished) return;
          finished = true;
          skipOn.forEach((e) => window.removeEventListener(e, onSkip));
          finishIntro();
        };
        // the slab shows again once the flight has landed (or was skipped)
        const landed = () => {
          stage.flight = 1;
          stage.flightIntro = false;
        };

        // 1 — loading: a counter, and the core drawn as a single red line
        const load = gsap
          .timeline({ delay: 0.15 })
          .fromTo(ldMeta, { opacity: 0 }, { opacity: 1, duration: 0.5, stagger: 0.08 }, 0)
          .to(count, { v: 88, duration: 1.05, ease: "power2.out", onUpdate: writeCount }, 0)
          .fromTo(ldCore, { scaleY: 0 }, { scaleY: 1, duration: 1, ease: "expo.inOut" }, 0.05);

        // 2 — the frame opens on the glass: a seam of light, the bars part,
        // a pen line traces the slab, the core moves inside it, the name lights
        const classic = () =>
          gsap
          .timeline({ paused: true })
          .to(count, { v: 100, duration: 0.3, ease: "power1.out", onUpdate: writeCount }, 0)
          .fromTo(seam, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.75, ease: "expo.inOut" }, 0.05)
          .to(ldMeta, { opacity: 0, duration: 0.35, ease: "power1.out" }, 0.3)
          .to(bars, { height: () => heroBarPx(), duration: 1.25, ease: "expo.inOut" }, 0.45)
          .to(seam, { opacity: 0, duration: 0.45, ease: "power1.out" }, 0.7)
          .to(stage, { open: 1, duration: 2.2, ease: "power2.out" }, 0.55)
          .to(stage, { outline: 1, duration: 0.85, ease: "power2.inOut" }, 0.6)
          .to(stage, { outline: 2, duration: 0.7, ease: "power1.in" }, 1.55)
          .to(ldCore, { opacity: 0, duration: 0.5, ease: "power1.out" }, 0.75)
          .to(name, { "--sweep": 1, duration: 1.45, ease: "power2.inOut", onUpdate: markDirty }, 0.8)
          .to(copy, { opacity: 1, y: 0, duration: 1, stagger: 0.07, ease: "expo.out" }, 1.35)
          .to(chrome, { opacity: 1, duration: 0.8, ease: "power1.out" }, 1.4)
          // scroll comes back while the last of the light settles
          .call(finish, [], 1.5);

        // 2 (flight) — the frame opens already inside the slab: light streaks
        // past, slowing so the project titles can be read, then rushing on;
        // the tunnel dissolves over the slab as it turns in where the title
        // will stand. No flash: the tunnel and the slab overlap
        const FLY_AT = 0.35;
        const LAND = FLY_AT + FLIGHT_SECONDS;
        const SHOW = LAND - FLIGHT_DISSOLVE;
        const flight = () =>
          gsap
            .timeline({ paused: true })
            .to(count, { v: 100, duration: 0.3, ease: "power1.out", onUpdate: writeCount }, 0)
            .fromTo(seam, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.75, ease: "expo.inOut" }, 0.05)
            .to(ldMeta, { opacity: 0, duration: 0.35, ease: "power1.out" }, 0.3)
            // the speed profile lives in the flight itself: here it runs on a clock
            .to(stage, { flight: 1, duration: FLIGHT_SECONDS, ease: "none" }, FLY_AT)
            .to(bars, { height: () => heroBarPx(), duration: 1.25, ease: "expo.inOut" }, 0.45)
            .to(seam, { opacity: 0, duration: 0.45, ease: "power1.out" }, 0.7)
            .to(ldCore, { opacity: 0, scaleY: 0.2, duration: 0.6, ease: "power2.in" }, 0.6)
            .to(stage, { open: 1, duration: 1.9, ease: "power2.out" }, SHOW)
            .call(landed, [], LAND)
            .to(stage, { outline: 1, duration: 0.8, ease: "power2.inOut" }, SHOW + 0.15)
            .to(stage, { outline: 2, duration: 0.7, ease: "power1.in" }, SHOW + 1)
            .to(name, { "--sweep": 1, duration: 1.4, ease: "power2.inOut", onUpdate: markDirty }, LAND + 0.1)
            .to(copy, { opacity: 1, y: 0, duration: 1, stagger: 0.07, ease: "expo.out" }, LAND + 0.45)
            .to(chrome, { opacity: 1, duration: 0.8, ease: "power1.out" }, LAND + 0.55)
            .call(finish, [], LAND + 0.3);
        let reveal: gsap.core.Timeline | null = null;

        // hold on the red line until the glass has drawn once (a cold load
        // can bring the 3D after the type), but never for long
        const t0 = performance.now();
        const needGlass = webglAvailable();
        let started = false;
        const go = () => {
          if (started) return;
          started = true;
          gsap.ticker.remove(wait);
          // fly only if the glass and the words are really there; a slow load
          // falls back to the plain reveal, and the slab is shown again
          const fly = canFly && stage.ready && stage.insideReady;
          if (!fly) landed();
          reveal = (fly ? flight : classic)().play(0);
        };
        const wait = () => {
          if (load.progress() < 1) return;
          const waited = performance.now() - t0;
          if (canFly && !(stage.ready && stage.insideReady) && waited < 2600) return;
          if (!needGlass || stage.ready || waited > 2600) go();
        };
        gsap.ticker.add(wait);

        skip = () => {
          load.progress(1);
          go();
          reveal?.progress(1);
          landed();
          finish();
        };
        skipOn.forEach((e) => window.addEventListener(e, onSkip, { passive: true }));
        cleanups.push(() => {
          gsap.ticker.remove(wait);
          load.kill();
          reveal?.kill();
          stage.flightIntro = false;
          stage.flight = 0;
        });
      } else if (mode === "skip") {
        stage.open = 0;
        gsap.set(name, { "--sweep": 0 });
        gsap.set(copy, { opacity: 0, y: 12 });
        gsap
          .timeline({ delay: 0.1 })
          .to(stage, { open: 1, duration: 1.8, ease: "power2.out" }, 0)
          .to(name, { "--sweep": 1, duration: 1.2, ease: "power2.inOut", onUpdate: markDirty }, 0.1)
          .to(copy, { opacity: 1, y: 0, duration: 0.9, stagger: 0.06, ease: "expo.out" }, 0.45);
      } else {
        stage.open = 1;
      }

      // ---- scroll. Tall desktops with WebGL hold the title while the slab
      // makes one turn, then let it go into the cut to About (the flight
      // through the slab is the cold open now, not a scroll). Everywhere else
      // the slab simply turns away as the page scrolls.
      const mm = gsap.matchMedia();
      mm.add({ tall: MQ.desktopTall, motion: MQ.motion }, (ctx) => {
        const { tall, motion } = ctx.conditions as { tall: boolean; motion: boolean };
        if (!motion) return;
        const dive = tall && webglAvailable();
        stage.dive = dive;
        if (dive) {
          gsap
            .timeline({
              defaults: { ease: "none" },
              onUpdate: markDirty,
              scrollTrigger: {
                trigger: root.current,
                start: "top top",
                end: "+=150%",
                pin: true,
                scrub: 0.8,
                refreshPriority: 1,
              },
            })
            // the turn takes most of the pin; the rest holds the slab square
            // to the camera before the page moves on
            .to(stage, { hero: TURN_END, duration: 0.8 }, 0)
            // the rest of the title card clears first; the name stays, bending
            // through the glass as the slab goes round
            .to(out, { opacity: 0, y: -20, duration: 0.22, stagger: 0.025, ease: "power2.in" }, 0)
            .to(name, { scale: 1.04, duration: 0.2, ease: "power1.inOut" }, 0.8);
        } else {
          gsap
            .timeline({
              defaults: { ease: "none" },
              onUpdate: markDirty,
              scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: 0.5 },
            })
            .to(stage, { hero: 0.5, duration: 1 }, 0)
            .to(name, { opacity: 0.2, yPercent: -12, duration: 1 }, 0);
        }
        return () => {
          stage.hero = 0;
          stage.dive = false;
        };
      });

      return () => {
        cleanups.forEach((f) => f());
        skipOn.forEach((e) => window.removeEventListener(e, onSkip));
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("resize", markDirty);
        window.removeEventListener("scroll", markDirty);
        gsap.ticker.remove(tick);
        ro.disconnect();
        if (stage.glass === glass) stage.glass = null;
        if (stage.repaint === repaint) stage.repaint = null;
      };
    },
    { scope: root },
  );

  return (
    <section ref={root} className="hero">
      <div className="hero-frame">
        <div data-out className="hero-kicker">
          <p data-copy>
            <i className="hero-dot" aria-hidden="true" />
            {identity.location} — open to the hard problems
          </p>
          <p data-copy className="hero-coords">
            {COORDS}
          </p>
        </div>

        <div ref={midRef} className="hero-mid">
          <h1 ref={nameRef} className="hero-name" aria-label={identity.name}>
            {words.map((w) => (
              <span key={w} className="w" aria-hidden="true">
                {w}
              </span>
            ))}
          </h1>
        </div>

        <div data-anchor="hero" className="hero-anchor" data-focus="Monolith">
          <div className="slab-fallback" aria-hidden="true" />
        </div>

        <div className="hero-foot">
          <div data-out className="hero-foot-l">
            <p data-copy className="hero-headline">
              {identity.headline}
            </p>
          </div>
          <div data-out className="hero-foot-r">
            <div data-copy>
              <p className="hero-sub">{identity.subline}</p>
              <div className="hero-ctas">
                <a href="#work" className="btn btn-solid" data-focus="Projects">
                  <Roll>View my projects</Roll>{" "}
                  <span className="arw arw-s" aria-hidden="true">
                    ↓
                  </span>
                </a>
                <a
                  href={identity.resume}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn"
                  data-focus="Résumé"
                >
                  <Roll>Résumé</Roll>{" "}
                  <span className="arw arw-ne" aria-hidden="true">
                    ↗
                  </span>
                </a>
              </div>
            </div>
          </div>
        </div>

        <div data-out className="hero-roles">
          <div data-copy className="hero-roles-track">
            {[0, 1].map((copy) => (
              <ul key={copy} aria-hidden={copy === 1 ? "true" : undefined}>
                {identity.roles.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
