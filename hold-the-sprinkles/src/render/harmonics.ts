// What a rough surface takes from the diner: the room of diner.ts seen from the donut, worked out in numbers and
// kept as a handful of coefficients (spherical harmonics) for every kind of light in it. A sprinkle, a matt prop or
// a sprinkled patch of glaze reflects the room so broadly that nine numbers a colour say all of it, and the light
// that falls on anything from the walls, the ceiling and the counter is four of them; so both cost next to nothing in
// a shader and both are the very room the player sees. No three.js here: the shaders are given the numbers
// (renderer.ts), and the tests add up the same sum (rig.ts lightOn).
//
// Rays go out from over the donut's middle, evenly all round, and find the plan's boxes: what each hits is lit as
// the room's own shader lights it (room.ts), only without the small things. The key lamp itself is left out: its
// light and its highlight are the key's (glsl.ts, diffuseLight and specTerm).

import { hexLinear, type Light } from './daylight.ts';
import { AROUND, COUNTER, EYE, HAZE, KEY_LAMP, LAMP, LAMP_GAIN, LAMPS, LAMP_UP, LAMP_WHITE, PAINT, PANES, PLATE, SHELL, SUNSET, THINGS, UNDER, WINDOW, WINDOW_GAIN, hazeAt, neonGain, nightOf, poolGain, toRoom, toWorld, warmGain, type Glow, type ThingId, type V3 } from './diner.ts';

/** What a ray meets: which thing of the plan (the window and the lamps are two, bare walls none), its colour, how much of each light reaches it (the pendants', the window's, the room's own), its own light, and the share of the haze before it. */
interface Met {
  id: ThingId | 'window' | 'lamp' | null;
  haze: number;
  albedo: readonly [number, number, number];
  lamps: number;
  window: number;
  sky: number;
  glow: Glow | null;
  gain: number;
}

const dot = (a: readonly number[], b: readonly number[]): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The same sums as the room's shader (room.ts ROOM_FRAG), at a point of the room facing n. */
function lit(p: V3, n: V3, open: number): Pick<Met, 'lamps' | 'window' | 'sky'> {
  let lamps = 0;
  for (const l of LAMPS) {
    const v: V3 = [(l[0] - p[0]) / 1000, (l[1] - p[1]) / 1000, (l[2] - p[2]) / 1000];
    const d2 = dot(v, v) + 0.05;
    const k = 1 / Math.sqrt(d2);
    const y = v[1] * k;
    const s = Math.min(1, Math.max(0, (y + 0.1) / 0.55));
    const u = Math.min(1, Math.max(0, (-y - 0.55) / 0.45));
    const down = 0.12 + 0.88 * s * s * (3 - 2 * s) + LAMP_UP * u * u * (3 - 2 * u);
    lamps += (Math.max(dot(n, v) * k * 0.82 + 0.18, 0) * down) / d2;
  }
  let window = 0;
  for (const a of WINDOW.panes) {
    const v: V3 = [(a - p[0]) / 1000, ((WINDOW.sill + WINDOW.head) / 2 - p[1]) / 1000, (SHELL.w1 - p[2]) / 1000];
    const d2 = dot(v, v);
    const k = 1 / Math.sqrt(d2 || 1);
    window += (Math.max(dot(n, v) * k * 0.9 + 0.1, 0) * Math.max(v[2] * k, 0)) / (d2 + 0.7);
  }
  return { lamps: lamps * (open + (1 - open) * 0.25), window: window * PANES * open, sky: (AROUND[1] + (AROUND[0] - AROUND[1]) * (0.5 + 0.5 * n[1])) * open };
}

const hex = (c: string): [number, number, number] => hexLinear(c);

/** What one ray from the donut's middle meets, going the way `r` (room axes). */
function meet(r: V3): Met {
  let t = Infinity;
  let n: V3 = [0, 0, 0];
  let albedo = hex(PAINT.wall);
  let glow: Glow | null = null;
  let gain = 0;
  let id: Met['id'] = null;
  const S = SHELL;
  // the shell
  const wall = (axis: 0 | 1 | 2, at: number, colour: string): void => {
    if (Math.abs(r[axis]) < 1e-9) return;
    const k = (at - EYE[axis]) / r[axis];
    if (k <= 0 || k >= t) return;
    t = k;
    n = [0, 0, 0];
    n[axis] = r[axis] > 0 ? -1 : 1;
    albedo = hex(colour);
    glow = null;
  };
  wall(0, r[0] > 0 ? S.a1 : S.a0, PAINT.wall);
  wall(2, r[2] > 0 ? S.w1 : S.w0, PAINT.wall);
  wall(1, r[1] > 0 ? S.ceiling : S.top, r[1] > 0 ? PAINT.ceiling : PAINT.counter);
  let p: V3 = [EYE[0] + r[0] * t, EYE[1] + r[1] * t, EYE[2] + r[2] * t];
  if (r[1] < 0 && p[1] < S.top + 1) {
    const out = Math.hypot(p[0], p[2]);
    if (out < COUNTER.radius) albedo = (out < PLATE ? [0.955, 0.955, 0.93] : albedo).map((x) => x * UNDER) as [number, number, number];
    else if (out > COUNTER.radius) {
      // past the counter's edge: the floor and what stands on it, in the shade
      albedo = [0.12, 0.13, 0.12];
    }
  } else if (n[2] === -1 && r[2] > 0) {
    // the window: the street's light
    for (const a of WINDOW.panes) {
      if (Math.abs(p[0] - a) < WINDOW.half && p[1] > WINDOW.sill && p[1] < WINDOW.head) {
        glow = 'sky';
        gain = 0.8;
        id = 'window';
      }
    }
    if (!glow && p[1] < 150) albedo = hex(PAINT.wainscot);
  } else if (n[2] === 1) {
    // the back bar's tiles, to their band
    if (p[1] < 900) albedo = hex(PAINT.tile);
  } else if (n[1] === 0 && p[1] < 150) albedo = hex(PAINT.wainscot);
  // the things in it
  for (const [name, thing] of Object.entries(THINGS) as [ThingId, { box: readonly number[]; colour: string; glow?: readonly [Glow, number] }][]) {
    let t0 = -Infinity;
    let t1 = Infinity;
    let ax = 0;
    for (let i = 0; i < 3; i++) {
      const lo = (thing.box[i * 2] - EYE[i]) / (r[i] || 1e-9);
      const hi = (thing.box[i * 2 + 1] - EYE[i]) / (r[i] || 1e-9);
      const a = Math.min(lo, hi);
      const b = Math.max(lo, hi);
      if (a > t0) {
        t0 = a;
        ax = i;
      }
      t1 = Math.min(t1, b);
    }
    if (t0 <= 0 || t0 >= t1 || t0 >= t) continue;
    t = t0;
    id = name;
    n = [0, 0, 0];
    n[ax] = r[ax] > 0 ? -1 : 1;
    albedo = hex(thing.colour);
    glow = thing.glow ? thing.glow[0] : null;
    gain = thing.glow ? thing.glow[1] : 0;
  }
  // the pendants but the key lamp: their bowls
  for (const l of LAMPS) {
    if (l === LAMPS.find((x) => Math.abs(x[0] - KEY_LAMP[0]) < 1 && Math.abs(x[2] - KEY_LAMP[2]) < 1)) continue;
    const v: V3 = [l[0] - EYE[0], l[1] - EYE[1], l[2] - EYE[2]];
    const along = dot(v, r);
    if (along <= 0 || along >= t) continue;
    const off = dot(v, v) - along * along;
    if (off < LAMP.bowl * LAMP.bowl) {
      glow = 'lamp';
      gain = 1;
      id = 'lamp';
      t = along;
    }
  }
  p = [EYE[0] + r[0] * t, EYE[1] + r[1] * t, EYE[2] + r[2] * t];
  const grey = 0.2126 * albedo[0] + 0.7152 * albedo[1] + 0.0722 * albedo[2];
  if (glow === null || glow === 'warm') albedo = albedo.map((x) => grey + (x - grey) * HAZE.mute) as [number, number, number];
  // (the counter and the plate, a hundred metres under the eye, are the backdrop's own: no haze)
  const under = n[1] === 1 && glow === null;
  const share = under ? 0 : hazeAt(t) * (glow === null ? 1 : glow === 'warm' ? 0.8 : HAZE.lights);
  return { id, albedo, ...lit(p, n, 0.95), glow, gain, haze: share };
}

/** How many rays: enough that a tenth more change no coefficient by a hundredth of the room's light. */
const RAYS = 900;

/** The coefficients: nine colours for what a rough surface reflects, four for the light falling on a surface from all round. */
export interface Harmonics {
  /** Radiance, already softened a little so that nine terms are enough: 9 x RGB, in the order of glsl.ts envLite. */
  reflect: Float32Array;
  /** The light on a surface facing n: a[0] + a[1] n.y + a[2] n.z + a[3] n.x, 4 x RGB (divided by pi: white lit by it shows it). */
  light: Float32Array;
}

export function blankHarmonics(): Harmonics {
  return { reflect: new Float32Array(27), light: new Float32Array(12) };
}

/**
 * The kinds of light in the room, each with its own coefficients: the pendants' bowls, what they throw on the room,
 * what comes in at the window, the light from all round, the window itself, the lights that burn day and night, and
 * the neon.
 */
const KINDS = ['key', 'pools', 'fill', 'sky', 'window', 'warm', 'neon'] as const;
type Kind = (typeof KINDS)[number];

const Y0 = 0.282095;
const Y1 = 0.488603;
const Y2 = 1.092548;
const Y20 = 0.315392;
const Y22 = 0.546274;
const BASIS = [Y0, Y1, Y1, Y1, Y2, Y2, Y20, Y2, Y22] as const;

/** Each kind's coefficients (9 x RGB) for a light of strength one, once: evenly over the sphere (a golden spiral). */
const OF_KIND: Record<Kind, Float32Array> = (() => {
  const out = Object.fromEntries(KINDS.map((k) => [k, new Float32Array(27)])) as Record<Kind, Float32Array>;
  const w = (4 * Math.PI) / RAYS;
  for (let i = 0; i < RAYS; i++) {
    const y = 1 - ((i + 0.5) / RAYS) * 2;
    const q = Math.sqrt(1 - y * y);
    const a = i * 2.39996322972865;
    const r: V3 = [Math.cos(a) * q, y, Math.sin(a) * q];
    const [X, Yy, Z] = toWorld(r);
    const b = [1, Yy, Z, X, X * Yy, Yy * Z, 3 * Yy * Yy - 1, X * Z, X * X - Z * Z];
    const m = meet(r);
    const put = (kind: Kind, c: readonly number[], k: number): void => {
      for (let j = 0; j < 9; j++) for (let ch = 0; ch < 3; ch++) out[kind][j * 3 + ch] += c[ch] * k * b[j] * BASIS[j] * BASIS[j] * w;
    };
    const add = (kind: Kind, c: readonly number[], k: number): void => put(kind, c, k * (1 - m.haze));
    put('sky', HAZE.colour, HAZE.sky * m.haze);
    put('key', HAZE.colour, HAZE.key * m.haze);
    put('fill', HAZE.colour, HAZE.fill * m.haze);
    if (m.glow === 'lamp') add('key', LAMP_WHITE, LAMP_GAIN * m.gain);
    else if (m.glow === 'sky' || m.glow === 'street') add('window', [1, 1, 1], WINDOW_GAIN * m.gain);
    else if (m.glow === 'warm') add('warm', m.albedo, m.gain);
    else if (m.glow === 'neon') add('neon', m.albedo, m.gain);
    else {
      add('pools', m.albedo, m.lamps);
      add('fill', m.albedo, m.window);
      add('sky', m.albedo, m.sky);
    }
  }
  return out;
})();

/** How much of each band a sprinkled or matt surface still shows (it reflects a wide cone, not a point): bands 0, 1, 2. */
const KEEP = [1, 0.86, 0.56] as const;

/** The room in light `l`, as coefficients, into `out`. Called in every frame of an ease: it makes nothing. */
export function roomHarmonics(l: Light, out: Harmonics): void {
  const { reflect, light } = out;
  const night = nightOf(l);
  const pool = poolGain(night);
  for (let j = 0; j < 9; j++) {
    for (let i = 0; i < 3; i++) {
      const k = j * 3 + i;
      reflect[k] =
        ((OF_KIND.key[k] + OF_KIND.pools[k] * pool) * l.key[i] +
          OF_KIND.fill[k] * l.fill[i] +
          OF_KIND.sky[k] * l.sky[i] * l.room[i] +
          OF_KIND.window[k] * (l.window[i] + (0.3 * SUNSET * l.sun[i]) / (0.8 * WINDOW_GAIN)) +
          OF_KIND.warm[k] * warmGain(night) +
          OF_KIND.neon[k] * neonGain(l.neon)) *
        (j < 4 ? 1 : KEEP[2]);
      if (j < 4) {
        // the light on a surface: a cosine lobe takes the whole of the first band and two thirds of the second (and a
        // quarter of the third, left out: a few hundredths of the light)
        light[k] = j === 0 ? reflect[k] : (reflect[k] * 2) / 3;
        if (j > 0) reflect[k] *= KEEP[1];
      }
    }
  }
}

/** The room's light on a surface facing `n` (world), as glsl.ts diffuseLight adds it. */
export function fallingOn(h: Harmonics, n: readonly number[]): [number, number, number] {
  const a = h.light;
  return [0, 1, 2].map((i) => Math.max(a[i] + a[3 + i] * n[1] + a[6 + i] * n[2] + a[9 + i] * n[0], 0)) as [number, number, number];
}

/** For the tests: which thing of the plan is seen from over the donut's middle going the way `d` (world axes; its boxes alone, without the donut in front). */
export function seenTowards(d: readonly number[]): Met['id'] {
  return meet(toRoom(d)).id;
}
