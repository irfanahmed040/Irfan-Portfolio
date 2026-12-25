/**
 * Section title card: an optional numbered kicker, the title lit in chrome,
 * and a hairline that draws under it. Effects.tsx splits the title into
 * letters that arrive with the scroll (each section picks how: `chars`) and
 * thicken around the pointer.
 */
export type CharsMove = "flip" | "depth" | "scatter";

export default function SectionHead({
  index,
  label,
  title,
  chars = "flip",
}: {
  index?: string;
  label?: string;
  title: string;
  chars?: CharsMove;
}) {
  return (
    <header className="sh">
      {index && label && (
        <p className="sh-k" data-sweep>
          <i aria-hidden="true" />
          <b>{index}</b> — {label}
        </p>
      )}
      <h2 className="sh-t lit" data-chars={chars} data-skew>
        {title}
      </h2>
      <i className="sh-rule" data-rule aria-hidden="true" />
    </header>
  );
}
