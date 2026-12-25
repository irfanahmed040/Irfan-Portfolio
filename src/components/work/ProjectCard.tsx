import Image from "next/image";
import type { Project } from "@/data/profile";
import Roll from "@/components/ui/Roll";
import type { Demo } from "./DemoModal";

const DIGITS = "0123456789";
/** Each reel holds three runs of 0–9; at rest it shows the third. */
const LOOPS = 3;

function Lock() {
  return (
    <svg width="11" height="12" viewBox="0 0 11 12" fill="none" aria-hidden="true">
      <rect x="0.75" y="5.25" width="9.5" height="6" stroke="currentColor" strokeWidth="1.5" />
      <path d="M2.75 5.25V3.5a2.75 2.75 0 0 1 5.5 0v1.75" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/** The project number as reels that spin into place (see Work.tsx). */
function Odometer({ value }: { value: string }) {
  return (
    <span className="pj-idx" aria-hidden="true">
      {value.split("").map((ch, i) => (
        <span key={i} className="pj-digit">
          <span className="pj-reel" data-d={ch} style={{ "--d": ch } as React.CSSProperties}>
            {Array.from({ length: LOOPS }, (_, loop) =>
              DIGITS.split("").map((n) => <span key={`${loop}${n}`}>{n}</span>),
            )}
          </span>
        </span>
      ))}
    </span>
  );
}

export default function ProjectCard({
  project: p,
  onDemo,
}: {
  project: Project;
  onDemo: (demo: Demo) => void;
}) {
  return (
    <article className="pj" data-spot="soft">
      <div className="pj-grid">
        <div>
          <div className="pj-head">
            <Odometer value={p.index} />
            <div>
              <p className="pj-ctx" data-sweep>
                {p.context}
              </p>
              <h3 className="pj-title">{p.title}</h3>
              <p className="pj-tagline" data-sweep>
                {p.tagline}
              </p>
            </div>
          </div>

          <dl className="pj-rows">
            <div className="pj-row" data-sweep>
              <dt>Problem</dt>
              <dd>{p.problem}</dd>
            </div>
            <div className="pj-row" data-sweep>
              <dt>Built</dt>
              <dd>{p.built}</dd>
            </div>
            <div className="pj-row is-impact" data-sweep>
              <dt>Impact</dt>
              <dd>{p.impact}</dd>
            </div>
          </dl>

          <ul className="pj-tech" aria-label="Built with">
            {p.tech.map((t) => (
              <li key={t} className="chip">
                {t}
              </li>
            ))}
          </ul>

          {(p.links.length > 0 || p.confidential) && (
            <div className="pj-links">
              {p.links.map((link) =>
                link.kind === "video" || link.kind === "audio" ? (
                  <button
                    key={link.href}
                    type="button"
                    className="btn btn-red"
                    onClick={() =>
                      onDemo({ title: p.title, src: link.href, kind: link.kind as Demo["kind"] })
                    }
                  >
                    <span aria-hidden="true">▶</span> <Roll>{link.label}</Roll>
                  </button>
                ) : (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn"
                  >
                    <Roll>{link.label}</Roll>{" "}
                    <span className="arw arw-ne" aria-hidden="true">
                      ↗
                    </span>
                  </a>
                ),
              )}
              {p.confidential && (
                <span className="badge">
                  <Lock /> source confidential — internship IP
                </span>
              )}
            </div>
          )}
        </div>

        <figure className="pj-media">
          {/* the stage turns with the scroll; the frame inside it tilts to the pointer */}
          <div className="pj-stage" data-skew>
            <div className="pj-frame" data-focus={`${p.index} · Preview`}>
              <div className="pj-img">
                <Image
                  src={p.image}
                  alt={`${p.title} preview`}
                  fill
                  sizes="(min-width: 1024px) 40vw, 100vw"
                />
              </div>
              <i className="pj-glare" aria-hidden="true" />
              <i className="pj-flash" aria-hidden="true" />
            </div>
          </div>
          <ul className="pj-hl">
            {p.highlights.slice(0, 3).map((h) => (
              <li key={h}>
                <span aria-hidden="true">▸</span>
                {h}
              </li>
            ))}
          </ul>
        </figure>
      </div>
    </article>
  );
}
