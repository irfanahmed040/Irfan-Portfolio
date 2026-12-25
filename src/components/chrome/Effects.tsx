"use client";

import { gsap, useGSAP, ScrollTrigger, SplitText, MQ, rand } from "@/lib/gsap";

const FINE = "(hover: hover) and (pointer: fine)";
/** Kalnia's weight range used by the title hover. */
const W_REST = 400;
const W_PEAK = 540;

/**
 * How a title's letters arrive, scrubbed by the scroll. Each section picks
 * one, so no two titles enter the same way:
 * - flip: letters flip up off their baseline, left to right
 * - depth: letters fly out of the distance, each from its own depth
 * - scatter: letters gather from all around, spinning, like a graph forming
 */
function charsIn(el: HTMLElement, chars: HTMLElement[], move = "flip") {
  const st = { trigger: el, start: "top 96%", end: "top 54%", scrub: 0.7 };
  if (move === "depth") {
    return gsap.fromTo(
      chars,
      {
        z: (i: number) => -900 - rand(i, 1) * 1700,
        // offsets live at depth, so the perspective shrinks them: wide here
        // reads as letters converging from across the screen
        x: (i: number) => (rand(i, 2) - 0.5) * 1700,
        y: (i: number) => (rand(i, 3) - 0.5) * 560,
        rotationY: (i: number) => (rand(i, 4) - 0.5) * 150,
        opacity: 0,
        transformPerspective: 760,
        transformOrigin: "50% 50%",
      },
      {
        z: 0,
        x: 0,
        y: 0,
        rotationY: 0,
        opacity: 1,
        ease: "power2.out",
        stagger: (i: number) => rand(i, 5) * 0.45,
        scrollTrigger: st,
      },
    );
  }
  if (move === "scatter") {
    return gsap.fromTo(
      chars,
      {
        x: (i: number) => Math.cos(rand(i, 6) * Math.PI * 2) * (180 + rand(i, 7) * 460),
        y: (i: number) => Math.sin(rand(i, 6) * Math.PI * 2) * (120 + rand(i, 7) * 300),
        rotation: (i: number) => (rand(i, 8) - 0.5) * 300,
        scale: 0.25,
        opacity: 0,
        transformOrigin: "50% 50%",
      },
      {
        x: 0,
        y: 0,
        rotation: 0,
        scale: 1,
        opacity: 1,
        ease: "power3.out",
        stagger: (i: number) => rand(i, 9) * 0.4,
        scrollTrigger: st,
      },
    );
  }
  return gsap.fromTo(
    chars,
    { yPercent: 70, rotationX: -88, opacity: 0, transformPerspective: 640, transformOrigin: "50% 100%" },
    {
      yPercent: 0,
      rotationX: 0,
      opacity: 1,
      stagger: 0.045,
      ease: "power3.out",
      scrollTrigger: { ...st, start: "top 94%", end: "top 56%", scrub: 0.6 },
    },
  );
}

/**
 * Motion every section shares: light-sweep reveals ([data-sweep]), hairlines
 * that draw ([data-rule]), blocks that rise in ([data-fade]), titles whose
 * letters flip up with the scroll and thicken around the pointer
 * ([data-chars]), a lean that follows scroll speed ([data-skew]), and the
 * cursor spotlight ([data-spot], [data-glow]).
 * With reduced motion nothing is hidden, so everything simply shows.
 */
export default function Effects() {
  useGSAP(() => {
    const main = document.querySelector("main");
    if (!main) return;

    const mm = gsap.matchMedia();
    mm.add(MQ.motion, () => {
      main.dataset.armed = "";
      const sweeps = gsap.utils.toArray<HTMLElement>("[data-sweep]", main);
      ScrollTrigger.batch(sweeps, {
        start: "top 90%",
        once: true,
        onEnter: (els) =>
          els.forEach((n, i) => {
            const el = n as HTMLElement;
            const d = Math.min(i, 6) * 0.07;
            // mask, mask, then the light band a beat later on titles
            el.style.transitionDelay = `${d}s, ${d}s, ${d + 0.35}s`;
            el.classList.add("is-in");
          }),
      });

      gsap.utils.toArray<HTMLElement>("[data-rule]", main).forEach((r) =>
        gsap.fromTo(
          r,
          { scaleX: 0 },
          {
            scaleX: 1,
            duration: 1.6,
            ease: "expo.out",
            scrollTrigger: { trigger: r, start: "top 92%", once: true },
          },
        ),
      );

      // blocks with magnetic buttons rise in instead: a mask would clip them
      gsap.utils.toArray<HTMLElement>("[data-fade]", main).forEach((n) =>
        gsap.from(n, {
          opacity: 0,
          y: 18,
          duration: 1.1,
          ease: "expo.out",
          scrollTrigger: { trigger: n, start: "top 92%", once: true },
        }),
      );

      // ---- titles: each letter flips up off its baseline as the title scrolls in
      const titles = gsap.utils.toArray<HTMLElement>("[data-chars]", main);
      const charsOf = new WeakMap<HTMLElement, HTMLElement[]>();
      titles.forEach((el) => {
        // the chrome moves onto each letter: a parent's text clip cannot
        // follow letters that are transformed
        el.classList.add("is-split");
        SplitText.create(el, {
          type: "words,chars",
          wordsClass: "wd",
          charsClass: "ch",
          autoSplit: true,
          onSplit: (self) => {
            const chars = self.chars as HTMLElement[];
            charsOf.set(el, chars);
            return charsIn(el, chars, el.dataset.chars);
          },
        });
      });

      // ...and thicken in a wave around the pointer (Kalnia's weight axis)
      const offs: (() => void)[] = [];
      if (window.matchMedia(FINE).matches) {
        const to = new WeakMap<HTMLElement, (v: number) => void>();
        const weightTo = (c: HTMLElement) => {
          let f = to.get(c);
          if (!f) {
            f = gsap.quickTo(c, "fontWeight", { duration: 0.55, ease: "power3.out" });
            to.set(c, f);
          }
          return f;
        };
        titles.forEach((el) => {
          const move = (e: PointerEvent) => {
            const chars = charsOf.get(el);
            if (!chars) return;
            const reach = parseFloat(getComputedStyle(el).fontSize) * 1.05;
            for (const c of chars) {
              const r = c.getBoundingClientRect();
              const dx = e.clientX - (r.left + r.width / 2);
              const dy = e.clientY - (r.top + r.height / 2);
              const f = Math.exp(-(dx * dx + dy * dy) / (reach * reach));
              weightTo(c)(W_REST + (W_PEAK - W_REST) * f);
            }
          };
          const leave = () => charsOf.get(el)?.forEach((c) => weightTo(c)(W_REST));
          el.addEventListener("pointermove", move);
          el.addEventListener("pointerleave", leave);
          offs.push(() => {
            el.removeEventListener("pointermove", move);
            el.removeEventListener("pointerleave", leave);
          });
        });
      }

      // ---- a lean that follows scroll speed, then springs back upright
      const skews = gsap.utils.toArray<HTMLElement>("[data-skew]", main);
      if (skews.length) {
        const setters = skews.map((el) => gsap.quickSetter(el, "skewY", "deg"));
        const lean = { v: 0 };
        const clamp = gsap.utils.clamp(-3.5, 3.5);
        const apply = () => setters.forEach((set) => set(lean.v));
        ScrollTrigger.create({
          onUpdate: (self) => {
            const v = clamp(self.getVelocity() / -420);
            if (Math.abs(v) > Math.abs(lean.v)) {
              lean.v = v;
              gsap.to(lean, { v: 0, duration: 0.9, ease: "power3", overwrite: true, onUpdate: apply });
            }
          },
        });
      }

      return () => {
        offs.forEach((f) => f());
        titles.forEach((el) => el.classList.remove("is-split"));
        delete main.dataset.armed;
        sweeps.forEach((el) => {
          el.classList.remove("is-in");
          el.style.transitionDelay = "";
        });
      };
    });

    if (!window.matchMedia(FINE).matches) return;
    const onMove = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.("[data-spot], [data-glow]");
      if (!(el instanceof HTMLElement)) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--sx", `${Math.round(e.clientX - r.left)}px`);
      el.style.setProperty("--sy", `${Math.round(e.clientY - r.top)}px`);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  });

  return null;
}
