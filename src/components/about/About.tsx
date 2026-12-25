"use client";

import { useRef } from "react";
import { about, identity } from "@/data/profile";
import { gsap, useGSAP, SplitText, MQ } from "@/lib/gsap";
import SectionHead from "@/components/ui/SectionHead";

/**
 * About arrives out of the depth: the title's letters fly in from far away,
 * the bio surfaces line by line and then reads itself word by word, the quote
 * swings in like a door, and each fact comes forward from its own distance.
 * On desktop the two columns then drift at different speeds as you pass.
 */
export default function About() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = root.current!;
      const stream = el.querySelector<HTMLElement>(".ab-stream")!;
      const quote = el.querySelector<HTMLElement>(".ab-quote")!;
      const grid = el.querySelector<HTMLElement>(".ab-grid")!;
      const column = el.querySelector<HTMLElement>(".ab-facts")!;
      const facts = gsap.utils.toArray<HTMLElement>(".ab-fact", el);
      const kicker = el.querySelector<HTMLElement>(".sh-k");
      const title = el.querySelector<HTMLElement>(".sh-t");

      const mm = gsap.matchMedia();
      mm.add({ desktop: MQ.desktop, motion: MQ.motion }, (ctx) => {
        const { desktop, motion } = ctx.conditions as { desktop: boolean; motion: boolean };
        if (!motion) return;
        // phones get the same moves from a shallower depth
        const k = desktop ? 1 : 0.45;

        // ---- bio: each line rises out of the dark, then its words light up
        const split = SplitText.create(stream, {
          type: "lines,words",
          linesClass: "ab-ln",
          autoSplit: true,
          onSplit: (self) =>
            gsap
              .timeline({
                scrollTrigger: { trigger: stream, start: "top 96%", end: "bottom 55%", scrub: 0.6 },
              })
              .fromTo(
                self.lines,
                {
                  z: -560 * k,
                  rotationX: 42,
                  yPercent: 70,
                  opacity: 0,
                  transformPerspective: 900,
                  transformOrigin: "50% 0%",
                },
                {
                  z: 0,
                  rotationX: 0,
                  yPercent: 0,
                  opacity: 1,
                  ease: "power3.out",
                  duration: 0.5,
                  stagger: 0.07,
                },
                0,
              )
              .fromTo(
                self.words,
                { opacity: 0.14 },
                { opacity: 1, ease: "none", duration: 0.7, stagger: 0.02 },
                0.15,
              ),
        });

        // ---- the quote swings in on its left edge, from deep in the frame
        gsap.fromTo(
          quote,
          {
            z: -900 * k,
            rotationY: -38,
            xPercent: -10,
            opacity: 0,
            transformPerspective: 1100,
            transformOrigin: "0% 50%",
          },
          {
            z: 0,
            rotationY: 0,
            xPercent: 0,
            opacity: 1,
            ease: "power2.out",
            scrollTrigger: { trigger: quote, start: "top 102%", end: "top 64%", scrub: 0.7 },
          },
        );

        // ---- facts: each comes forward from its own distance, from the right
        facts.forEach((f, i) =>
          gsap.fromTo(
            f,
            {
              z: -(520 + i * 340) * k,
              rotationY: 40,
              x: 160 * k,
              opacity: 0,
              transformPerspective: 1100,
              transformOrigin: "100% 50%",
            },
            {
              z: 0,
              rotationY: 0,
              x: 0,
              opacity: 1,
              ease: "power2.out",
              scrollTrigger: { trigger: f, start: "top 104%", end: "top 72%", scrub: 0.7 },
            },
          ),
        );

        if (!desktop) return () => split.revert();

        // ---- desktop: layers at different speeds. The facts column floats
        // against the bio, and the title card comes apart as it leaves
        gsap.fromTo(
          column,
          { y: 90 },
          {
            y: -90,
            ease: "none",
            scrollTrigger: { trigger: grid, start: "top bottom", end: "bottom top", scrub: true },
          },
        );
        const head = el.querySelector<HTMLElement>(".sh");
        if (head && kicker && title) {
          gsap
            .timeline({
              scrollTrigger: { trigger: head, start: "top top", end: "bottom top", scrub: true },
            })
            .to(kicker, { y: -110, opacity: 0, ease: "none" }, 0)
            .to(title, { y: -40, ease: "none" }, 0);
        }
        return () => split.revert();
      });
    },
    { scope: root },
  );

  return (
    <section id="about" ref={root} className="sec">
      <div className="sec-in">
        <SectionHead index="01" label="the human in the loop" title="About" chars="depth" />

        <div className="ab-grid">
          <div>
            <p className="ab-stream">{about.stream}</p>
            <blockquote className="ab-quote">“{identity.quote}”</blockquote>
          </div>

          <dl className="ab-facts">
            {about.facts.map((f) => (
              <div key={f.label} className="ab-fact">
                <dt>{f.label}</dt>
                <dd>{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
