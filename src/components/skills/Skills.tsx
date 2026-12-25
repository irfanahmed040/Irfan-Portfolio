"use client";

import { useMemo, useRef, useState } from "react";
import { skills, identity } from "@/data/profile";
import { gsap, useGSAP, ScrollTrigger, MQ, rand } from "@/lib/gsap";
import SectionHead from "@/components/ui/SectionHead";

type Node = {
  x: number;
  y: number;
  label: string;
  cluster: string;
  anchor: "start" | "middle" | "end";
  tx: number;
  ty: number;
};

type Hub = {
  x: number;
  y: number;
  name: string;
  anchor: "start" | "middle" | "end";
  lx: number;
  ly: number;
};

const CX = 500;
const CY = 400;

// Round to 2 decimals: Math.cos/sin can differ in the last float bit between
// the Node SSR runtime and the browser, causing hydration mismatches on SVG attrs.
const r2 = (v: number) => Math.round(v * 100) / 100;

function layout() {
  const hubs: Hub[] = [];
  const nodes: Node[] = [];
  const rx = 280;
  const ry = 195;

  skills.clusters.forEach((cluster, i) => {
    const theta = -Math.PI / 2 + (i * 2 * Math.PI) / skills.clusters.length;
    const hx = r2(CX + rx * Math.cos(theta));
    const hy = r2(CY + ry * Math.sin(theta));
    const dirx = Math.cos(theta);
    const diry = Math.sin(theta);

    // label sits on the inward side of the hub — items fan outward
    hubs.push({
      x: hx,
      y: hy,
      name: cluster.name,
      anchor: Math.abs(dirx) < 0.35 ? "middle" : dirx > 0 ? "end" : "start",
      lx: r2(hx + (Math.abs(dirx) < 0.35 ? 0 : dirx > 0 ? -16 : 16)),
      ly: r2(hy + (Math.abs(dirx) < 0.35 ? (diry < 0 ? 30 : -24) : 4)),
    });

    const ring1 = cluster.items.slice(0, 6);
    const ring2 = cluster.items.slice(6);
    const place = (items: string[], radius: number, spread: number) => {
      items.forEach((item, k) => {
        const phi =
          items.length === 1
            ? theta
            : theta - spread / 2 + (spread * k) / (items.length - 1);
        const x = r2(hx + radius * Math.cos(phi));
        const y = r2(hy + radius * Math.sin(phi));
        const ddx = Math.cos(phi);
        const anchor: Node["anchor"] =
          Math.abs(ddx) < 0.3 ? "middle" : ddx > 0 ? "start" : "end";
        nodes.push({
          x,
          y,
          label: item,
          cluster: cluster.name,
          anchor,
          tx: r2(x + (anchor === "middle" ? 0 : ddx > 0 ? 8 : -8)),
          ty: r2(y + (anchor === "middle" ? (Math.sin(phi) > 0 ? 16 : -10) : 4)),
        });
      });
    };
    place(ring1, 92, Math.PI * 0.82);
    place(ring2, 148, Math.PI * 0.66);
  });

  // collision pass: push apart label baselines that would overlap
  for (let pass = 0; pass < 3; pass++) {
    for (let a = 0; a < nodes.length; a++) {
      for (let b = a + 1; b < nodes.length; b++) {
        const A = nodes[a];
        const B = nodes[b];
        if (Math.abs(A.ty - B.ty) < 14 && Math.abs(A.tx - B.tx) < 105) {
          const push = (14 - Math.abs(A.ty - B.ty)) / 2 + 1;
          if (A.ty <= B.ty) {
            A.ty -= push;
            B.ty += push;
          } else {
            A.ty += push;
            B.ty -= push;
          }
        }
      }
    }
  }

  return { hubs, nodes };
}

/** The graph shows from 768px up; below that the clusters are chip lists. */
const GRAPH = "(min-width: 768px) and (prefers-reduced-motion: no-preference)";
const LIST = "(max-width: 767.98px) and (prefers-reduced-motion: no-preference)";

/**
 * The skill graph bursts out of its core as it scrolls in: the whole graph
 * spins into place while the core lights, edges shoot out to each cluster,
 * the clusters fly out along them, and every tool flies out of its cluster.
 * Then it keeps turning slowly while you pass. On phones the chips of each
 * cluster spin in instead.
 */
export default function Skills() {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState<string | null>(null);
  const { hubs, nodes } = useMemo(layout, []);

  const dim = (cluster: string) => active !== null && active !== cluster;
  const hubOf = (node: Node) => hubs.find((h) => h.name === node.cluster)!;

  useGSAP(
    () => {
      const el = root.current!;
      const mm = gsap.matchMedia();

      mm.add({ pin: MQ.desktopTall, graph: GRAPH }, (ctx) => {
        const { pin, graph: on } = ctx.conditions as { pin: boolean; graph: boolean };
        if (!on) return;
        const q = (s: string) => Array.from(el.querySelectorAll<SVGElement>(s));
        const graph = el.querySelector<HTMLElement>(".sk-graph")!;
        const origin = `${CX} ${CY}`;
        const from = nodes.map(hubOf);
        const doc = document.documentElement;
        const cssPx = (v: string) => parseFloat(getComputedStyle(doc).getPropertyValue(v)) || 0;
        // desktop: the graph (sized to fit the screen) holds still between
        // the bars while it bursts; elsewhere it bursts as its core comes up
        const st: ScrollTrigger.Vars = pin
          ? {
              trigger: graph,
              start: () => `center ${(cssPx("--nav-h") + window.innerHeight - cssPx("--hud-h")) / 2}px`,
              end: "+=95%",
              pin: true,
              scrub: 0.8,
              invalidateOnRefresh: true,
              refreshPriority: 1,
            }
          : { trigger: graph, start: "top 70%", end: "center 52%", scrub: 0.8 };

        gsap
          .timeline({ scrollTrigger: st })
          .fromTo(
            q(".sk-world"),
            { rotation: -44, scale: 0.7, svgOrigin: origin },
            { rotation: 0, scale: 1, svgOrigin: origin, ease: "power2.out", duration: 1 },
            0,
          )
          .fromTo(
            q(".sk-core"),
            { scale: 0.5, svgOrigin: origin },
            { scale: 1, svgOrigin: origin, ease: "back.out(2.2)", duration: 0.28 },
            0,
          )
          .fromTo(
            q(".sk-e1"),
            { attr: { x2: CX, y2: CY } },
            {
              attr: { x2: (i: number) => hubs[i].x, y2: (i: number) => hubs[i].y },
              ease: "power3.out",
              duration: 0.34,
              stagger: 0.045,
            },
            0.12,
          )
          .fromTo(
            q(".sk-hub"),
            {
              x: (i: number) => CX - hubs[i].x,
              y: (i: number) => CY - hubs[i].y,
              scale: 0.2,
              opacity: 0,
              transformOrigin: "50% 50%",
            },
            { x: 0, y: 0, scale: 1, opacity: 1, ease: "power3.out", duration: 0.34, stagger: 0.045 },
            0.12,
          )
          .fromTo(
            q(".sk-e2"),
            { attr: { x2: (i: number) => from[i].x, y2: (i: number) => from[i].y } },
            {
              attr: { x2: (i: number) => nodes[i].x, y2: (i: number) => nodes[i].y },
              ease: "power3.out",
              duration: 0.3,
              stagger: (i: number) => rand(i, 21) * 0.3,
            },
            0.42,
          )
          .fromTo(
            q(".sk-node"),
            {
              x: (i: number) => from[i].x - nodes[i].x,
              y: (i: number) => from[i].y - nodes[i].y,
              opacity: 0,
            },
            {
              x: 0,
              y: 0,
              opacity: 1,
              ease: "power3.out",
              duration: 0.3,
              stagger: (i: number) => rand(i, 21) * 0.3,
            },
            0.42,
          );

        // ...and drifts round a few degrees as the section leaves
        gsap.fromTo(
          q(".sk-drift"),
          { rotation: 0, svgOrigin: origin },
          {
            rotation: 7,
            svgOrigin: origin,
            ease: "none",
            scrollTrigger: { trigger: el, start: "bottom bottom", end: "bottom top", scrub: true },
          },
        );
      });

      mm.add(LIST, () => {
        gsap.utils.toArray<HTMLElement>(".sk-chips", el).forEach((list) =>
          gsap.fromTo(
            list.children,
            {
              y: 26,
              rotation: (i: number) => (rand(i, 22) - 0.5) * 28,
              scale: 0.6,
              opacity: 0,
            },
            {
              y: 0,
              rotation: 0,
              scale: 1,
              opacity: 1,
              ease: "back.out(1.6)",
              stagger: 0.04,
              scrollTrigger: { trigger: list, start: "top 92%", end: "top 62%", scrub: 0.6 },
            },
          ),
        );
      });
    },
    { scope: root },
  );

  return (
    <section id="skills" ref={root} className="sec">
      <div className="sec-in">
        <SectionHead index="04" label="the toolchain" title="Skill Graph" chars="scatter" />

        {/* desktop: constellation */}
        <div className="sk-graph">
          <p className="sk-hint">Hover a cluster to isolate it</p>
          <svg
            viewBox="0 0 1000 800"
            className="sk-svg"
            role="img"
            aria-label="Skill graph: clusters of tools connected to a central node"
            onMouseLeave={() => setActive(null)}
          >
            {/* the outer group carries the burst, the inner one the drift */}
            <g className="sk-world">
              <g className="sk-drift">
                {/* edges: core → hubs */}
                {hubs.map((hub) => (
                  <line
                    key={`core-${hub.name}`}
                    className="sk-e1 transition-opacity duration-300"
                    x1={CX}
                    y1={CY}
                    x2={hub.x}
                    y2={hub.y}
                    stroke="var(--color-signal)"
                    strokeWidth={1}
                    style={{ opacity: dim(hub.name) ? 0.05 : 0.3 }}
                  />
                ))}
                {/* edges: hub → items */}
                {nodes.map((node) => {
                  const hub = hubOf(node);
                  return (
                    <line
                      key={`edge-${node.cluster}-${node.label}`}
                      className="sk-e2 transition-opacity duration-300"
                      x1={hub.x}
                      y1={hub.y}
                      x2={node.x}
                      y2={node.y}
                      stroke="#ffffff"
                      strokeWidth={0.6}
                      style={{ opacity: dim(node.cluster) ? 0.03 : 0.14 }}
                    />
                  );
                })}

                {/* core */}
                <g className="sk-core">
                  <circle cx={CX} cy={CY} r={34} fill="#060607" stroke="var(--color-signal)" strokeWidth={1.2} />
                  <circle cx={CX} cy={CY} r={44} fill="none" stroke="#ffffff" strokeWidth={0.5} opacity={0.14} />
                  <text
                    x={CX}
                    y={CY + 6}
                    textAnchor="middle"
                    className="sk-core-t"
                    fill="var(--color-ink)"
                    fontSize={17}
                    fontWeight={600}
                    letterSpacing={1.5}
                  >
                    {identity.initials}
                  </text>
                </g>

                {/* hubs: the outer group flies out, the inner one dims on hover */}
                {hubs.map((hub) => (
                  <g key={hub.name} className="sk-hub">
                    <g
                      onMouseEnter={() => setActive(hub.name)}
                      className="cursor-pointer transition-opacity duration-300"
                      style={{ opacity: dim(hub.name) ? 0.12 : 1 }}
                      data-focus={hub.name}
                    >
                      <circle cx={hub.x} cy={hub.y} r={20} fill="transparent" />
                      <rect
                        x={hub.x - 5}
                        y={hub.y - 5}
                        width={10}
                        height={10}
                        fill="var(--color-signal)"
                        transform={`rotate(45 ${hub.x} ${hub.y})`}
                      />
                      <circle
                        cx={hub.x}
                        cy={hub.y}
                        r={13}
                        fill="none"
                        stroke="var(--color-signal)"
                        strokeWidth={0.7}
                        opacity={0.45}
                      />
                      <text
                        x={hub.lx}
                        y={hub.ly}
                        textAnchor={hub.anchor}
                        fill="var(--color-signal)"
                        fontSize={11.5}
                        letterSpacing={2}
                        style={{ textTransform: "uppercase" }}
                      >
                        {hub.name}
                      </text>
                    </g>
                  </g>
                ))}

                {/* items: same split */}
                {nodes.map((node) => (
                  <g key={`${node.cluster}-${node.label}`} className="sk-node">
                    <g
                      onMouseEnter={() => setActive(node.cluster)}
                      className="transition-opacity duration-300"
                      style={{ opacity: dim(node.cluster) ? 0.07 : 1 }}
                    >
                      <circle cx={node.x} cy={node.y} r={2.8} fill="var(--color-ink)" opacity={0.85} />
                      <text x={node.tx} y={node.ty} textAnchor={node.anchor} fill="var(--color-mute)" fontSize={11}>
                        {node.label}
                      </text>
                    </g>
                  </g>
                ))}
              </g>
            </g>
          </svg>
        </div>

        {/* mobile: chip lists */}
        <div className="sk-list">
          {skills.clusters.map((cluster) => (
            <div key={cluster.name}>
              <p className="sk-name" data-sweep>
                {cluster.name}
              </p>
              <ul className="sk-chips">
                {cluster.items.map((item) => (
                  <li key={item} className="chip">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
