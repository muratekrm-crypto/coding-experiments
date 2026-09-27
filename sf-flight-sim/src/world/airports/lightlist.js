// Generates every airfield light of an airport as flat typed arrays (pure JS, unit-tested).
// Layout follows FAA AC 150/5340-30 / AIM 2-1: HIRL edge lights (yellow caution zone, red in displaced
// areas), centerline (red/white last 3000 ft), TDZ barrettes, threshold/end bars, ALSF-2 / MALSF / MALSR
// with sequenced flashers ("rabbit"), PAPI, REIL, taxiway edge (blue) and centerline (green), runway
// guard lights, rotating beacon, obstruction lights and apron floodlights.
import { runwayXZ, inHigherPriorityRunway } from './layout.js';
import { papiBoxAngles } from './papi.js';
import { walkPolyline } from './decode.js';

const FT = 0.3048;

/** Light animation / shading modes (aParams.x). */
export const LIGHT_TYPE = Object.freeze({
  STEADY: 0,
  SEQ_FLASH: 1, // sequenced flasher (params.y = phase 0..1 of the 0.5 s cycle)
  PAPI: 2, // params.y = transition angle (deg)
  BEACON: 3, // rotating beacon (color = beam 1, color2 = beam 2)
  WIGWAG: 4, // runway guard light (params.y = phase 0 / 0.5)
  STROBE: 5, // REIL (synchronised, params.y = phase)
  FLOOD: 6, // apron floodlight head
});

/** Emission modes (aDir.w). */
export const EMIT = Object.freeze({ OMNI: 0, UNI: 1, BI: 2 });

// linear HDR colours
const C = {
  white: [1.0, 0.9, 0.72],
  cool: [0.9, 0.95, 1.0],
  yellow: [1.0, 0.62, 0.12],
  red: [1.0, 0.045, 0.02],
  green: [0.1, 1.0, 0.38],
  blue: [0.05, 0.16, 1.0],
  flood: [1.0, 0.84, 0.62],
  none: [0, 0, 0],
};

/** Growable struct-of-arrays light buffer. */
class LightBuffer {
  constructor() {
    this.n = 0;
    this.cap = 1024;
    this.alloc();
  }
  alloc() {
    const grow = (old, k) => {
      const a = new Float32Array(this.cap * k);
      if (old) a.set(old.subarray(0, Math.min(old.length, a.length)));
      return a;
    };
    this.position = grow(this.position, 3);
    this.color = grow(this.color, 4); // rgb * intensity, a = beam cos
    this.color2 = grow(this.color2, 4); // back colour (bidirectional) / red (PAPI) / 2nd beam (beacon)
    this.dir = grow(this.dir, 4); // emission direction xyz, w = EMIT mode
    this.params = grow(this.params, 4); // type, phase/angle, size (m), day visibility
  }
  /**
   * @param {object} o {x,y,z, color:[r,g,b], i (intensity), color2?, i2?, dir?:[x,y,z], mode, beam (cos),
   *                    type, phase, size, day}
   */
  push(o) {
    if (this.n >= this.cap) {
      this.cap *= 2;
      this.alloc();
    }
    const n = this.n++;
    this.position.set([o.x, o.y, o.z], n * 3);
    const i = o.i ?? 1;
    const c = o.color ?? C.white;
    this.color.set([c[0] * i, c[1] * i, c[2] * i, o.beam ?? -1], n * 4);
    const c2 = o.color2 ?? C.none;
    const i2 = o.i2 ?? i;
    this.color2.set([c2[0] * i2, c2[1] * i2, c2[2] * i2, 0], n * 4);
    const d = o.dir ?? [0, 1, 0];
    const dl = Math.hypot(d[0], d[1], d[2]) || 1;
    this.dir.set([d[0] / dl, d[1] / dl, d[2] / dl, o.mode ?? EMIT.OMNI], n * 4);
    this.params.set([o.type ?? LIGHT_TYPE.STEADY, o.phase ?? 0, o.size ?? 0.6, o.day ?? 0.1], n * 4);
  }
  finish() {
    const n = this.n;
    return {
      count: n,
      position: this.position.slice(0, n * 3),
      color: this.color.slice(0, n * 4),
      color2: this.color2.slice(0, n * 4),
      dir: this.dir.slice(0, n * 4),
      params: this.params.slice(0, n * 4),
      stats: this.stats,
    };
  }
}

/**
 * All lights of one airport layout.
 * @param {ReturnType<import('./layout.js').getLayout>} L
 * @returns {{count:number, position:Float32Array, color:Float32Array, color2:Float32Array, dir:Float32Array,
 *            params:Float32Array, stats:Record<string, number>}}
 */
export function generateLights(L) {
  const B = new LightBuffer();
  const stats = {};
  const count = (k, f) => {
    const n0 = B.n;
    f();
    stats[k] = (stats[k] ?? 0) + B.n - n0;
  };
  const y0 = L.elevation;
  const p = {};

  for (const r of L.runways) {
    const lenM = r.length;
    const W = r.width;
    const dispA = r.a.displacedM;
    const dispB = r.b.displacedM;
    const toA = [-r.dx, 0, -r.dz]; // emission toward end A's approach side
    const skip = (x, z) => inHigherPriorityRunway(L, r, x, z, 0.5);

    // --- HIRL edge lights (bidirectional, colour per direction) ---------------------------------
    count('edge', () => {
      const n = Math.ceil(lenM / 60);
      for (let k = 0; k <= n; k++) {
        const u = (k / n) * lenM;
        const colA = u < dispA - 0.5 ? C.red : u > lenM - 610 ? C.yellow : C.white;
        const colB = u > lenM - dispB + 0.5 ? C.red : u < 610 ? C.yellow : C.white;
        for (const side of [-1, 1]) {
          runwayXZ(r, u, side * (W / 2 + 0.9), p);
          if (skip(p.x, p.z)) continue;
          B.push({
            x: p.x, y: y0 + 0.4, z: p.z, color: colA, color2: colB, i: 2.2, dir: toA, mode: EMIT.BI,
            beam: -0.3, size: 0.9, day: 0.06,
          });
        }
      }
    });

    // --- centerline lights (every 50 ft, 2 ft right of the centerline) --------------------------
    count('centerline', () => {
      const n = Math.floor((lenM - 15) / 15.24);
      const u0 = (lenM - n * 15.24) / 2;
      for (let k = 0; k <= n; k++) {
        const u = u0 + k * 15.24;
        const remA = lenM - u;
        const remB = u;
        const colA = remA < 305 ? C.red : remA < 914 ? (k % 2 ? C.white : C.red) : C.cool;
        const colB = remB < 305 ? C.red : remB < 914 ? (k % 2 ? C.white : C.red) : C.cool;
        runwayXZ(r, u, 0.6, p);
        if (skip(p.x, p.z)) continue;
        B.push({
          x: p.x, y: y0 + 0.06, z: p.z, color: colA, color2: colB, i: 1.7, dir: [toA[0], 0.07, toA[2]],
          mode: EMIT.BI, beam: 0.45, size: 0.55, day: 0.03,
        });
      }
    });

    for (const [end, sgn] of [
      [r.a, 1],
      [r.b, -1],
    ]) {
      const disp = end.displacedM;
      const uThr = sgn > 0 ? disp : lenM - disp; // threshold u
      const uEnd = sgn > 0 ? 0 : lenM; // pavement start u of this end
      const toApp = [-r.dx * sgn, 0, -r.dz * sgn]; // toward this end's approach
      const intoRwy = [r.dx * sgn, 0, r.dz * sgn];
      // s (distance past threshold, landing direction), t (right of landing direction) -> world
      const at = (s, t, out) => runwayXZ(r, uThr + sgn * s, sgn * t, out);

      // --- threshold bar (green toward approach) / end bar (red toward the runway) -------------
      count('threshold', () => {
        const nT = Math.round(W / 3);
        for (let k = 0; k <= nT; k++) {
          const t = -W / 2 + 0.6 + (k / nT) * (W - 1.2);
          at(0, t, p);
          B.push({
            x: p.x, y: y0 + 0.08, z: p.z, color: C.green, i: 2.6, color2: disp > 0 ? C.none : C.red, i2: 2.2,
            dir: [toApp[0], 0.06, toApp[2]], mode: disp > 0 ? EMIT.UNI : EMIT.BI, beam: 0.2, size: 0.7, day: 0.12,
          });
        }
        if (disp > 0) {
          // wing bars outside the pavement edges
          for (const side of [-1, 1]) {
            for (let k = 0; k < 5; k++) {
              at(0, side * (W / 2 + 2 + k * 1.5), p);
              B.push({
                x: p.x, y: y0 + 0.4, z: p.z, color: C.green, i: 2.6, dir: [toApp[0], 0.06, toApp[2]],
                mode: EMIT.UNI, beam: 0.2, size: 0.8, day: 0.12,
              });
            }
          }
          // runway end lights at the pavement start, red toward the runway
          for (let k = 0; k <= nT; k++) {
            const t = -W / 2 + 0.6 + (k / nT) * (W - 1.2);
            runwayXZ(r, uEnd, sgn * t, p);
            B.push({
              x: p.x, y: y0 + 0.08, z: p.z, color: C.red, i: 2.2, dir: [intoRwy[0], 0.05, intoRwy[2]],
              mode: EMIT.UNI, beam: 0.2, size: 0.7, day: 0.08,
            });
          }
        }
      });

      // --- touchdown zone lights -------------------------------------------------------------
      if (end.tdz) {
        count('tdz', () => {
          const sMax = Math.min(914.4, (lenM - disp) / 2);
          for (let s = 30.48; s <= sMax + 0.1; s += 30.48) {
            for (const side of [-1, 1]) {
              for (const t of [11.0, 12.5, 14.0]) {
                at(s, side * t, p);
                B.push({
                  x: p.x, y: y0 + 0.06, z: p.z, color: C.cool, i: 1.9, dir: [toApp[0], 0.08, toApp[2]],
                  mode: EMIT.UNI, beam: 0.55, size: 0.55, day: 0.04,
                });
              }
            }
          }
        });
      }

      // --- approach lighting system ----------------------------------------------------------
      if (end.als) {
        count('als', () => approachLights(L, r, end, at, toApp, B, y0, sgn > 0 ? r.padA : r.padB));
      }

      // --- PAPI ------------------------------------------------------------------------------
      if (end.papi) {
        count('papi', () => {
          const angles = papiBoxAngles(end.papi.angleDeg); // inner -> outer
          const px = end.papi.x;
          const pz = end.papi.z;
          // outward = left of the landing direction: (dir.z, -dir.x)
          const ox = end.dir.z;
          const oz = -end.dir.x;
          angles.forEach((ang, k) => {
            B.push({
              x: px + ox * k * 9, y: y0 + 0.9, z: pz + oz * k * 9, color: [1.0, 0.93, 0.85], i: 6,
              color2: [1.0, 0.0, 0.0], i2: 3.2, dir: [toApp[0], 0.05, toApp[2]], mode: EMIT.UNI, beam: 0.9,
              type: LIGHT_TYPE.PAPI, phase: ang, size: 1.6, day: 0.85,
            });
          });
        });
      }

      // --- REIL ------------------------------------------------------------------------------
      if (end.reil) {
        count('reil', () => {
          for (const side of [-1, 1]) {
            at(0, side * (W / 2 + 12), p);
            B.push({
              x: p.x, y: y0 + 0.8, z: p.z, color: C.cool, i: 30, dir: [toApp[0], 0.1, toApp[2]], mode: EMIT.UNI,
              beam: 0.35, type: LIGHT_TYPE.STROBE, phase: 0, size: 1.2, day: 0.5,
            });
          }
        });
      }
    }
  }

  // --- taxiway edge lights (blue, omni) ---------------------------------------------------------
  count('taxiEdge', () => {
    const seen = new Set();
    const key = (x, z) => `${Math.round(x / 6)},${Math.round(z / 6)}`;
    for (const e of [...L.edges, ...L.apronEdges]) {
      walkPolyline(e, 30, (x, z) => {
        const k = key(x, z);
        if (seen.has(k)) return;
        seen.add(k);
        B.push({ x, y: y0 + 0.35, z, color: C.blue, i: 0.8, mode: EMIT.OMNI, size: 0.5, day: 0.03 });
      });
    }
  });

  // --- taxiway centerline lights (green, named taxiways) ----------------------------------------
  count('taxiCenter', () => {
    for (const c of L.centerlines) {
      if (!c.ref || c.lane) continue;
      walkPolyline(c.pts, 30, (x, z, tx, tz) => {
        B.push({
          x, y: y0 + 0.06, z, color: C.green, color2: C.green, i: 1.2, dir: [tx, 0.1, tz], mode: EMIT.BI,
          beam: 0.25, size: 0.45, day: 0.03,
        });
      }, { ends: false });
    }
  });

  // --- runway guard lights (wig-wag) at holding positions ---------------------------------------
  count('guard', () => {
    for (const h of L.holds) {
      const nx = -h.dz; // right of the direction toward the runway
      const nz = h.dx;
      [-1, 1].forEach((side, k) => {
        B.push({
          x: h.x + nx * side * (h.w / 2 + 1.8), y: y0 + 0.8, z: h.z + nz * side * (h.w / 2 + 1.8),
          color: C.yellow, i: 5, dir: [-h.dx, 0.05, -h.dz], mode: EMIT.UNI, beam: 0.3,
          type: LIGHT_TYPE.WIGWAG, phase: k * 0.5, size: 0.9, day: 0.35,
        });
      });
    }
  });

  // --- beacon + obstruction lights on the control tower -------------------------------------------
  if (L.tower) {
    const t = L.tower;
    count('beacon', () => {
      B.push({
        x: t.x, y: y0 + t.height + 3.2, z: t.z, color: C.cool, i: 22, color2: C.green, i2: 22, mode: EMIT.OMNI,
        type: LIGHT_TYPE.BEACON, size: 2.4, day: 0.0,
      });
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + 0.4;
        B.push({
          x: t.x + Math.cos(a) * (t.cabR + 1.2), y: y0 + t.height + 0.3, z: t.z + Math.sin(a) * (t.cabR + 1.2),
          color: C.red, i: 3, mode: EMIT.OMNI, size: 0.9, day: 0.1,
        });
      }
    });
  }

  // --- apron floodlight masts ---------------------------------------------------------------------
  count('flood', () => {
    for (const [mx, mz] of L.masts) {
      B.push({ x: mx, y: y0 + 25.5, z: mz, color: C.flood, i: 5, mode: EMIT.OMNI, type: LIGHT_TYPE.FLOOD, size: 2.2, day: 0 });
      B.push({ x: mx, y: y0 + 26.8, z: mz, color: C.red, i: 1.5, mode: EMIT.OMNI, size: 0.6, day: 0.05 });
    }
  });

  B.stats = stats;
  return B.finish();
}

/** ALSF-2 / MALSF / MALSR, with sequenced flashers continuing along the real ALS pier (RAIL). */
function approachLights(L, r, end, at, toApp, B, y0, pad) {
  const p = {};
  const beamDir = [toApp[0], 0.1, toApp[2]];
  // stations on the runway / blast pad pavement are semi-flush, the rest stand ~1 m above the
  // threshold elevation (on the Bay piers for SFO 28L/28R/19L and OAK 30)
  const paved = -(end.displacedM + pad) + 0.5;
  const yAt = (s) => (s > paved ? y0 + 0.1 : y0 + 1.0);
  const steady = (s, t, color = C.white, i = 3.0) => {
    at(s, t, p);
    B.push({ x: p.x, y: yAt(s), z: p.z, color, i, dir: beamDir, mode: EMIT.UNI, beam: 0.72, size: 0.9, day: 0.06 });
  };
  const barrette = (s, n = 5, half = 2.1) => {
    for (let k = 0; k < n; k++) steady(s, -half + (k * 2 * half) / (n - 1));
  };
  const flashers = [];
  if (end.als === 'ALSF2') {
    for (let k = 1; k <= 24; k++) {
      const s = -k * 100 * FT;
      barrette(s);
      if (k <= 9) for (const side of [-1, 1]) for (const t of [11.0, 12.5, 14.0]) steady(s, side * t, C.red, 2.2);
      if (k === 5) for (const side of [-1, 1]) for (let q = 0; q < 4; q++) steady(s, side * (3.0 + q * 1.5));
      if (k === 10) for (const side of [-1, 1]) for (let q = 0; q < 8; q++) steady(s, side * (3.0 + q * 1.5));
      if (k >= 10) flashers.push(s);
    }
  } else {
    // MALS: 200 ft stations to 1,400 ft, 1,000 ft roll bar
    for (let k = 1; k <= 7; k++) {
      const s = -k * 200 * FT;
      barrette(s);
      if (k === 5) for (const side of [-1, 1]) for (let q = 0; q < 5; q++) steady(s, side * (3.0 + q * 1.5));
      if (end.als === 'MALSF' && k >= 5) flashers.push(s);
    }
    if (end.als === 'MALSR') for (let k = 8; k <= 12; k++) flashers.push(-k * 200 * FT);
  }
  // continue the flashers to the end of a real ALS pier (RAIL on the long SFO 28L/28R piers)
  const pier = L.piers.find((q) => q.end === end.id);
  if (pier && flashers.length) {
    const reach = -(pier.len + end.displacedM - 8); // s of the pier end
    const step = end.als === 'ALSF2' ? -100 * FT : -200 * FT;
    let s = flashers[flashers.length - 1] + step;
    while (s > reach) {
      flashers.push(s);
      s += step;
    }
  }
  // sequence runs from the outermost flasher toward the threshold, twice per second
  const n = flashers.length;
  flashers.forEach((s, k) => {
    at(s, 0, p);
    B.push({
      x: p.x, y: yAt(s) + (s > paved ? 0.05 : 0.6), z: p.z, color: C.cool, i: 26, dir: beamDir, mode: EMIT.UNI, beam: 0.6,
      type: LIGHT_TYPE.SEQ_FLASH, phase: ((n - 1 - k) / Math.max(n, 1)) * 0.62, size: 1.6, day: 0.5,
    });
  });
}
