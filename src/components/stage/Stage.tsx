"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { webglAvailable } from "@/lib/webgl";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

/**
 * Fixed WebGL layer that sits over the page but lets every click through.
 * Text paints first; the canvas loads after hydration and fades in. Without
 * WebGL, <html data-gl="off"> swaps in a CSS slab inside each anchor.
 */
export default function Stage() {
  const [ok, setOk] = useState(false);

  useEffect(() => {
    const yes = webglAvailable();
    document.documentElement.dataset.gl = yes ? "on" : "off";
    setOk(yes);
  }, []);

  return <div className="stage" aria-hidden="true">{ok && <Scene />}</div>;
}
