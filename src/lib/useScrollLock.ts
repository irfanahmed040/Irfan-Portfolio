"use client";

import { useEffect } from "react";
import { useLenis } from "lenis/react";

// counted so a demo opened from the project sheet doesn't unlock too early
let locks = 0;

/** Freeze page scroll (Lenis + native) while an overlay is open. */
export function useScrollLock(active: boolean) {
  const lenis = useLenis();

  useEffect(() => {
    if (!active) return;
    locks += 1;
    lenis?.stop();
    document.documentElement.style.overflow = "hidden";
    return () => {
      locks = Math.max(0, locks - 1);
      if (locks === 0) {
        document.documentElement.style.overflow = "";
        lenis?.start();
      }
    };
  }, [active, lenis]);
}
