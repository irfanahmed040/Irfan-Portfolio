"use client";

import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useScrollLock } from "@/lib/useScrollLock";

export type Demo = {
  title: string;
  src: string;
  kind: "video" | "audio";
};

export default function DemoModal({
  demo,
  onClose,
}: {
  demo: Demo | null;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useScrollLock(!!demo);

  useEffect(() => {
    if (!demo) return;
    const opener = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus?.({ preventScroll: true });
    };
  }, [demo, onClose]);

  return (
    <AnimatePresence>
      {demo && (
        <motion.div
          className="dm"
          data-lenis-prevent
          role="dialog"
          aria-modal="true"
          aria-label={`${demo.title} demo`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          onClick={onClose}
        >
          <motion.div
            className="dm-panel"
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.5, ease: [0.2, 0.7, 0, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dm-bar">
              <p>
                <i aria-hidden="true" />
                <span>
                  {demo.kind === "audio" ? "Call" : "Demo"} — {demo.title}
                </span>
              </p>
              <button ref={closeRef} type="button" className="dm-close" onClick={onClose}>
                Esc / close ✕
              </button>
            </div>
            {demo.kind === "audio" ? (
              <div className="dm-audio">
                <iframe src={demo.src} title={`${demo.title} recording`} allow="autoplay" />
              </div>
            ) : (
              <div className="dm-video">
                <iframe
                  src={demo.src}
                  title={`${demo.title} demo`}
                  allow="autoplay; fullscreen"
                />
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
