"use client";

import { useCallback, useRef, useState } from "react";
import { projects } from "@/data/profile";
import { gsap, useGSAP, ScrollTrigger, SplitText, MQ } from "@/lib/gsap";
import { hudNote } from "@/lib/hud";
import SectionHead from "@/components/ui/SectionHead";
import ProjectCard from "./ProjectCard";
import DemoModal, { type Demo } from "./DemoModal";

const pad = (n: number) => String(n).padStart(2, "0");
/** Rows in a reel: three runs of 0–9 (see ProjectCard). */
const ROWS = 30;
const reelAt = (digit: number, loop: number) => (-(digit + loop * 10) * 100) / ROWS;

export default function Work() {
  const root = useRef<HTMLElement>(null);
  const [demo, setDemo] = useState<Demo | null>(null);
  const close = useCallback(() => setDemo(null), []);

  useGSAP(
    () => {
      const cards = gsap.utils.toArray<HTMLElement>(".pj", root.current);
      const total = pad(cards.length);

      // the slate counts the projects as they pass: SC.04 — Projects · 03 / 07
      hudNote(3, `01 / ${total}`);
      cards.forEach((card, i) =>
        ScrollTrigger.create({
          trigger: card,
          start: "top 55%",
          end: "bottom 55%",
          onToggle: (self) => {
            if (self.isActive) hudNote(3, `${pad(i + 1)} / ${total}`);
          },
        }),
      );

      const mm = gsap.matchMedia();

      // ---- scroll: every project arrives like the monolith, turning to face you
      mm.add({ desktop: MQ.desktop, motion: MQ.motion }, (ctx) => {
        const { desktop, motion } = ctx.conditions as { desktop: boolean; motion: boolean };
        if (!motion) return;

        cards.forEach((card) => {
          const stageEl = card.querySelector<HTMLElement>(".pj-stage");
          const img = card.querySelector<HTMLElement>(".pj-img");
          const flash = card.querySelector<HTMLElement>(".pj-flash");
          const reels = Array.from(card.querySelectorAll<HTMLElement>(".pj-reel"));
          const title = card.querySelector<HTMLElement>(".pj-title");
          if (!stageEl || !img) return;

          gsap.set(stageEl, { transformPerspective: 1600, transformOrigin: "0% 50%" });
          gsap.fromTo(
            stageEl,
            { rotationY: -52, xPercent: -6, opacity: 0 },
            {
              rotationY: 0,
              xPercent: 0,
              opacity: 1,
              ease: "power2.out",
              scrollTrigger: {
                trigger: desktop ? card : stageEl,
                start: desktop ? "top 92%" : "top 96%",
                end: desktop ? "top 38%" : "top 52%",
                scrub: 0.7,
              },
            },
          );
          // inside the frame the picture settles from a closer crop
          gsap.fromTo(
            img,
            { scale: 1.2 },
            {
              scale: 1,
              ease: "none",
              scrollTrigger: { trigger: card, start: "top bottom", end: "center center", scrub: 0.8 },
            },
          );
          // and leaves leaning back, as the next one comes up (the media
          // column is sticky on desktop, so this plays while it holds)
          if (desktop) {
            gsap.fromTo(
              stageEl,
              { rotationX: 0, scale: 1 },
              {
                rotationX: 14,
                scale: 0.9,
                ease: "power1.in",
                immediateRender: false,
                scrollTrigger: { trigger: card, start: "bottom 78%", end: "bottom 18%", scrub: 0.7 },
              },
            );
          }
          // one pass of light across the glass when it lands
          if (flash) {
            gsap.fromTo(
              flash,
              { x: 0, xPercent: -120 },
              {
                xPercent: 120,
                duration: 1.3,
                ease: "power2.inOut",
                scrollTrigger: { trigger: stageEl, start: "top 62%", once: true },
              },
            );
          }

          // the number spins two full turns and lands
          reels.forEach((reel, k) => {
            const d = Number(reel.dataset.d) || 0;
            gsap.fromTo(
              reel,
              // y: 0 drops the CSS rest offset GSAP would otherwise read in as px
              { y: 0, yPercent: reelAt(d, 0) },
              {
                yPercent: reelAt(d, 2),
                duration: 1.6,
                delay: k * 0.14,
                ease: "expo.out",
                scrollTrigger: { trigger: card, start: "top 80%", once: true },
              },
            );
          });

          // the title comes up letter by letter (after fonts, and again on resize)
          if (title) {
            SplitText.create(title, {
              type: "words,chars",
              autoSplit: true,
              onSplit: (self) =>
                gsap.from(self.chars, {
                  yPercent: 80,
                  rotationX: -70,
                  opacity: 0,
                  transformPerspective: 500,
                  transformOrigin: "50% 100%",
                  duration: 0.9,
                  stagger: 0.016,
                  ease: "expo.out",
                  scrollTrigger: { trigger: title, start: "top 86%", once: true },
                }),
            });
          }
        });
      });

      // ---- hover (fine pointers): the frame tilts toward the pointer, a
      // glare follows it, the picture shifts the other way for depth, and
      // the number spins once more
      mm.add(
        "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
        () => {
          const offs: (() => void)[] = [];
          cards.forEach((card) => {
            const frame = card.querySelector<HTMLElement>(".pj-frame");
            const img = card.querySelector<HTMLElement>(".pj-img");
            const reels = Array.from(card.querySelectorAll<HTMLElement>(".pj-reel"));
            if (!frame || !img) return;
            gsap.set(frame, { transformPerspective: 900 });
            const rx = gsap.quickTo(frame, "rotationX", { duration: 0.6, ease: "power3.out" });
            const ry = gsap.quickTo(frame, "rotationY", { duration: 0.6, ease: "power3.out" });
            const ix = gsap.quickTo(img, "x", { duration: 0.8, ease: "power3.out" });
            const iy = gsap.quickTo(img, "y", { duration: 0.8, ease: "power3.out" });

            const move = (e: PointerEvent) => {
              const r = frame.getBoundingClientRect();
              const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
              const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
              rx(-ny * 7);
              ry(nx * 9);
              ix(-nx * 12);
              iy(-ny * 8);
              frame.style.setProperty("--gx", `${((nx + 1) * 50).toFixed(1)}%`);
              frame.style.setProperty("--gy", `${((ny + 1) * 50).toFixed(1)}%`);
            };
            const leave = () => {
              rx(0);
              ry(0);
              ix(0);
              iy(0);
            };
            const spin = () => {
              reels.forEach((reel, k) => {
                const d = Number(reel.dataset.d) || 0;
                gsap.fromTo(
                  reel,
                  { y: 0, yPercent: reelAt(d, 1) },
                  { yPercent: reelAt(d, 2), duration: 0.9, delay: k * 0.07, ease: "expo.out", overwrite: true },
                );
              });
            };
            frame.addEventListener("pointermove", move);
            frame.addEventListener("pointerleave", leave);
            card.addEventListener("pointerenter", spin);
            offs.push(() => {
              frame.removeEventListener("pointermove", move);
              frame.removeEventListener("pointerleave", leave);
              card.removeEventListener("pointerenter", spin);
            });
          });
          return () => offs.forEach((f) => f());
        },
      );
    },
    { scope: root },
  );

  return (
    <section id="work" ref={root} className="sec">
      <div className="sec-in">
        <SectionHead title="My Projects" />
        <div className="pj-list">
          {projects.map((p) => (
            <ProjectCard key={p.id} project={p} onDemo={setDemo} />
          ))}
        </div>
      </div>
      <DemoModal demo={demo} onClose={close} />
    </section>
  );
}
