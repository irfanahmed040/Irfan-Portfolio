"use client";

import { useEffect, useRef } from "react";
import { ReactLenis, useLenis, type LenisRef } from "lenis/react";
import type { LenisOptions } from "lenis";
import "lenis/dist/lenis.css";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { INTRO_DONE_EVENT } from "@/lib/intro";

/** Fired when a nav glide arrives (see Sync). */
const ANCHOR_LAND = "anchor-land";

const OPTIONS: LenisOptions = {
  autoRaf: false,
  lerp: 0.1,
  anchors: { onComplete: () => window.dispatchEvent(new Event(ANCHOR_LAND)) },
};

/** Keeps ScrollTrigger in step with Lenis and holds scroll during the intro. */
function Sync() {
  const lenis = useLenis(ScrollTrigger.update);

  useEffect(() => {
    if (!lenis) return;
    if (document.documentElement.dataset.intro === "run") lenis.stop();
    const onDone = () => {
      lenis.start();
      ScrollTrigger.refresh();
    };

    // intro-boot set a deep link's hash aside so the browser would not jump
    // before the pinned hero adds its spacer; honour it now, then put it back
    const toHash = () => {
      const html = document.documentElement;
      const raw = html.dataset.hash;
      if (!raw) return;
      delete html.dataset.hash;
      let id = raw;
      try {
        id = decodeURIComponent(raw);
      } catch {
        // malformed escape: try the raw id
      }
      history.replaceState(history.state, "", `#${raw}`);
      const el = document.getElementById(id);
      if (!el) return;
      ScrollTrigger.refresh();
      // html's scroll-padding-top keeps the section below the nav
      lenis.scrollTo(el, { immediate: true, force: true });
    };
    if (document.readyState === "complete") toHash();
    else window.addEventListener("load", toHash, { once: true });

    window.addEventListener(INTRO_DONE_EVENT, onDone);
    return () => {
      window.removeEventListener(INTRO_DONE_EVENT, onDone);
      window.removeEventListener("load", toHash);
    };
  }, [lenis]);

  // A nav glide aims at a number worked out on click. If the page re-measures
  // on the way (a font or image landing late on a first visit, or a
  // ScrollTrigger refresh), that number goes stale: aim again at the section,
  // and once more on arrival if it still sits off the line under the nav.
  useEffect(() => {
    if (!lenis) return;
    let aim: HTMLElement | null = null;
    let tries = 0;
    const line = () =>
      parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;

    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
      let id = a?.getAttribute("href")?.slice(1) ?? "";
      try {
        id = decodeURIComponent(id);
      } catch {
        // malformed escape: try the raw id
      }
      aim = id ? document.getElementById(id) : null;
      tries = 0;
    };
    // the reader took the wheel: never pull them back to an old target
    const letGo = () => {
      aim = null;
    };
    const land = () => {
      const el = aim;
      if (!el) return;
      // where the section should sit, as far as the page can scroll
      const want = Math.min(
        lenis.limit,
        Math.max(0, lenis.scroll + el.getBoundingClientRect().top - line()),
      );
      if (Math.abs(want - lenis.scroll) > 2 && tries < 2) {
        tries += 1;
        lenis.scrollTo(el, { onComplete: land });
      } else {
        aim = null;
      }
    };
    const reaim = () => {
      if (aim && lenis.isScrolling === "smooth") lenis.scrollTo(aim, { onComplete: land });
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener(ANCHOR_LAND, land);
    window.addEventListener("wheel", letGo, { passive: true });
    window.addEventListener("touchstart", letGo, { passive: true });
    window.addEventListener("keydown", letGo);
    ScrollTrigger.addEventListener("refresh", reaim);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener(ANCHOR_LAND, land);
      window.removeEventListener("wheel", letGo);
      window.removeEventListener("touchstart", letGo);
      window.removeEventListener("keydown", letGo);
      ScrollTrigger.removeEventListener("refresh", reaim);
    };
  }, [lenis]);

  return null;
}

export default function SmoothScroll({ children }: { children: React.ReactNode }) {
  const ref = useRef<LenisRef>(null);

  useEffect(() => {
    const update = (time: number) => ref.current?.lenis?.raf(time * 1000);
    gsap.ticker.add(update);
    gsap.ticker.lagSmoothing(0);

    // pinned sections must measure with final fonts and images
    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh);
    window.addEventListener("load", refresh);
    return () => {
      gsap.ticker.remove(update);
      window.removeEventListener("load", refresh);
    };
  }, []);

  return (
    <ReactLenis
      root
      ref={ref}
      options={OPTIONS}
    >
      <Sync />
      {children}
    </ReactLenis>
  );
}
