/** How the light changes from morning to night: a few hours written down by hand, and a smooth way between them. */
import { Vector3 } from 'three';

type Colour = readonly [red: number, green: number, blue: number];

/** Everything the light of an hour is made of. Colours are linear light; a white wall in the midday sun has about 3. */
export interface HourKey {
  /** Hour of the day, 5 to 23. Before the first and after the last key nothing changes. */
  at: number;
  /** Where the sun stands, in degrees: 0 is right over the street (+z), 90 at the right (+x), −90 at the left. */
  turn: number;
  /** Degrees above the horizon. */
  height: number;
  /** What a white surface sends back that faces the sun. */
  sun: Colour;
  /** The sky overhead and just above the roofs. */
  zenith: Colour;
  horizon: Colour;
  /** What street and house fronts send back into the shop. */
  street: Colour;
  /** The whole picture is multiplied with this before the tone curve, indoors and out of doors. */
  indoors: number;
  outdoors: number;
  /** 1 when street lamps and lit windows are on. */
  lamps: number;
  stars: number;
}

export interface HourCurves {
  /** In the order of the day. */
  readonly keys: readonly HourKey[];
}

/** The light of one moment. */
export interface HourNow {
  /** Direction towards the sun, length 1. */
  sunward: Vector3;
  sun: Vector3;
  zenith: Vector3;
  horizon: Vector3;
  street: Vector3;
  indoors: number;
  outdoors: number;
  lamps: number;
  stars: number;
}

const FIELDS = 19;
/** Degrees above the horizon from which on the sun has all of its light. Below the horizon it has none, whatever the keys say. */
const RISEN = 4;

/** Reads the curves at any hour into `now` without making anything new, so it may run in every frame. */
export function createHours({ keys }: HourCurves): (hour: number, now: HourNow) => HourNow {
  const values = keys.map((key) => [
    key.turn, key.height, ...key.sun, ...key.zenith, ...key.horizon, ...key.street, key.indoors, key.outdoors, key.lamps, key.stars, key.at,
  ]);
  const slopes = keys.map((_, i) => Array.from({ length: FIELDS }, (_unused, field) => slopeAt(values, i, field)));
  const mixed = new Float64Array(FIELDS);

  return (hour, now) => {
    let i = 0;
    while (i < keys.length - 2 && hour >= (keys[i + 1] as HourKey).at) i++;
    const from = values[i] as number[];
    const to = values[i + 1] ?? from;
    const start = from[FIELDS - 1] as number;
    const span = Math.max(1e-6, (to[FIELDS - 1] as number) - start);
    const t = Math.min(1, Math.max(0, (hour - start) / span));
    const leave = slopes[i] as number[];
    const arrive = slopes[i + 1] ?? leave;
    for (let field = 0; field < FIELDS; field++) {
      const a = from[field] as number;
      const b = to[field] as number;
      const u = 1 - t;
      mixed[field] = a * (1 + 2 * t) * u * u + (leave[field] as number) * span * t * u * u
        + b * t * t * (3 - 2 * t) - (arrive[field] as number) * span * t * t * u;
    }
    const [turn, height, sr, sg, sb, zr, zg, zb, hr, hg, hb, gr, gg, gb, indoors, outdoors, lamps, stars] = mixed as unknown as number[];
    sunwardAt(turn as number, height as number, now.sunward);
    const risen = Math.min(1, Math.max(0, (height as number) / RISEN));
    now.sun.set(sr as number, sg as number, sb as number).multiplyScalar(risen * risen * (3 - 2 * risen));
    now.zenith.set(zr as number, zg as number, zb as number);
    now.horizon.set(hr as number, hg as number, hb as number);
    now.street.set(gr as number, gg as number, gb as number);
    now.indoors = indoors as number;
    now.outdoors = outdoors as number;
    now.lamps = lamps as number;
    now.stars = stars as number;
    return now;
  };
}

/** Direction towards a sun at these angles, in degrees. */
export function sunwardAt(turn: number, height: number, target: Vector3): Vector3 {
  const a = (turn * Math.PI) / 180;
  const h = (height * Math.PI) / 180;
  return target.set(Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h));
}

export function emptyHour(): HourNow {
  return {
    sunward: new Vector3(0, 1, 0), sun: new Vector3(), zenith: new Vector3(), horizon: new Vector3(), street: new Vector3(),
    indoors: 1, outdoors: 1, lamps: 0, stars: 0,
  };
}

/** Slope of a curve at a key that never overshoots its neighbours (Fritsch and Carlson). */
function slopeAt(values: number[][], i: number, field: number): number {
  const time = FIELDS - 1;
  const rise = (from: number[], to: number[]) => ((to[field] as number) - (from[field] as number)) / ((to[time] as number) - (from[time] as number));
  const [before, here, after] = [values[i - 1], values[i] as number[], values[i + 1]];
  if (!before || !after) return 0;
  const a = rise(before, here);
  const b = rise(here, after);
  return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
}
