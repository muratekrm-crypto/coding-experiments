// Car allocation for the GPU road traffic (pure logic, no three.js — unit tested in Node).
//
// Cars only exist on chains near the camera. Each active chain gets a WINDOW [s0, s0 + W] centred
// on its point nearest to the camera; a car's position is
//     s = s0 + mod(phase + speed · t − s0, W)
// so cars are a pure function of (chain, lane, index, t). Moving the window only moves the cars
// that sit in the part of the window being dropped to the part being added — both ends are ~W/2
// away from the camera, so re-centring is invisible. Same-lane cars share one speed: no overlaps.
// Per-instance attributes (3 × vec4, see roadTraffic.js):
//   iChain = (start texel, sample count, sample step, s0)
//   iCar   = (phase m, speed m/s, lateral offset m, W)
//   iLook  = (type 0 car | 1 truck, colour index + size jitter, end flags (1 fade start, 2 fade end), chain length)
import { hash3 } from './rng.js';
import { CLASS_INFO } from './roadNetwork.js';

/** Activation radius per class (m) and the window half-length it implies. */
export const CLASS_RADIUS = Object.freeze([4500, 3500, 2000]);
const TRUCK_SHARE = [0.1, 0.06, 0.03];

/**
 * @param {{chains: object[]}} net buildRoadNetwork() output
 * @param {{capacity: number, seed?: number}} opt
 */
export function createTrafficAllocator(net, { capacity, seed = 1 }) {
  const chains = net.chains;
  const iChain = new Float32Array(capacity * 4);
  const iCar = new Float32Array(capacity * 4);
  const iLook = new Float32Array(capacity * 4);
  const cand = new Int32Array(chains.length);
  const candD = new Float64Array(chains.length);
  const candS = new Float64Array(chains.length);
  const order = [];
  const state = { count: 0, chains: 0, demand: 0, lastX: NaN, lastZ: NaN, lastDensity: -1, truncated: 0, q: 0, scale: 1 };

  /** Nearest sample (distance, s) of chain c to (x, z), coarse stride then refine. */
  function nearest(c, data, x, z) {
    const stride = Math.max(1, Math.min(16, Math.floor(c.count / 64)));
    let best = Infinity;
    let bi = 0;
    for (let k = 0; k < c.count; k += stride) {
      const o = (c.start + k) * 4;
      const d = (data[o] - x) ** 2 + (data[o + 2] - z) ** 2;
      if (d < best) {
        best = d;
        bi = k;
      }
    }
    const k0 = Math.max(0, bi - stride);
    const k1 = Math.min(c.count - 1, bi + stride);
    for (let k = k0; k <= k1; k++) {
      const o = (c.start + k) * 4;
      const d = (data[o] - x) ** 2 + (data[o + 2] - z) ** 2;
      if (d < best) {
        best = d;
        bi = k;
      }
    }
    candS[0] = bi * c.step;
    return Math.sqrt(best);
  }

  /**
   * Re-allocates the cars around (x, z).
   * @param {Float32Array} data network samples
   * @param {number} x camera x
   * @param {number} z camera z
   * @param {number} density 0..1 (time-of-day activity × user density)
   * @returns {number} number of cars
   */
  function allocate(data, x, z, density) {
    let nc = 0;
    for (let i = 0; i < chains.length; i++) {
      const c = chains[i];
      const R = CLASS_RADIUS[c.cls] ?? 2500;
      if (Math.hypot(c.cx - x, c.cz - z) - c.r > R) continue;
      const d = nearest(c, data, x, z);
      if (d > R) continue;
      cand[nc] = i;
      candD[nc] = d;
      // stash s in a parallel array (nearest() wrote it into candS[0])
      order[nc] = candS[0];
      nc++;
    }
    // nearest chains first (deterministic: distance, then chain index)
    const idx = order.slice(0, nc).map((_, k) => k);
    idx.sort((a, b) => candD[a] - candD[b] || cand[a] - cand[b]);
    // global density scale so every nearby chain gets traffic; quantised in √2 steps with
    // hysteresis so it rarely changes (a change regenerates every car)
    let base = 0;
    for (const k of idx) {
      const c = chains[cand[k]];
      const W = Math.min(c.length, 2 * (CLASS_RADIUS[c.cls] ?? 2500));
      base += W * (CLASS_INFO[c.cls] ?? CLASS_INFO[2]).density * density * c.lanes;
    }
    let q = base > capacity ? Math.ceil(2 * Math.log2(base / capacity)) : 0;
    if (q < state.q && base * 2 ** (-(state.q - 1) / 2) > 0.85 * capacity) q = state.q;
    state.q = q;
    const scale = 2 ** (-q / 2);
    state.scale = scale;
    let n = 0;
    let demand = 0;
    state.truncated = 0;
    for (const k of idx) {
      const ci = cand[k];
      const c = chains[ci];
      const info = CLASS_INFO[c.cls] ?? CLASS_INFO[2];
      const R = CLASS_RADIUS[c.cls] ?? 2500;
      const W = Math.min(c.length, 2 * R);
      let s0 = 0;
      if (W < c.length) s0 = Math.min(c.length - W, Math.max(0, Math.round((order[k] - W / 2) / 50) * 50));
      const fadeFlags = (c.openStart ? 0 : 1) + (c.openEnd ? 0 : 2);
      for (let lane = 0; lane < c.lanes; lane++) {
        const perLane = Math.round(W * info.density * density * scale * (lane === c.lanes - 1 && c.lanes > 2 ? 0.75 : 1));
        demand += perLane;
        const laneOff = c.centred ? (lane - (c.lanes - 1) / 2) * c.laneWidth : (lane + 0.5) * c.laneWidth;
        // right lanes slower; a per-lane jitter so neighbouring lanes overtake each other
        const v = c.speed * (1.06 - 0.05 * (c.centred ? c.lanes - 1 - lane : lane)) * (0.95 + 0.1 * hash3(seed, ci, lane + 100));
        const gap = W / Math.max(perLane, 1);
        for (let j = 0; j < perLane; j++) {
          if (n >= capacity) {
            state.truncated++;
            continue;
          }
          const u = hash3(seed, ci * 8 + lane, j);
          const o = n * 4;
          iChain[o] = c.start;
          iChain[o + 1] = c.count;
          iChain[o + 2] = c.step;
          iChain[o + 3] = s0;
          iCar[o] = (j + 0.5 + 0.55 * (u - 0.5)) * gap;
          iCar[o + 1] = v;
          iCar[o + 2] = laneOff;
          iCar[o + 3] = W;
          const truck = hash3(seed, ci + 7, lane * 1000 + j) < TRUCK_SHARE[c.cls] * (lane === (c.centred ? c.lanes - 1 : 0) ? 2.2 : 0.6) ? 1 : 0;
          iLook[o] = truck;
          iLook[o + 1] = Math.floor(hash3(seed, ci + 13, lane * 1000 + j) * 12) + 0.5 * hash3(seed, ci + 17, j);
          iLook[o + 2] = fadeFlags;
          iLook[o + 3] = c.length;
          n++;
        }
      }
    }
    state.count = n;
    state.chains = nc;
    state.demand = demand;
    state.lastX = x;
    state.lastZ = z;
    state.lastDensity = density;
    return n;
  }

  return { iChain, iCar, iLook, capacity, state, allocate };
}
