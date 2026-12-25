"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { stage } from "@/lib/stage";

const IDLE = 26;
const PAD = 7;
const TARGETS = "a, button, [data-focus]";

/** The text a reader hears: skips aria-hidden copies (the rolling labels) and keeps a gap between parts. */
function spokenText(el: HTMLElement) {
  const parts: string[] = [];
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const hidden = n.parentElement?.closest<HTMLElement>('[aria-hidden="true"]');
    if (hidden && hidden !== el && el.contains(hidden)) continue;
    parts.push(n.textContent ?? "");
  }
  return parts.join(" ").replace(/\s+/g, " ");
}

function labelFor(el: HTMLElement) {
  const raw = el.dataset.focus ?? el.getAttribute("aria-label") ?? spokenText(el);
  return raw.replace(/[↗↓→]/g, "").trim().slice(0, 28);
}

/**
 * Autofocus brackets: four corners that trail the pointer and snap around
 * whatever is interactive, like a camera locking focus. Fine pointers only;
 * every device still feeds the pointer position to the WebGL light.
 */
export default function Cursor() {
  const box = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const tag = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const feed = (e: PointerEvent) => {
      stage.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      stage.pointer.y = 1 - (e.clientY / window.innerHeight) * 2;
    };
    window.addEventListener("pointermove", feed, { passive: true });

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const b = box.current;
    const d = dot.current;
    const t = tag.current;
    if (!fine || !b || !d || !t) return () => window.removeEventListener("pointermove", feed);

    const html = document.documentElement;
    html.classList.add("has-cursor");

    const xTo = gsap.quickTo(b, "x", { duration: 0.32, ease: "power3.out" });
    const yTo = gsap.quickTo(b, "y", { duration: 0.32, ease: "power3.out" });
    const wTo = gsap.quickTo(b, "width", { duration: 0.38, ease: "power3.out" });
    const hTo = gsap.quickTo(b, "height", { duration: 0.38, ease: "power3.out" });
    const dx = gsap.quickSetter(d, "x", "px");
    const dy = gsap.quickSetter(d, "y", "px");

    let mx = -100;
    let my = -100;
    let target: HTMLElement | null = null;

    const place = () => {
      if (target && target.isConnected) {
        const r = target.getBoundingClientRect();
        xTo(r.left - PAD);
        yTo(r.top - PAD);
        wTo(r.width + PAD * 2);
        hTo(r.height + PAD * 2);
      } else {
        xTo(mx - IDLE / 2);
        yTo(my - IDLE / 2);
        wTo(IDLE);
        hTo(IDLE);
      }
    };

    const lock = (el: HTMLElement | null) => {
      if (el === target) return;
      target = el;
      b.classList.toggle("is-locked", !!el);
      t.textContent = el ? `AF · ${labelFor(el)}` : "";
    };

    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mx = e.clientX;
      my = e.clientY;
      dx(mx);
      dy(my);
      b.classList.add("is-on");
      d.classList.add("is-on");
      const hit = (e.target as Element | null)?.closest?.(TARGETS) as HTMLElement | null;
      lock(hit && !hit.matches("[aria-disabled='true']") ? hit : null);
      place();
    };
    const leave = () => {
      b.classList.remove("is-on");
      d.classList.remove("is-on");
      lock(null);
    };
    // a locked target can move under a still pointer while the page scrolls
    const follow = () => {
      if (target) place();
    };

    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    gsap.ticker.add(follow);

    return () => {
      window.removeEventListener("pointermove", feed);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      gsap.ticker.remove(follow);
      html.classList.remove("has-cursor");
    };
  }, []);

  return (
    <>
      <div ref={box} className="af" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <span ref={tag} className="af-tag" />
      </div>
      <div ref={dot} className="af-dot" aria-hidden="true" />
    </>
  );
}
