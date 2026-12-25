"use client";

import { useEffect, useRef, useState } from "react";
import { identity } from "@/data/profile";
import Magnetic from "@/components/ui/Magnetic";
import Roll from "@/components/ui/Roll";
import { gsap, useGSAP, SplitText, MQ, rand } from "@/lib/gsap";

export default function Contact() {
  const root = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);
  // the page is built ahead of time: start from a fixed year, then take the
  // visitor's, so server and client render the same text
  const [year, setYear] = useState(2026);
  useEffect(() => setYear(new Date().getFullYear()), []);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(identity.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable: the mailto link still works
    }
  };

  // the finale pulls back: the last line starts as giant letters filling the
  // frame and shrinks into place, then the channel opens piece by piece
  // (email, buttons, footer), while the red light swells behind it
  useGSAP(
    () => {
      const el = root.current!;
      const title = el.querySelector<HTMLElement>(".ct-t")!;
      const mm = gsap.matchMedia();
      mm.add({ desktop: MQ.desktop, motion: MQ.motion }, (ctx) => {
        const { desktop, motion } = ctx.conditions as { desktop: boolean; motion: boolean };
        if (!motion) return;
        const k = desktop ? 1 : 0.45;

        const split = SplitText.create(title, {
          type: "words,chars",
          wordsClass: "ct-wd",
          charsClass: "ct-ch",
          autoSplit: true,
          onSplit: (self) =>
            gsap.fromTo(
              self.chars,
              {
                scale: (i: number) => 2.4 + rand(i, 31) * 3.6 * k,
                x: (i: number) => (rand(i, 32) - 0.5) * 1100 * k,
                y: (i: number) => (rand(i, 33) - 0.5) * 520 * k,
                rotation: (i: number) => (rand(i, 34) - 0.5) * 70,
                opacity: 0,
                transformOrigin: "50% 60%",
              },
              {
                scale: 1,
                x: 0,
                y: 0,
                rotation: 0,
                opacity: 1,
                ease: "power3.out",
                stagger: (i: number) => rand(i, 35) * 0.35,
                scrollTrigger: { trigger: title, start: "top 100%", end: "top 34%", scrub: 0.8 },
              },
            ),
        });

        const q = (s: string) => Array.from(el.querySelectorAll<HTMLElement>(s));
        gsap
          .timeline({
            scrollTrigger: { trigger: el, start: "top 72%", end: "top 10%", scrub: 0.7 },
          })
          .fromTo(q(".ct-k"), { x: -160 * k, opacity: 0 }, { x: 0, opacity: 1, ease: "power3.out", duration: 0.3 }, 0)
          .fromTo(
            q(".ct-email"),
            { yPercent: 120, rotationX: -75, opacity: 0, transformPerspective: 800, transformOrigin: "50% 100%" },
            { yPercent: 0, rotationX: 0, opacity: 1, ease: "power3.out", duration: 0.34 },
            0.26,
          )
          .fromTo(q(".ct-copy"), { x: 60 * k, opacity: 0 }, { x: 0, opacity: 1, ease: "power3.out", duration: 0.28 }, 0.38)
          .fromTo(
            q(".ct-links .btn"),
            { y: 80 * k, rotation: (i: number) => (i - 1) * 12, opacity: 0 },
            { y: 0, rotation: 0, opacity: 1, ease: "back.out(1.4)", duration: 0.3, stagger: 0.08 },
            0.5,
          )
          .fromTo(q(".ct-foot"), { y: 40, opacity: 0 }, { y: 0, opacity: 1, ease: "power2.out", duration: 0.25 }, 0.78);

        gsap.fromTo(
          q(".ct-glow"),
          { scale: 0.55, opacity: 0 },
          {
            scale: 1,
            opacity: 1,
            ease: "none",
            scrollTrigger: { trigger: el, start: "top bottom", end: "center center", scrub: true },
          },
        );
        return () => split.revert();
      });
    },
    { scope: root },
  );

  return (
    <section id="contact" ref={root} className="ct" data-glow>
      <div className="ct-glow" aria-hidden="true" />

      <div className="sec-in relative w-full">
        <p className="sh-k ct-k">
          <i aria-hidden="true" />
          <b>05</b> — open channel
        </p>

        <h2 className="ct-t" data-skew>
          <span>Looking for a</span>
          <span className="is-red">junior AI engineer?</span>
        </h2>

        <div className="ct-mail">
          <Magnetic strength={0.2}>
            <a href={`mailto:${identity.email}`} className="ct-email" data-focus="Email">
              {identity.email}
            </a>
          </Magnetic>
          <button type="button" onClick={copyEmail} className="btn ct-copy" aria-live="polite">
            <Roll>{copied ? "Copied ✓" : "Copy"}</Roll>
          </button>
        </div>

        <div className="ct-links">
          <Magnetic>
            <a
              href={identity.socials.github}
              target="_blank"
              rel="noopener noreferrer"
              className="btn"
            >
              <Roll>GitHub</Roll>{" "}
              <span className="arw arw-ne" aria-hidden="true">
                ↗
              </span>
            </a>
          </Magnetic>
          <Magnetic>
            <a
              href={identity.socials.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="btn"
            >
              <Roll>LinkedIn</Roll>{" "}
              <span className="arw arw-ne" aria-hidden="true">
                ↗
              </span>
            </a>
          </Magnetic>
          <Magnetic>
            <a
              href={identity.resume}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-solid"
            >
              <Roll>Resume.pdf</Roll>{" "}
              <span className="arw arw-s" aria-hidden="true">
                ↓
              </span>
            </a>
          </Magnetic>
        </div>

        <footer className="ct-foot">
          <p>
            Designed &amp; built by {identity.name} · © {year}
          </p>
          <p>{identity.location}</p>
        </footer>
      </div>
    </section>
  );
}
