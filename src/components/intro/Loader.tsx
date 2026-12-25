import { identity } from "@/data/profile";

/**
 * Cold-open overlay over the shut letterbox: a load counter and the red core
 * drawn as one line where the slab will stand. Shown only while
 * <html data-intro="run">; the hero's timeline drives it, then hands the
 * line over to the core inside the glass.
 */
export default function Loader() {
  return (
    <div className="ld" aria-hidden="true">
      <i className="ld-core" />
      <p className="ld-meta ld-l">
        Loading <b data-count>000</b>
      </p>
      <p className="ld-meta ld-r">{identity.initials} — AI Engineer</p>
    </div>
  );
}
