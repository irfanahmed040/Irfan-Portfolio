/**
 * A label that rolls on hover: the text slides out of the top while a copy
 * slides in from below. The copy is hidden from assistive tech.
 */
export default function Roll({ children }: { children: string }) {
  return (
    <span className="roll">
      <span>{children}</span>
      <span aria-hidden="true">{children}</span>
    </span>
  );
}
