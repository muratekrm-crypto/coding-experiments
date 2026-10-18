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
import { hash3, mulberry32 } from './rng.js';
import { CLASS_INFO } from './roadNetwork.js';

/** Activation radius per class (m) and the window half-length it implies. */
export const CLASS_RADIUS = Object.freeze([4500, 3500, 2000]);
const TRUCK_SHARE = [0.1, 0.06, 0.03];

/** Size of the random table (power of two) behind every per-car random value. */
const RAND_N = 4096;

/**
 * @param {{chains: object[]}} net buildRoadNetwork() output
 * @param {{capacity: number, seed?: number}} opt
 */
export function createTrafficAllocator(net, { capacity, seed = 1 }) {
  const chains = net.chains;
  const NC = chains.length;
  const iChain = new Float32Array(capacity * 4);
  const iCar = new Float32Array(capacity * 4);
  const iLook = new Float32Array(capacity * 4);
  // candidates (scratch, reused: allocate() runs every ~300 m of camera travel and must not churn)
  const cand = new Int32Array(NC);
  const candD = new Float64Array(NC);
  const candS = new Float64Array(NC);
  const order = new Int32Array(NC);
  // per-chain constants
  const chainR = new Float64Array(NC); // activation radius
  const chainW = new Float64Array(NC); // window length
  const chainDens = new Float64Array(NC); // cars per metre per lane at full density
  const chainTruck = new Float64Array(NC);
  for (let i = 0; i < NC; i++) {
    const c = chains[i];
    const R = CLASS_RADIUS[c.cls] ?? 2500;
    chainR[i] = R;
    chainW[i] = Math.min(c.length, 2 * R);
    chainDens[i] = (CLASS_INFO[c.cls] ?? CLASS_INFO[2]).density;
    chainTruck[i] = TRUCK_SHARE[c.cls] ?? 0.03;
  }
  // per-car random values are a pure function of (chain, lane, index) through this table (no
  // integer hashing per car: Math.imul results are boxed in V8's lower tiers)
  const rand = new Float32Array(RAND_N);
  const rnd = mulberry32(hash3(seed, 4242, 7) * 4294967296);
  for (let i = 0; i < RAND_N; i++) rand[i] = rnd();
  const state = { ambAlloc: 1, count: 0, chains: 0, demand: 0, lastX: NaN, lastZ: NaN, lastDensity: -1, truncated: 0, q: 0, scale: 1 };
  /** nearest() result: squared distance and arc length (floats travel through fields, not returns). */
  const near = { ambNear: 1, d2: 0.5, s: 0.5 }; // brand: private hidden class (boatTraffic.js createBoatEnv)

  /** Nearest sample of chain c to (x, z), coarse stride then refine → near.d2 (squared), near.s. */
  function nearest(c, data, x, z) {
    const count = c.count;
    let stride = (count / 64) | 0;
    stride = stride < 1 ? 1 : stride > 16 ? 16 : stride;
    // (best: a literal seed, not Infinity, and only stored below — no Math.sqrt on it here: in V8's
    // mid tier, Maglev, either kept this loop variable tagged and boxed every improvement)
    let best = 1e30;
    let bi = 0;
    for (let k = 0; k < count; k += stride) {
      const o = (c.start + k) * 4;
      const dx = data[o] - x;
      const dz = data[o + 2] - z;
      const d = dx * dx + dz * dz;
      if (d < best) {
        best = d;
        bi = k;
      }
    }
    const k0 = bi > stride ? bi - stride : 0;
    const k1 = bi + stride < count - 1 ? bi + stride : count - 1;
    for (let k = k0; k <= k1; k++) {
      const o = (c.start + k) * 4;
      const dx = data[o] - x;
      const dz = data[o + 2] - z;
      const d = dx * dx + dz * dz;
      if (d < best) {
        best = d;
        bi = k;
      }
    }
    near.s = bi * c.step;
    near.d2 = best;
  }

  /**
   * Re-allocates the cars around (x, z). Allocation-free.
   * @param {Float32Array} data network samples
   * @param {number} x camera x
   * @param {number} z camera z
   * @param {number} density 0..1 (time-of-day activity × user density)
   * @returns {number} number of cars
   */
  function allocate(data, x, z, density) {
    let nc = 0;
    for (let i = 0; i < NC; i++) {
      const c = chains[i];
      const R = chainR[i];
      const dx = c.cx - x;
      const dz = c.cz - z;
      const reach = R + c.r;
      if (dx * dx + dz * dz > reach * reach) continue;
      nearest(c, data, x, z);
      const nd = Math.sqrt(near.d2);
      if (nd > R) continue;
      cand[nc] = i;
      candD[nc] = nd;
      candS[nc] = near.s;
      order[nc] = nc;
      nc++;
    }
    // nearest chains first (deterministic: distance, then chain index) — insertion sort in place
    for (let a = 1; a < nc; a++) {
      const k = order[a];
      const dk = candD[k];
      const ck = cand[k];
      let b = a - 1;
      while (b >= 0) {
        const kb = order[b];
        const db = candD[kb];
        if (db < dk || (db === dk && cand[kb] < ck)) break;
        order[b + 1] = kb;
        b--;
      }
      order[b + 1] = k;
    }
    // global density scale so every nearby chain gets traffic; quantised in √2 steps with
    // hysteresis so it rarely changes (a change regenerates every car)
    let base = 0;
    for (let a = 0; a < nc; a++) {
      const ci = cand[order[a]];
      base += chainW[ci] * chainDens[ci] * density * chains[ci].lanes;
    }
    let q = base > capacity ? Math.ceil(2 * Math.log2(base / capacity)) : 0;
    if (q < state.q && base * 2 ** (-(state.q - 1) / 2) > 0.85 * capacity) q = state.q;
    state.q = q;
    const scale = 2 ** (-q / 2);
    state.scale = scale;
    let n = 0;
    let demand = 0;
    state.truncated = 0;
    for (let a = 0; a < nc; a++) {
      const k = order[a];
      const ci = cand[k];
      const c = chains[ci];
      const W = chainW[ci];
      const dens = chainDens[ci] * density * scale;
      let s0 = 0;
      if (W < c.length) {
        s0 = Math.round((candS[k] - W / 2) / 50) * 50;
        const top = c.length - W;
        s0 = s0 < 0 ? 0 : s0 > top ? top : s0;
      }
      const fadeFlags = (c.openStart ? 0 : 1) + (c.openEnd ? 0 : 2);
      const lanes = c.lanes;
      for (let lane = 0; lane < lanes; lane++) {
        const perLane = Math.round(W * dens * (lane === lanes - 1 && lanes > 2 ? 0.75 : 1));
        demand += perLane;
        const laneOff = c.centred ? (lane - (lanes - 1) / 2) * c.laneWidth : (lane + 0.5) * c.laneWidth;
        // right lanes slower; a per-lane jitter so neighbouring lanes overtake each other
        const v = c.speed * (1.06 - 0.05 * (c.centred ? lanes - 1 - lane : lane)) * (0.95 + 0.1 * rand[(ci * 131 + lane * 977) & (RAND_N - 1)]);
        const gap = W / (perLane > 1 ? perLane : 1);
        const truckP = chainTruck[ci] * (lane === (c.centred ? lanes - 1 : 0) ? 2.2 : 0.6);
        const r0 = ci * 389 + lane * 1543;
        for (let j = 0; j < perLane; j++) {
          if (n >= capacity) {
            state.truncated++;
            continue;
          }
          const r = (r0 + j * 3823) & (RAND_N - 1);
          const o = n * 4;
          iChain[o] = c.start;
          iChain[o + 1] = c.count;
          iChain[o + 2] = c.step;
          iChain[o + 3] = s0;
          iCar[o] = (j + 0.5 + 0.55 * (rand[r] - 0.5)) * gap;
          iCar[o + 1] = v;
          iCar[o + 2] = laneOff;
          iCar[o + 3] = W;
          iLook[o] = rand[(r + 1013) & (RAND_N - 1)] < truckP ? 1 : 0;
          iLook[o + 1] = Math.floor(rand[(r + 2029) & (RAND_N - 1)] * 12) + 0.5 * rand[(r + 3037) & (RAND_N - 1)];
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
