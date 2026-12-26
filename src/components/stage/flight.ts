import { projects } from "@/data/profile";
import { FIRST_TITLE_AHEAD, SPACING } from "./words";

/**
 * The cold-open flight through the slab, as distance travelled over time.
 * It comes in fast (streaks only), slows to a cruise while the project titles
 * pass so they can be read, then speeds up again into the landing.
 * Units: world units and seconds.
 */

/** speed the frame opens at */
const V_LEAD = 60;
/** cruise speed while titles pass: each reads for about a second */
const V_CRUISE = 9.5;
/** top speed on the way out */
const V_OUT = 70;
/** seconds to slow from the lead speed to the cruise (the frame opens meanwhile) */
const LEAD = 1.3;
/** seconds to speed up from the cruise into the landing */
const OUT = 1.2;

/** distance at which a title is large enough to read */
const READ_AHEAD = 13;
/** the cruise ends once the last title is this close (it is nearly past) */
const PAST_AHEAD = 4;

/** travel at which the first title can be read: the lead ends here */
const READ_FROM = FIRST_TITLE_AHEAD - READ_AHEAD;
/** travel at which the last title is nearly past: the cruise ends here */
const READ_TO = FIRST_TITLE_AHEAD + SPACING * (projects.length - 1) - PAST_AHEAD;

/** ∫₀ˣ smoothstep */
const smoothArea = (x: number) => x * x * x - (x * x * x * x) / 2;
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** where the flight starts, so the lead lands exactly on READ_FROM */
const START = READ_FROM - LEAD * (V_CRUISE + (V_LEAD - V_CRUISE) / 2);
const CRUISE = (READ_TO - READ_FROM) / V_CRUISE;

/** seconds the flight takes */
export const FLIGHT_SECONDS = LEAD + CRUISE + OUT;
/** travel at the end of the flight */
export const FLIGHT_END = READ_TO + V_CRUISE * OUT + (V_OUT - V_CRUISE) * OUT * smoothArea(1);
/** seconds before the end at which the tunnel starts to dissolve over the slab */
export const FLIGHT_DISSOLVE = 0.45;
/** flight progress at which the slab is shown under the dissolving tunnel */
export const FLIGHT_SHOW = 1 - FLIGHT_DISSOLVE / FLIGHT_SECONDS;

/** Distance travelled after t seconds. */
export function travelAt(t: number) {
  if (t <= LEAD) {
    const x = clamp01(t / LEAD);
    return START + V_CRUISE * t + (V_LEAD - V_CRUISE) * (t - LEAD * smoothArea(x));
  }
  if (t <= LEAD + CRUISE) return READ_FROM + V_CRUISE * (t - LEAD);
  const tt = Math.min(t - LEAD - CRUISE, OUT);
  return READ_TO + V_CRUISE * tt + (V_OUT - V_CRUISE) * OUT * smoothArea(tt / OUT);
}

/** How fast the flight is going, 0 at the cruise and 1 at full speed. */
export function rushAt(t: number) {
  if (t <= LEAD) return 1 - smooth(clamp01(t / LEAD));
  if (t <= LEAD + CRUISE) return 0;
  return smooth(clamp01((t - LEAD - CRUISE) / OUT));
}
