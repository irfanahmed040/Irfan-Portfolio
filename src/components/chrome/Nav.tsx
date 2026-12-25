"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLenis } from "lenis/react";
import { identity } from "@/data/profile";
import { NAV } from "@/data/monolith";
import { gsap, useGSAP, ScrollTrigger, MQ } from "@/lib/gsap";
import { onScene, onChromeTick } from "@/lib/nav";
import { INTRO_DONE_EVENT } from "@/lib/intro";
import { useScrollLock } from "@/lib/useScrollLock";
import Roll from "@/components/ui/Roll";

const pad = (n: number) => String(n).padStart(2, "0");
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** A section counts as reached when its top crosses this share of the screen (the scene cuts use the same line). */
const LINE = 0.55;

/**
 * The top bar. The mark is the hero slab's red slit standing in for the "I"
 * of IMA, with the rest in the hero name's chrome; a band of light crosses it
 * on hover. The links sit on a rail split one segment per section that fills
 * as each is read, and a red light rests under the current one, sliding to
 * whichever link the pointer finds.
 */
export default function Nav() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    (_ctx, contextSafe) => {
      const nav = root.current!;
      const rail = nav.querySelector<HTMLElement>(".nl")!;
      const glow = nav.querySelector<HTMLElement>(".nl-glow")!;
      const beam = nav.querySelector<HTMLElement>(".nl-beam")!;
      const links = Array.from(nav.querySelectorAll<HTMLAnchorElement>(".nav-link"));
      const fills = links.map((a) => a.querySelector<HTMLElement>(".nl-fill")!);
      const segs = links.map((a) => a.querySelector<HTMLElement>(".nl-seg")!);
      const slit = nav.querySelector<HTMLElement>(".logo-slit")!;
      const word = nav.querySelector<HTMLElement>(".logo-t")!;
      const html = document.documentElement;
      const reduce = window.matchMedia(MQ.reduce).matches;
      let dead = false;

      // ---- the light
      let boxes: { c: number; w: number }[] = [];
      const measure = () => {
        boxes = links.map((a) => ({ c: a.offsetLeft + a.offsetWidth / 2, w: a.offsetWidth }));
      };
      const light = { x: 0, w: 0, o: 0 };
      const render = () => {
        const gw = light.w + 72;
        glow.style.width = `${gw.toFixed(1)}px`;
        glow.style.transform = `translate3d(${(light.x - gw / 2).toFixed(1)}px,0,0)`;
        glow.style.opacity = light.o.toFixed(3);
        const bw = light.w + 28;
        beam.style.width = `${bw.toFixed(1)}px`;
        beam.style.transform = `translate3d(${(light.x - bw / 2).toFixed(1)}px,0,0)`;
        beam.style.opacity = light.o.toFixed(3);
        // labels brighten as the light passes under them
        links.forEach((a, i) => {
          const b = boxes[i];
          if (!b) return;
          const t = clamp01(1 - Math.abs(b.c - light.x) / (b.w / 2 + 44));
          a.style.setProperty("--lit", (smooth(t) * light.o).toFixed(3));
        });
      };

      let active = -1;
      let pointed = -1;
      let focused = -1;
      let tween: gsap.core.Tween | null = null;
      const aim = (instant = false) => {
        const i = pointed >= 0 ? pointed : focused >= 0 ? focused : active;
        tween?.kill();
        tween = null;
        const now = instant || reduce;
        const b = i >= 0 ? boxes[i] : undefined;
        if (!b) {
          if (now) {
            light.o = 0;
            render();
          } else tween = gsap.to(light, { o: 0, duration: 0.6, ease: "power2.out", onUpdate: render });
          return;
        }
        // from dark it lights up where it is needed instead of sliding in
        if (now || light.o < 0.05) {
          light.x = b.c;
          light.w = b.w;
        }
        if (now) {
          light.o = 1;
          render();
          return;
        }
        tween = gsap.to(light, { x: b.c, w: b.w, o: 1, duration: 0.95, ease: "expo.out", onUpdate: render });
      };

      measure();
      const offScene = onScene((s) => {
        active = s >= 1 && s <= links.length ? s - 1 : -1;
        links.forEach((a, i) => {
          const on = i === active;
          a.classList.toggle("is-active", on);
          if (on) a.setAttribute("aria-current", "true");
          else a.removeAttribute("aria-current");
        });
        aim();
      });

      const offs: (() => void)[] = [];
      links.forEach((a, i) => {
        const enter = () => {
          pointed = i;
          aim();
        };
        // keyboard focus only: a clicked link keeps focus while the page moves on
        const focus = () => {
          if (!a.matches(":focus-visible")) return;
          focused = i;
          aim();
        };
        const blur = () => {
          if (focused !== i) return;
          focused = -1;
          aim();
        };
        a.addEventListener("pointerenter", enter);
        a.addEventListener("focus", focus);
        a.addEventListener("blur", blur);
        offs.push(() => {
          a.removeEventListener("pointerenter", enter);
          a.removeEventListener("focus", focus);
          a.removeEventListener("blur", blur);
        });
      });
      const leave = () => {
        if (pointed < 0) return;
        pointed = -1;
        aim();
      };
      rail.addEventListener("pointerleave", leave);

      // ---- the rail: one segment per section, filled as far as it is read
      const sections = NAV.map((n) => document.getElementById(n.id));
      let spans: [number, number][] = [];
      let lastY = NaN;
      const lastP = links.map(() => -1);
      const measureSpans = () => {
        const vh = window.innerHeight;
        const y = window.scrollY;
        const max = document.documentElement.scrollHeight - vh;
        const tops = sections.map((el) => (el ? el.getBoundingClientRect().top + y : Infinity));
        spans = tops.map((top, k) => {
          const start = top - vh * LINE;
          const end = k < tops.length - 1 ? tops[k + 1] - vh * LINE : max;
          return [start, Math.max(start + 1, end)];
        });
        lastY = NaN;
      };

      const tick = () => {
        const y = window.scrollY;
        if (y !== lastY) {
          lastY = y;
          spans.forEach(([a, b], k) => {
            const p = clamp01((y - a) / (b - a));
            if (p === lastP[k] || (Math.abs(p - lastP[k]) < 0.001 && p > 0 && p < 1)) return;
            lastP[k] = p;
            fills[k].style.transform = `scaleX(${p.toFixed(4)})`;
          });
        }
      };
      measureSpans();
      const offTick = onChromeTick(tick);

      // ---- entrance, once the cold open hands over: the slit draws, a band
      // of light crosses the letters, and the rail draws across
      let onOpen: (() => void) | null = null;
      if (html.dataset.intro === "run" && !reduce) {
        gsap.set(slit, { scaleY: 0 });
        gsap.set(segs, { scaleX: 0 });
        onOpen = contextSafe!(() => {
          // inline values would outrank the hover rules, so they are cleared after
          gsap.to(slit, { scaleY: 1, duration: 0.9, ease: "expo.out", clearProps: "transform" });
          gsap.fromTo(
            word,
            { "--logo-band": "-40%" },
            {
              "--logo-band": "140%",
              duration: 1.4,
              delay: 0.2,
              ease: "power2.inOut",
              onComplete: () => word.style.removeProperty("--logo-band"),
            },
          );
          gsap.to(segs, { scaleX: 1, duration: 1.2, ease: "expo.out", stagger: 0.07, delay: 0.1 });
        });
        window.addEventListener(INTRO_DONE_EVENT, onOpen, { once: true });
      }

      const onResize = () => {
        measure();
        aim(true);
      };
      window.addEventListener("resize", onResize);
      ScrollTrigger.addEventListener("refresh", measureSpans);
      document.fonts?.ready.then(() => {
        if (dead) return;
        measure();
        aim(true);
      });

      return () => {
        dead = true;
        offScene();
        offTick();
        offs.forEach((off) => off());
        rail.removeEventListener("pointerleave", leave);
        window.removeEventListener("resize", onResize);
        ScrollTrigger.removeEventListener("refresh", measureSpans);
        if (onOpen) window.removeEventListener(INTRO_DONE_EVENT, onOpen);
        tween?.kill();
      };
    },
    { scope: root },
  );

  return (
    <nav ref={root} className="nav" aria-label="Primary">
      <a
        href="#top"
        className="nav-brand"
        data-focus="Top"
        aria-label={`${identity.name}, back to top`}
      >
        <span className="logo" aria-hidden="true">
          <i className="logo-slit" />
          <span className="logo-t">{identity.initials.slice(1)}</span>
        </span>
        <span className="nav-word" aria-hidden="true">
          <span className="nav-name">{identity.shortName}</span>
          <span className="nav-role">
            <span className="roll">
              <span>{identity.roles[0]}</span>
              <span>Back to top</span>
            </span>
          </span>
        </span>
      </a>

      <div className="nl">
        <ul className="nl-list">
          {NAV.map((n, i) => (
            <li key={n.id}>
              <a href={`#${n.id}`} className="nav-link">
                <span className="nav-num">{pad(i + 1)}</span>
                <Roll>{n.label}</Roll>
                <i className="nl-seg" aria-hidden="true">
                  <i className="nl-fill" />
                </i>
              </a>
            </li>
          ))}
        </ul>
        <i className="nl-glow" aria-hidden="true" />
        <i className="nl-beam" aria-hidden="true" />
      </div>

      <div className="nav-end">
        <a
          href={identity.resume}
          target="_blank"
          rel="noopener noreferrer"
          className="nav-cta"
          data-focus="Résumé"
        >
          <i className="cta-slit" aria-hidden="true" />
          <Roll>Résumé</Roll>
          <span className="cta-arw" aria-hidden="true">
            <i>↗</i>
            <i>↗</i>
          </span>
        </a>
        <NavMenu />
      </div>
    </nav>
  );
}

/**
 * Phones and tablets: the links move into a full-screen menu that drops
 * from under the bar. It renders on <body>, outside the clipped bar.
 */
function NavMenu() {
  const [open, setOpen] = useState(false);
  const [scene, setScene] = useState(0);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const lenis = useLenis();
  useScrollLock(open);

  useEffect(() => setHost(document.body), []);
  useEffect(() => onScene(setScene), []);

  useGSAP(
    () => {
      const p = panel.current;
      if (!p) return;
      const reduce = window.matchMedia(MQ.reduce).matches;
      const d = (s: number) => (reduce ? 0 : s);
      tl.current = gsap
        .timeline({
          paused: true,
          defaults: { ease: "expo.out" },
          onReverseComplete: () => {
            gsap.set(p, { visibility: "hidden" });
          },
        })
        .fromTo(
          p,
          { clipPath: "inset(0% 0% 100% 0%)" },
          { clipPath: "inset(0% 0% 0% 0%)", duration: d(0.75) },
        )
        .fromTo(
          p.querySelectorAll(".mn-link"),
          { yPercent: 105 },
          { yPercent: 0, duration: d(0.9), stagger: d(0.05) },
          d(0.1),
        )
        .fromTo(
          p.querySelectorAll(".mn-foot > *"),
          { y: 16, opacity: 0 },
          { y: 0, opacity: 1, duration: d(0.7), stagger: d(0.05) },
          d(0.3),
        );
      return () => {
        tl.current = null;
      };
    },
    { dependencies: [host] },
  );

  // open and close: the effects run in order, so the panel is visible before
  // the focus below moves into it
  useEffect(() => {
    const p = panel.current;
    const t = tl.current;
    if (!p || !t) return;
    if (open) {
      gsap.set(p, { visibility: "visible" });
      t.timeScale(1).play();
    } else if (t.progress() > 0) {
      t.timeScale(1.7).reverse();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const p = panel.current;
    const opener = btn.current;
    const html = document.documentElement;
    html.classList.add("menu-open");
    p?.querySelector<HTMLElement>(".mn-link")?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        opener?.focus({ preventScroll: true });
        return;
      }
      if (e.key !== "Tab" || !p || !opener) return;
      // keep Tab inside: the menu's links, then back to the close button
      const items = [opener, ...Array.from(p.querySelectorAll<HTMLElement>("a[href]"))];
      const i = items.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey
        ? i <= 0
          ? items.length - 1
          : i - 1
        : i < 0 || i === items.length - 1
          ? 0
          : i + 1;
      e.preventDefault();
      items[next].focus({ preventScroll: true });
    };
    const onResize = () => {
      if (window.innerWidth >= 1024) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      html.classList.remove("menu-open");
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  // Lenis takes anchor clicks on window, after this handler: unlock first or
  // it drops the glide (the lock's own cleanup only runs after the re-render)
  const go = () => {
    document.documentElement.style.overflow = "";
    lenis?.start();
    setOpen(false);
  };

  return (
    <>
      <button
        ref={btn}
        type="button"
        className="nav-menu"
        aria-expanded={open}
        aria-controls="site-menu"
        aria-label={open ? "Close menu" : "Open menu"}
        data-focus={open ? "Close" : "Menu"}
        onClick={() => setOpen((o) => !o)}
      >
        <Roll>{open ? "Close" : "Menu"}</Roll>
        <span className="nav-menu-i" aria-hidden="true">
          <i />
          <i />
        </span>
      </button>
      {host &&
        createPortal(
          <div
            ref={panel}
            id="site-menu"
            className="mn"
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
            data-lenis-prevent
          >
            <div className="mn-in">
              <ol className="mn-list">
                {NAV.map((n, i) => {
                  const on = scene === i + 1;
                  return (
                    <li key={n.id}>
                      <a
                        href={`#${n.id}`}
                        className={on ? "mn-link is-active" : "mn-link"}
                        aria-current={on ? "true" : undefined}
                        onClick={go}
                      >
                        <span className="mn-num">{pad(i + 1)}</span>
                        <span className="mn-t">{n.label}</span>
                      </a>
                    </li>
                  );
                })}
              </ol>
              <div className="mn-foot">
                <a className="btn" href={identity.resume} target="_blank" rel="noopener noreferrer">
                  <Roll>Résumé</Roll> <span aria-hidden="true">↗</span>
                </a>
                <a className="mn-mail" href={`mailto:${identity.email}`}>
                  {identity.email}
                </a>
                <span className="mn-loc">{identity.location}</span>
              </div>
            </div>
          </div>,
          host,
        )}
    </>
  );
}
