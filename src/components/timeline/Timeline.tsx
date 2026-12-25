"use client";

import { useRef } from "react";
import { timeline } from "@/data/profile";
import { gsap, useGSAP, ScrollTrigger, MQ } from "@/lib/gsap";
import { hudNote } from "@/lib/hud";
import SectionHead from "@/components/ui/SectionHead";

const pad = (n: number) => String(n).padStart(2, "0");

/** The parts of a role card, in the order they arrive. */
function partsOf(item: HTMLElement) {
  return Array.from(
    item.querySelectorAll<HTMLElement>(
      ".xp-fr, .xp-period, .xp-title, .xp-org, .xp-points > li, .xp-tags",
    ),
  );
}

/**
 * Experience. On a desktop screen the section pins and runs sideways like a
 * strip of film: the title card falls behind, each role frame swings round
 * as it passes the centre (as if the strip were wound on a reel), and a
 * frame's lines slide in one after another as it arrives. Elsewhere it is a
 * vertical timeline whose red line draws down as you scroll.
 */
export default function Timeline() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = root.current!;
      const view = el.querySelector<HTMLElement>(".xp-view")!;
      const track = el.querySelector<HTMLElement>(".xp-track")!;
      const head = el.querySelector<HTMLElement>(".xp-head")!;
      const list = el.querySelector<HTMLElement>(".xp")!;
      const fill = list.querySelector<HTMLElement>(".xp-fill")!;
      const items = gsap.utils.toArray<HTMLElement>(".xp-item", list);
      const total = pad(items.length);
      hudNote(2, `01 / ${total}`);

      const mm = gsap.matchMedia();
      mm.add({ film: MQ.desktopTall, motion: MQ.motion }, (ctx) => {
        const { film, motion } = ctx.conditions as { film: boolean; motion: boolean };
        if (!motion) {
          items.forEach((item) => item.classList.add("is-on"));
          return;
        }

        if (film) {
          // ---- the strip: pinned under the nav, the track runs right to left
          const navH = () =>
            parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-h")) || 56;
          const travel = () => Math.max(0, track.scrollWidth - view.clientWidth);
          // the slate in the bottom bar names the frame nearest the centre
          let shown = -1;
          const slate = (p: number) => {
            const x = -p * travel();
            const mid = view.clientWidth / 2;
            let best = 0;
            items.forEach((it, i) => {
              const d = (n: HTMLElement) => Math.abs(n.offsetLeft + n.offsetWidth / 2 + x - mid);
              if (d(it) < d(items[best])) best = i;
            });
            if (best !== shown) {
              shown = best;
              hudNote(2, `${pad(best + 1)} / ${total}`);
            }
          };
          const strip = gsap.to(track, {
            x: () => -travel(),
            ease: "none",
            scrollTrigger: {
              trigger: view,
              start: () => `top ${navH()}px`,
              end: () => `+=${Math.round(travel() * 1.15)}`,
              pin: true,
              scrub: 0.8,
              invalidateOnRefresh: true,
              refreshPriority: 1,
              onUpdate: (self) => slate(self.progress),
              onRefresh: (self) => {
                shown = -1;
                slate(self.progress);
              },
            },
          });

          // the title card falls behind the strip, turning away as it fades
          gsap.to(head, {
            x: () => travel() * 0.3,
            rotationY: -26,
            scale: 0.9,
            opacity: 0,
            transformPerspective: 1200,
            transformOrigin: "0% 50%",
            ease: "none",
            scrollTrigger: {
              trigger: view,
              start: () => `top ${navH()}px`,
              end: () => `+=${Math.round(travel() * 1.15 * 0.55)}`,
              scrub: 0.8,
              invalidateOnRefresh: true,
            },
          });

          items.forEach((item, i) => {
            const card = item.querySelector<HTMLElement>(".xp-card")!;
            // each frame swings round as it passes the centre of the screen
            gsap
              .timeline({
                scrollTrigger: {
                  trigger: item,
                  containerAnimation: strip,
                  start: "left right",
                  end: "right left",
                  scrub: true,
                },
              })
              .fromTo(
                card,
                { rotationY: 34, z: -260, opacity: 0.2, transformPerspective: 1500, transformOrigin: "50% 50%" },
                { rotationY: 0, z: 0, opacity: 1, ease: "power2.out", duration: 1 },
              )
              .to(card, { rotationY: -34, z: -260, opacity: 0.2, ease: "power2.in", duration: 1 });

            // its lines slide in one after another: the first frame as the
            // section comes up, later frames as they come across
            const parts = partsOf(item);
            const st: ScrollTrigger.Vars =
              i === 0
                ? { trigger: view, start: "top 85%", end: () => `top ${navH() + 20}px`, scrub: 0.7 }
                : { trigger: item, containerAnimation: strip, start: "left 100%", end: "left 45%", scrub: true };
            gsap.fromTo(
              parts,
              { x: (k: number) => 140 + k * 55, opacity: 0 },
              { x: 0, opacity: 1, ease: "power3.out", stagger: 0.07, scrollTrigger: st },
            );

          });
          return;
        }

        // ---- vertical timeline: the red line draws down; each marker lights
        // when its card reaches it, and the card slides in toward the line
        gsap.fromTo(
          fill,
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: "none",
            scrollTrigger: { trigger: list, start: "top 72%", end: "bottom 72%", scrub: 0.6 },
          },
        );
        items.forEach((item, i) => {
          ScrollTrigger.create({
            trigger: item,
            start: "top 72%",
            onEnter: () => item.classList.add("is-on"),
            onLeaveBack: () => item.classList.remove("is-on"),
            onToggle: (self) => {
              if (self.isActive) hudNote(2, `${pad(i + 1)} / ${total}`);
            },
          });
          const card = item.querySelector<HTMLElement>(".xp-card")!;
          gsap.fromTo(
            card,
            { x: 70, rotationY: -10, opacity: 0.15, transformPerspective: 1200, transformOrigin: "0% 50%" },
            {
              x: 0,
              rotationY: 0,
              opacity: 1,
              ease: "power2.out",
              scrollTrigger: { trigger: item, start: "top 94%", end: "top 60%", scrub: 0.6 },
            },
          );
          gsap.fromTo(
            partsOf(item),
            { x: 40, opacity: 0 },
            {
              x: 0,
              opacity: 1,
              ease: "power2.out",
              stagger: 0.06,
              scrollTrigger: { trigger: item, start: "top 88%", end: "top 52%", scrub: 0.6 },
            },
          );
        });
      });
    },
    { scope: root },
  );

  return (
    <section id="log" ref={root} className="sec xp-sec">
      <div className="xp-view">
        <div className="xp-track sec-in">
          <div className="xp-head">
            <SectionHead index="02" label="where the work happens" title="Experience" />
          </div>

          <ol className="xp">
            <li className="xp-line" aria-hidden="true">
              <i className="xp-fill" />
            </li>
            {timeline.map((job, i) => (
              <li key={job.org + job.period} className="xp-item">
                <span className="xp-node" aria-hidden="true" />
                <span className="xp-fr" aria-hidden="true">
                  FR {pad(i + 1)} / {pad(timeline.length)}
                </span>
                <article className="xp-card" data-spot>
                  <p className="xp-period">{job.period}</p>
                  <h3 className="xp-title">{job.title}</h3>
                  <p className="xp-org">{job.org}</p>
                  <ul className="xp-points">
                    {job.points.map((pt) => (
                      <li key={pt}>
                        <span aria-hidden="true">—</span>
                        {pt}
                      </li>
                    ))}
                  </ul>
                  <ul className="xp-tags">
                    {job.tags.map((t) => (
                      <li key={t} className="chip">
                        {t}
                      </li>
                    ))}
                  </ul>
                </article>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
