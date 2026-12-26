"use client";

import { useRef } from "react";
import { NAV, SCENES } from "@/data/monolith";
import { gsap, useGSAP, ScrollTrigger, MQ } from "@/lib/gsap";
import { registerCut, cut } from "@/lib/cut";
import { registerHud } from "@/lib/hud";
import { heroBarPx, thinBars } from "@/lib/frame";
import { stage, type SceneId } from "@/lib/stage";
import { emitScene, chromeTick } from "@/lib/nav";
import Nav from "@/components/chrome/Nav";

const pad = (n: number) => String(n).padStart(2, "0");

/** frames at 24 fps → HH:MM:SS:FF */
function timecode(f: number) {
  const ff = f % 24;
  const s = Math.floor(f / 24);
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(ff)}`;
}

/**
 * The film frame around everything: two black bars that hold the nav and a
 * HUD. They open to 2.39:1 for the title shot and ease to thin bars as the
 * page takes over; between sections the bars stay put and only the slate
 * changes.
 */
export default function Letterbox() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = root.current!;
      const top = el.querySelector<HTMLElement>(".bar-top")!;
      const bot = el.querySelector<HTMLElement>(".bar-bottom")!;
      const label = el.querySelector<HTMLElement>("[data-scene]")!;
      const tc = el.querySelector<HTMLElement>("[data-tc]")!;
      const prog = el.querySelector<HTMLElement>("[data-prog]")!;
      const html = document.documentElement;
      const reduce = window.matchMedia(MQ.reduce).matches;

      const heights = (s: SceneId): [number, number] => {
        if (s === 0) {
          const h = heroBarPx();
          return [h, h];
        }
        return thinBars();
      };

      const notes: Record<number, string> = {};
      const writeLabel = (s: SceneId) => {
        label.textContent = notes[s] ? `${SCENES[s]} · ${notes[s]}` : SCENES[s];
      };
      const show = (s: SceneId) => {
        stage.scene = s;
        writeLabel(s);
        emitScene(s);
      };
      registerHud((s, note) => {
        notes[s] = note;
        if (s === stage.scene) writeLabel(s);
      });

      let tl: gsap.core.Timeline | null = null;
      // where the frame is heading
      let dest: SceneId = stage.scene;

      const set = (s: SceneId) => {
        const [ht, hb] = heights(s);
        gsap.set(top, { height: ht });
        gsap.set(bot, { height: hb });
      };

      // the title's wide frame eases to the page's thin bars, and back: no
      // shutter, the page simply scrolls on under it
      const glide = () => {
        tl?.kill();
        tl = gsap
          .timeline({ onComplete: () => void (tl = null) })
          .to(top, { height: () => heights(dest)[0], duration: 0.9, ease: "power3.inOut" }, 0)
          .to(bot, { height: () => heights(dest)[1], duration: 0.9, ease: "power3.inOut" }, 0);
      };

      const apply = (s: SceneId, instant = false) => {
        const from = dest;
        dest = s;
        if (instant || reduce) {
          tl?.kill();
          tl = null;
          set(s);
          show(s);
          return;
        }
        // only the title shot has a different frame: crossing it eases the bars
        if ((from === 0) !== (s === 0)) glide();
        if (s === stage.scene) return;
        show(s);
        gsap.fromTo(
          label,
          { opacity: 0 },
          { opacity: 1, duration: 0.6, ease: "power1.out", overwrite: true },
        );
      };
      registerCut(apply);

      if (html.dataset.intro !== "run") apply(stage.scene, true);
      else show(stage.scene);

      // one trigger per section. `always` keeps this alive when no other
      // condition matches (matchMedia only runs while one does).
      const mm = gsap.matchMedia();
      mm.add({ pinned: MQ.desktopTall, always: "all" }, () => {
        NAV.forEach((n, k) => {
          const section = document.getElementById(n.id);
          if (!section) return;
          const s = k + 1;
          ScrollTrigger.create({
            trigger: section,
            start: s === 1 ? "top 40%" : "top 55%",
            onEnter: () => cut(s),
            onLeaveBack: () => cut(s - 1),
          });
        });
      });

      const onResize = () => {
        if (!tl && html.dataset.intro !== "run") set(dest);
      };
      window.addEventListener("resize", onResize);

      const t0 = performance.now();
      let last = -1;
      const tick = () => {
        const f = Math.floor(((performance.now() - t0) / 1000) * 24);
        // reduced motion: the clock holds still, the scroll gauge still reports
        if (!reduce && f !== last) {
          last = f;
          tc.textContent = timecode(f);
        }
        const max = document.documentElement.scrollHeight - window.innerHeight;
        prog.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
        chromeTick();
      };
      gsap.ticker.add(tick);

      return () => {
        registerCut(null);
        registerHud(null);
        window.removeEventListener("resize", onResize);
        gsap.ticker.remove(tick);
      };
    },
    { scope: root },
  );

  return (
    <div ref={root} className="chrome">
      <div className="bar bar-top">
        <Nav />
      </div>

      <div className="bar bar-bottom">
        <div className="hud" aria-hidden="true">
          <span className="hud-rec">
            <i />
            <span data-tc>00:00:00:00</span>
          </span>
          <span data-scene className="hud-scene">
            {SCENES[0]}
          </span>
          <span className="hud-prog">
            <i data-prog />
          </span>
        </div>
      </div>

      <div className="seam" aria-hidden="true" />
    </div>
  );
}
