// Boat traffic schedule (pure logic, no three.js — unit tested in Node).
//
// Every boat's pose is a pure function of the ambient clock T (seekable, deterministic):
//   shuttles (ferries, tour boats, ships, tugs): sail A→B along the planned track, dwell at the
//     dock, back out to the planned turning point, pivot 180°, sail B→A, dwell, back out, pivot…
//     Ships fade out at their offshore end (they "leave for the Pacific") and fade back in.
//   loops (sailboats): constant speed around a closed circuit; each one heads home at its own
//     point of dusk (night factor 0.36–0.54), so at any fixed time a sailboat is there or not.
//   anchored ships: fixed position, slow swing around the anchor.
// Tracks come from src/ambient/data/routes.json (src/ambient/tools/planRoutes.mjs).
import { hash3 } from './rng.js';
import { hullOf } from './boatRoutes.js';

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
/** Night-factor band over which the sailboats head home (each at its own hashed level within it). */
export const SAIL_NIGHT_FROM = 0.36;
export const SAIL_NIGHT_TO = 0.54;

/**
 * Hyper-period (s): every shuttle cycle is stretched (longer dwells) to HYPER / m for an integer m,
 * so the whole fleet repeats exactly every HYPER seconds. The offline scheduler
 * (tools/boatConflicts.mjs) picks each route's time slot so that no two hulls ever overlap within
 * one hyper-period — hence never.
 */
export const HYPER = 14400;

/** Per-kind motion constants: accel (m/s²), backing speed (m/s), pivot time (s), bob amplitude (m). */
/** lane: keep-to-starboard offset (m) from the planned track while under way, ramped in over `ramp` m from the ends;
 *  blend: distance over which a leg starting/ending at a mid-channel turning point eases between centreline and lane. */
export const BOAT_KINDS = Object.freeze({
  ferry: { accel: 0.3, back: 1.6, pivot: 45, bob: 0.16, model: 'ferry', lane: 38, ramp: 500, blend: 150 },
  tour: { accel: 0.18, back: 1.4, pivot: 55, bob: 0.18, model: 'tour', lane: 28, ramp: 350, blend: 120 },
  ship: { accel: 0.014, back: 1.2, pivot: 240, bob: 0.05, model: 'ship', lane: 85, ramp: 2000, blend: 450 },
  tug: { accel: 0.2, back: 1.5, pivot: 35, bob: 0.2, model: 'tug', lane: 28, ramp: 350, blend: 120 },
  sail: { accel: 0, back: 0, pivot: 0, bob: 0.22, model: 'sail', lane: 0, ramp: 0, blend: 0 },
  anchored: { accel: 0, back: 0, pivot: 0, bob: 0.04, model: 'bulker', lane: 0, ramp: 0, blend: 0 },
});

/**
 * Environment record for the per-frame boat sampler: night factor (0 day … 1 night) and the wind
 * direction (deg, from). Always create it here so every env shares one hidden class with double
 * fields (the sampler's loads stay monomorphic and unboxed).
 *
 * Every object whose float fields are WRITTEN per frame starts with a unique "brand" key (here
 * `ambBoatEnv`): V8 shares hidden classes between all object literals with the same property names
 * in the same order, app-wide, so a `{ s, x, z }` or `{ t, d, v }` built by another system with a
 * non-number in one of those fields turned ours into tagged fields — and every float stored into a
 * tagged field is a fresh heap number (~1.8 KB per frame in the full app, none in the sandbox).
 */
export function createBoatEnv() {
  const env = { ambBoatEnv: 1, night: 0.5, windFromDeg: 280.5 };
  env.night = 0;
  env.windFromDeg = 280;
  return env;
}

/** Sampled polyline with arc length; O(1) lookup (points are ~uniformly spaced). */
export class Track {
  /** @param {number[][]} points [[x, z], …] */
  constructor(points, loop = false) {
    const n = points.length;
    this.n = n;
    this.loop = loop;
    this.x = new Float64Array(n);
    this.z = new Float64Array(n);
    this.s = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      this.x[i] = points[i][0];
      this.z[i] = points[i][1];
      if (i) this.s[i] = this.s[i - 1] + Math.hypot(this.x[i] - this.x[i - 1], this.z[i] - this.z[i - 1]);
    }
    this.length = this.s[n - 1];
    this.step = this.length / Math.max(1, n - 1);
    // smoothed headings (deg, unwrapped) at the vertices: central differences over ±2 samples
    this.h = new Float64Array(n);
    let prev = 0;
    for (let i = 0; i < n; i++) {
      const a = this._idx(i - 2);
      const b = this._idx(i + 2);
      let h = Math.atan2(this.x[b] - this.x[a], -(this.z[b] - this.z[a])) * R2D;
      if (i) {
        while (h - prev > 180) h -= 360;
        while (h - prev < -180) h += 360;
      }
      this.h[i] = h;
      prev = h;
    }
  }
  _idx(i) {
    if (this.loop) return ((i % (this.n - 1)) + (this.n - 1)) % (this.n - 1);
    return Math.max(0, Math.min(this.n - 1, i));
  }
  /** Fractional vertex index at arc length s. */
  indexAt(s) {
    if (s <= 0) return 0;
    if (s >= this.length) return this.n - 1;
    let i = Math.min(this.n - 2, Math.floor(s / this.step));
    while (i > 0 && this.s[i] > s) i--;
    while (i < this.n - 2 && this.s[i + 1] < s) i++;
    return i + (s - this.s[i]) / (this.s[i + 1] - this.s[i] || 1);
  }
  /** Arc length at fractional vertex index fi. */
  sAtIndex(fi) {
    const i = Math.max(0, Math.min(this.n - 2, Math.floor(fi)));
    return this.s[i] + (this.s[i + 1] - this.s[i]) * Math.min(1, Math.max(0, fi - i));
  }
  /**
   * Allocation-free `p.s = this.sAtIndex(other.indexAt(p.s))`: maps arc length p.s on `other`
   * (a track with the same vertex count, e.g. a lane) to the arc length at the same fractional
   * vertex index on this track. Floats travel through `p` (float arguments/returns of calls that
   * are not inlined are boxed into heap numbers).
   */
  mapFrom(other, p) {
    const s = p.s;
    const S = other.s;
    const last = other.n - 2;
    // vertex segment i and fraction f of arc length s on `other` (s clamped to the track)
    let i = 0;
    let f = 0;
    if (s >= other.length) {
      i = last;
      f = 1;
    } else if (s > 0) {
      i = (s / other.step) | 0;
      if (i > last) i = last;
      while (i > 0 && S[i] > s) i--;
      while (i < last && S[i + 1] < s) i++;
      let seg = S[i + 1] - S[i];
      if (seg <= 0) seg = 1;
      f = (s - S[i]) / seg;
      f = f < 0 ? 0 : f > 1 ? 1 : f;
    }
    // same vertex index on this track (same vertex count)
    const lastT = this.n - 2;
    if (i > lastT) {
      i = lastT;
      f = 1;
    }
    const T = this.s;
    p.s = T[i] + (T[i + 1] - T[i]) * f;
    return p;
  }
  /**
   * Parallel lane: every vertex moved `off[i]` m to the right of the (smoothed) track direction
   * (sign −1: to the left). Same vertex count, its own arc length.
   */
  offsetTrack(off, sign = 1) {
    const pts = [];
    for (let i = 0; i < this.n; i++) {
      const h = this.h[i] * D2R;
      const o = (off?.[i] ?? 0) * sign;
      pts.push([this.x[i] + Math.cos(h) * o, this.z[i] + Math.sin(h) * o]);
    }
    return new Track(pts, false);
  }
  /** Position + heading (deg, 0..360) at arc length s into `out`. */
  at(s, out) {
    out.s = s;
    return this.atS(out);
  }
  /** Allocation-free form of at(): reads the arc length from `out.s`. */
  atS(out) {
    let s = out.s;
    const L = this.length;
    if (this.loop) {
      s %= L;
      if (s < 0) s += L;
    } else if (s < 0) s = 0;
    else if (s > L) s = L;
    // (integer index arithmetic, no Math.min: this runs ~1000×/frame and V8's mid tier, Maglev,
    // calls Math.min/max as builtins with their float arguments boxed)
    const last = this.n - 2;
    let i = (s / this.step) | 0;
    if (i > last) i = last;
    const S = this.s;
    while (i > 0 && S[i] > s) i--;
    while (i < last && S[i + 1] < s) i++;
    let seg = S[i + 1] - S[i];
    if (seg <= 0) seg = 1;
    const f = (s - S[i]) / seg;
    out.x = this.x[i] + (this.x[i + 1] - this.x[i]) * f;
    out.z = this.z[i] + (this.z[i + 1] - this.z[i]) * f;
    let h = this.h[i] + (this.h[i + 1] - this.h[i]) * f; // unwrapped → plain lerp (closed loops too)
    h %= 360;
    if (h < 0) h += 360;
    out.hdg = h;
    return out;
  }
}

/** Trapezoidal move of distance d with cruise v and accel a: { T, sAt(t) -> [s, v] }. */
function moveProfile(d, v, a) {
  if (d <= 0) return { T: 0, d: 0, v: 0, a, ta: 0, da: 0, tc: 0 };
  let ta = v / a;
  let da = 0.5 * a * ta * ta;
  let vmax = v;
  if (2 * da > d) {
    ta = Math.sqrt(d / a);
    da = d / 2;
    vmax = a * ta;
  }
  const tc = (d - 2 * da) / vmax;
  return { T: 2 * ta + tc, d, v: vmax, a, ta, da, tc };
}

/** Distance (out.d) and speed (out.v) after out.t seconds of a move profile. */
function profileAt(p, out) {
  const t = out.t;
  if (p.T <= 0 || t <= 0) {
    out.d = 0;
    out.v = 0;
  } else if (t < p.ta) {
    out.d = 0.5 * p.a * t * t;
    out.v = p.a * t;
  } else if (t < p.ta + p.tc) {
    out.d = p.da + p.v * (t - p.ta);
    out.v = p.v;
  } else if (t < p.T) {
    const r = p.T - t;
    out.d = p.d - 0.5 * p.a * r * r;
    out.v = p.a * r;
  } else {
    out.d = p.d;
    out.v = 0;
  }
  return out;
}

// leg types
const MOVE = 0; // along the track, bow first (dir = +1 toward s = L, -1 toward s = 0)
const BACK = 1; // along the track, stern first
const STAY = 2; // stationary at s
const PIVOT = 3; // rotate 180° in place at s

/**
 * Builds the cyclic leg list of a shuttle route.
 * Cycle: A→B, dwell at B, back out, pivot, B→A, dwell at A, back out, pivot.
 */
function shuttleLegs(route, kind) {
  const L = route.track.length;
  const [tA, tB] = route.turn ?? [0, 0];
  const K = BOAT_KINDS[kind];
  const legs = [];
  // every leg has the same fields in the same order (one hidden class: monomorphic, unboxed loads)
  const add = (type, s0, s1, dir, prof, T, extra = {}) =>
    legs.push({
      type,
      s0,
      s1,
      dir,
      prof,
      T,
      moves: type === MOVE || type === BACK,
      back: type === BACK,
      sgn: s1 > s0 ? 1 : s1 < s0 ? -1 : 0, // direction of travel along s
      vsgn: type === BACK ? -1 : 1, // signed speed along the bow
      lane: extra.lane ?? null,
      c0: extra.c0 ?? 0,
      c1: extra.c1 ?? 0,
      blendIn: extra.blendIn ?? 0,
      blendOut: extra.blendOut ?? 0,
      hideIf: !!extra.hideIf,
      t0: 0,
    });
  const go = (s0, s1, dir) => {
    // distance along the lane the boat actually sails (vertex-matched to the centreline)
    const lane = dir > 0 ? route.laneF : route.laneB;
    const l0 = lane.sAtIndex(route.track.indexAt(s0));
    const l1 = lane.sAtIndex(route.track.indexAt(s1));
    const p = moveProfile(Math.abs(l1 - l0), route.speed, K.accel);
    // ends away from the track ends (turning points) sit on the centreline: blend into the lane
    const mid = (sc) => sc > 1 && sc < L - 1;
    const blend = Math.min(K.blend || 300, Math.abs(l1 - l0) / 3);
    add(MOVE, l0, l1, dir, p, p.T, { lane, c0: s0, c1: s1, blendIn: mid(s0) ? blend : 0, blendOut: mid(s1) ? blend : 0 });
  };
  const back = (s0, s1, dir) => {
    const p = moveProfile(Math.abs(s1 - s0), K.back, Math.min(0.15, K.accel * 2));
    add(BACK, s0, s1, dir, p, p.T);
  };
  // A→B (from A's turning point: the boat starts the cycle already pivoted at A)
  go(tA, L, +1);
  add(STAY, L, L, +1, null, route.dwell, { hideIf: route.kind === 'ship' && route.offshoreEnd === 1 });
  if (tB > 0) back(L, L - tB, +1);
  add(PIVOT, L - tB, L - tB, +1, null, K.pivot);
  go(L - tB, 0, -1);
  add(STAY, 0, 0, -1, null, route.dwell, { hideIf: route.kind === 'ship' && route.offshoreEnd === 0 });
  if (tA > 0) back(0, tA, -1);
  add(PIVOT, tA, tA, -1, null, K.pivot);
  let t = 0;
  for (const l of legs) t += l.T;
  // stretch both dwells so the cycle divides the hyper-period
  const m = Math.max(1, Math.floor(HYPER / t));
  const period = HYPER / m;
  const extra = (period - t) / 2;
  for (const l of legs) if (l.type === STAY) l.T += extra;
  t = 0;
  for (const l of legs) {
    l.t0 = t;
    t += l.T;
  }
  return { legs, period: t, natural: period - 2 * extra };
}

/**
 * Creates the boat traffic controller.
 * @param {{routes: Record<string, object>}} data parsed routes.json
 * @param {{seed?: number, windFromDeg?: number}} [opt]
 */
export function createBoatTraffic(data, { seed = 1 } = {}) {
  const routes = [];
  const boats = [];
  for (const [id, r] of Object.entries(data.routes ?? {})) {
    const kind = r.kind;
    if (!BOAT_KINDS[kind]) continue;
    // one hidden class for every route kind (fields in a fixed order): the per-frame sampler reads
    // them monomorphically, without boxing the floats
    const route = {
      id, kind, name: r.name, speed: r.speed, dwell: r.dwell ?? 0, turn: r.turn ?? [0, 0], loop: !!r.loop, hdg: r.hdg ?? 0, slot: r.slot ?? 0,
      x: 0, z: 0, track: null, laneF: null, laneB: null, offshoreEnd: -1, legs: null, period: 0, natural: 0,
    };
    if (kind === 'anchored') {
      route.x = r.points[0][0];
      route.z = r.points[0][1];
      route.period = 1;
    } else {
      route.track = new Track(r.points, route.loop);
      if (!route.loop) {
        // keep-to-starboard lanes planned offline (clearance-aware); centreline if absent
        route.laneF = r.lanes ? route.track.offsetTrack(r.lanes[0], 1) : route.track;
        route.laneB = r.lanes ? route.track.offsetTrack(r.lanes[1], -1) : route.track;
      }
    }
    if (kind === 'ship') route.offshoreEnd = 0; // ship routes start in the Pacific
    if (!route.loop && route.track) {
      const sl = shuttleLegs(route, kind);
      route.legs = sl.legs;
      route.period = sl.period;
      route.natural = sl.natural;
    } else if (route.loop) route.period = route.track.length / Math.max(route.speed, 0.1);
    routes.push(route);
    const n = kind === 'anchored' ? 1 : r.boats ?? 1;
    for (let j = 0; j < n; j++) {
      const u = hash3(seed, routes.length * 31 + j, 7);
      const period = route.period;
      boats.push({
        id: `${id}#${j}`,
        route,
        kind,
        model: kind === 'anchored' && /container/i.test(r.name) ? 'ship' : BOAT_KINDS[kind].model,
        name: r.name,
        hull: hullOf(r),
        // shuttles: the scheduled slot + an even spread over the cycle; loops: even spacing (+ jitter)
        offset: route.loop ? (route.track.length * (j + 0.3 * u)) / n : route.slot + (period * j) / n, // loops: metres
        phase: u * 100,
        livery: Math.floor(hash3(seed, routes.length, j + 50) * 8),
        // sampler constants (hot path: no keyed lookups / Math.max per call)
        anchored: kind === 'anchored',
        sail: kind === 'sail',
        amp: BOAT_KINDS[kind].bob + 0, // bob amplitude, m
        sizeK: 40 / Math.max(hullOf(r).length, 10), // smaller hulls pitch/roll more
        vRef: kind === 'ship' ? 6 : kind === 'sail' ? 4 : 12, // speed of a full wake, m/s
        // sailboats: night factor at which this one is in port (spread over the dusk band, so the
        // fleet thins out as night falls instead of every hull half-dissolving at once)
        nightOut: SAIL_NIGHT_FROM + (SAIL_NIGHT_TO - SAIL_NIGHT_FROM) * hash3(seed, routes.length * 31 + j, 13),
      });
    }
  }

  // per-call scratch, branded (private hidden classes: see createBoatEnv)
  const prof = { ambBoatProf: 1, t: 0.5, d: 0.5, v: 0.5 };
  const pt = { ambBoatPt: 1, s: 0.5, x: 0.5, z: 0.5, hdg: 0.5 };
  const pc = { ambBoatPt: 1, s: 0.5, x: 0.5, z: 0.5, hdg: 0.5 };
  /** sample()'s complete env (callers may pass a partial one, or none). */
  const sampleEnv = createBoatEnv();

  /**
   * Samples boat b at ambient clock T. Writes: x, y, z, hdg, pitch, roll, speed (m/s, signed along
   * the bow), alpha (0..1), wake (0..1 strength), moving (bool), backing (bool).
   * Convenience form (tests, tools); per-frame code uses sampleAt() with a createBoatEnv() object.
   * @param {object} b boat
   * @param {number} T ambient clock, s
   * @param {object} out
   * @param {{night?:number, windFromDeg?:number}} [env] missing fields: day, wind from 280°
   */
  function sample(b, T, out, env) {
    out.t = T;
    sampleEnv.night = env?.night ?? 0;
    sampleEnv.windFromDeg = env?.windFromDeg ?? 280;
    return sampleAt(b, out, sampleEnv);
  }

  /**
   * Allocation-free form of sample(): reads the clock from `out.t`. `env` must be a complete
   * createBoatEnv() object: its fields are read directly. (`env?.x ?? 280` in this hot sampler
   * typed the value "number or undefined", so V8 boxed every read into a fresh heap number — 16 B
   * per sample, ~4.4 KB per frame at dusk when the sailboats' wakes are sampled.)
   * @param {object} b boat
   * @param {object} out pose; `out.t` = ambient clock, s
   * @param {{night:number, windFromDeg:number}} env
   */
  function sampleAt(b, out, env) {
    const T = out.t;
    const r = b.route;
    let speed = 0;
    let alpha = 1;
    let backing = false;
    let hdg = 0;
    if (b.anchored) {
      out.x = r.x;
      out.z = r.z;
      hdg = r.hdg + 9 * Math.sin((T + b.phase * 40) / 700) + 3 * Math.sin((T + b.phase) / 173);
    } else if (r.loop) {
      pt.s = b.offset + r.speed * T;
      r.track.atS(pt);
      out.x = pt.x;
      out.z = pt.z;
      hdg = pt.hdg;
      speed = r.speed;
    } else {
      let u = (T + b.offset) % r.period;
      if (u < 0) u += r.period;
      // find the leg (≤ 8 legs)
      const legs = r.legs;
      const lastLeg = legs.length - 1;
      let k = 0;
      while (k < lastLeg && legs[k + 1].t0 <= u) k++;
      const l = legs[k];
      const t = u - l.t0;
      let s = l.s0;
      if (l.moves) {
        prof.t = t;
        profileAt(l.prof, prof);
        s = l.s0 + l.sgn * prof.d;
        speed = l.vsgn * prof.v;
        backing = l.back;
      }
      if (l.type === MOVE) {
        // MOVE legs sail their keep-to-starboard lane. A leg that starts (or ends) at a mid-channel
        // turning point blends from the centreline (where the pivot happened) into the lane over
        // l.blend metres, so the hull never jumps sideways at the end of a turn-around.
        pt.s = s;
        l.lane.atS(pt);
        // (Math.abs, not `a > b ? a - b : b - a`: V8's mid tier, Maglev, boxed that ternary's result
        // into a heap number here — 16 B per call, ~4 KB per frame with the wake samples)
        const done = Math.abs(s - l.s0);
        const left = Math.abs(l.s1 - s);
        let w = 1;
        if (done < l.blendIn) {
          const q = done / l.blendIn;
          w = q * q * (3 - 2 * q); // smoothstep (inline)
        }
        if (left < l.blendOut) {
          const q = left / l.blendOut;
          const wo = q * q * (3 - 2 * q);
          if (wo < w) w = wo;
        }
        if (w < 1) {
          pc.s = s;
          r.track.mapFrom(l.lane, pc); // centreline point at the lane point's vertex index
          r.track.atS(pc);
          pt.x = pc.x + (pt.x - pc.x) * w;
          pt.z = pc.z + (pt.z - pc.z) * w;
        }
      } else {
        pt.s = s;
        r.track.atS(pt);
      }
      out.x = pt.x;
      out.z = pt.z;
      hdg = l.dir > 0 ? pt.hdg : pt.hdg + 180;
      if (l.type === PIVOT) {
        // smooth 180° pivot to starboard
        const f = t / l.T;
        hdg += 180 * f * f * (3 - 2 * f);
      }
      if (l.hideIf) {
        // offshore end of a ship route: fade out on arrival, back in before leaving (90 s)
        const rest = l.T - t;
        const q = (t < rest ? t : rest) / 90;
        alpha = q < 1 ? 1 - q : 0;
      }
    }
    if (b.sail) alpha = env.night < b.nightOut ? 1 : 0; // home at its own point of dusk (boats.js fades the change)
    hdg %= 360;
    if (hdg < 0) hdg += 360;
    // sea state: heave, pitch and roll from a few incommensurate sines (+ heel for sailboats)
    const w = b.phase;
    const amp = b.amp;
    const sizeK = b.sizeK;
    out.y = amp * (Math.sin(T * 0.9 + w) * 0.6 + Math.sin(T * 1.7 + w * 2.3) * 0.4);
    // bow-up trim with speed (≤ 2°, sign of the speed); sailboats heel instead
    let trim = speed * 0.08;
    trim = trim > 2 ? 2 : trim < -2 ? -2 : trim;
    out.pitch = amp * 4 * sizeK * Math.sin(T * 0.8 + w * 1.7) + (b.sail ? 0 : trim);
    out.roll = amp * 6 * sizeK * Math.sin(T * 0.63 + w * 0.7);
    out.sail = 0;
    if (b.sail) {
      // heel to leeward and trim the boom with the wind (settings.wind.fromDeg)
      const rel = (((env.windFromDeg - hdg) % 360) + 540) % 360 - 180; // wind relative to the bow, + = from starboard
      const a = Math.abs(rel);
      const lee = rel > 0 ? -1 : 1;
      const power = a < 35 ? a / 35 : 1;
      out.roll += lee * (6 + 12 * Math.sin((a < 110 ? a : 110) * D2R)) * power;
      // boom out to leeward: close-hauled 10°, broad reach 70°
      let boom = (a - 25) * 0.62;
      boom = boom < 8 ? 8 : boom > 80 ? 80 : boom;
      out.sail = lee * boom * D2R;
    }
    const as = Math.abs(speed);
    const wk = as / b.vRef;
    out.hdg = hdg;
    out.speed = speed;
    out.alpha = alpha;
    out.backing = backing;
    out.moving = as > 0.3;
    out.wake = (wk < 1 ? wk : 1) * alpha;
    return out;
  }

  return { routes, boats, sample, sampleAt, createEnv: createBoatEnv, BOAT_KINDS };
}

export { R2D, D2R };
