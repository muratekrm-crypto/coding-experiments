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
//
// Allocation-free in every V8 tier. allocate() runs every few seconds while the camera travels:
// too rarely to count on it staying optimized (in the real app a deoptimized allocate() ran
// unoptimized for several calls, and unoptimized code boxes every float it computes: up to ~0.5 MB
// of garbage per call). So allocate() itself only handles small integers (indices, counts, integer
// sort keys) and the float work happens in helpers that run hundreds of times per call (nearChain
// per chain, fillChain per window), which V8 optimizes within a call (roads.test.js). Floats
// travel between them through typed arrays, never as arguments or return values (a float passed
// to or returned from a function that is not inlined is boxed). The helpers read only typed
// arrays (the chain records are copied into per-field arrays here): chain OBJECTS of two hidden
// classes (the landmark bridge chains carry an extra key) deoptimized the reader whenever a new
// class reached one of its load sites. warm() feeds every branch up front.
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
  const cand = new Int32Array(NC); // chain index
  const candKey = new Int32Array(NC); // sort key: squared distance to the camera in whole m²
  const candS = new Float64Array(NC); // arc length of the chain's sample nearest to the camera
  const order = new Int32Array(NC);
  // the floats of one allocate() call, shared with its helpers: 0 camera x, 1 camera z,
  // 2 density, 3 density scale, 4 demand of all candidates (cars at scale 1)
  const io = new Float64Array(5);
  const tally = new Int32Array(2); // cars wanted, cars dropped (pool full)
  // per-chain constants, one typed array per field (allocate() never touches the chain objects)
  const cStart = new Int32Array(NC);
  const cCount = new Int32Array(NC);
  const cStep = new Float64Array(NC);
  const cLength = new Float64Array(NC);
  const cLanes = new Int32Array(NC);
  const cLaneW = new Float64Array(NC);
  const cSpeed = new Float64Array(NC);
  const cCentred = new Uint8Array(NC);
  const cFade = new Uint8Array(NC); // end flags: 1 fade at the start, 2 fade at the end
  const cCx = new Float64Array(NC); // bounding circle
  const cCz = new Float64Array(NC);
  const cReach = new Float64Array(NC); // activation radius + bounding radius
  const chainR = new Float64Array(NC); // activation radius
  const chainW = new Float64Array(NC); // window length
  const chainDens = new Float64Array(NC); // cars per metre per lane at full density
  const chainTruck = new Float64Array(NC);
  for (let i = 0; i < NC; i++) {
    const c = chains[i];
    const R = CLASS_RADIUS[c.cls] ?? 2500;
    cStart[i] = c.start;
    cCount[i] = c.count;
    cStep[i] = c.step;
    cLength[i] = c.length;
    cLanes[i] = c.lanes;
    cLaneW[i] = c.laneWidth;
    cSpeed[i] = c.speed;
    cCentred[i] = c.centred ? 1 : 0;
    cFade[i] = (c.openStart ? 0 : 1) + (c.openEnd ? 0 : 2);
    cCx[i] = c.cx;
    cCz[i] = c.cz;
    cReach[i] = R + c.r;
    chainR[i] = R;
    chainW[i] = Math.min(c.length, 2 * R);
    chainDens[i] = (CLASS_INFO[c.cls] ?? CLASS_INFO[2]).density;
    chainTruck[i] = TRUCK_SHARE[c.cls] ?? 0.03;
  }
  // extent of the network (warm-up sweep)
  const bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (let i = 0; i < NC; i++) {
    bounds.minX = Math.min(bounds.minX, cCx[i]);
    bounds.maxX = Math.max(bounds.maxX, cCx[i]);
    bounds.minZ = Math.min(bounds.minZ, cCz[i]);
    bounds.maxZ = Math.max(bounds.maxZ, cCz[i]);
  }
  // per-car random values are a pure function of (chain, lane, index) through this table (no
  // integer hashing per car: Math.imul results are boxed in V8's lower tiers)
  const rand = new Float32Array(RAND_N);
  const rnd = mulberry32(hash3(seed, 4242, 7) * 4294967296);
  for (let i = 0; i < RAND_N; i++) rand[i] = rnd();
  // every numeric field starts as a double (assigned below): a field that changes representation
  // later (small integer → double) deprecates the object's hidden class, and code that optimized on
  // the old one goes back to unoptimized (allocating) code while V8 catches up
  const state = { ambAlloc: 1, count: 0.5, chains: 0.5, demand: 0.5, lastX: 0.5, lastZ: 0.5, lastDensity: 0.5, truncated: 0.5, q: 0.5, scale: 0.5 };
  state.count = 0;
  state.chains = 0;
  state.demand = 0;
  state.lastX = NaN;
  state.lastZ = NaN;
  state.lastDensity = -1;
  state.truncated = 0;
  state.q = 0;
  state.scale = 1;

  /**
   * Re-allocates the cars around (x, z). Allocation-free.
   * @param {Float32Array} data network samples
   * @param {number} x camera x
   * @param {number} z camera z
   * @param {number} density 0..1 (time-of-day activity × user density)
   * @returns {number} number of cars
   */
  function allocate(data, x, z, density) {
    io[0] = x;
    io[1] = z;
    io[2] = density;
    io[4] = 0;
    let nc = 0;
    for (let i = 0; i < NC; i++) nc = nearChain(data, i, nc);
    sortCandidates(nc);
    densityScale();
    tally[0] = 0;
    tally[1] = 0;
    let n = 0;
    for (let a = 0; a < nc; a++) n = fillChain(a, n);
    state.truncated = tally[1];
    state.count = n;
    state.chains = nc;
    state.demand = tally[0];
    state.lastX = x;
    state.lastZ = z;
    state.lastDensity = density;
    return n;
  }

  /**
   * Chain i becomes candidate `nc` when its nearest sample lies within its activation radius (its
   * demand is added to io[4]).
   * @returns {number} the new candidate count
   */
  function nearChain(data, i, nc) {
    const x = io[0];
    const z = io[1];
    const dx = cCx[i] - x;
    const dz = cCz[i] - z;
    const reach = cReach[i];
    if (dx * dx + dz * dz > reach * reach) return nc;
    // nearest sample: coarse stride, then refine around the best one. (best, a squared distance:
    // a literal seed, not Infinity, and never passed to Math.sqrt — in V8's mid tier, Maglev,
    // either kept this loop variable tagged and boxed every improvement)
    const start = cStart[i];
    const count = cCount[i];
    let stride = (count / 64) | 0;
    stride = stride < 1 ? 1 : stride > 16 ? 16 : stride;
    let best = 1e30;
    let bi = 0;
    for (let k = 0; k < count; k += stride) {
      const o = (start + k) * 4;
      const ex = data[o] - x;
      const ez = data[o + 2] - z;
      const d = ex * ex + ez * ez;
      if (d < best) {
        best = d;
        bi = k;
      }
    }
    const k0 = bi > stride ? bi - stride : 0;
    const k1 = bi + stride < count - 1 ? bi + stride : count - 1;
    for (let k = k0; k <= k1; k++) {
      const o = (start + k) * 4;
      const ex = data[o] - x;
      const ez = data[o + 2] - z;
      const d = ex * ex + ez * ez;
      if (d < best) {
        best = d;
        bi = k;
      }
    }
    const R = chainR[i];
    if (best > R * R) return nc;
    cand[nc] = i;
    candKey[nc] = best | 0; // whole m² (R² < 2^31): sorting compares small integers only
    candS[nc] = bi * cStep[i];
    order[nc] = nc;
    io[4] += chainW[i] * chainDens[i] * io[2] * cLanes[i];
    return nc + 1;
  }

  /** Nearest chains first (deterministic: distance, then chain index) — insertion sort in place. */
  function sortCandidates(nc) {
    for (let a = 1; a < nc; a++) {
      const k = order[a];
      const dk = candKey[k];
      const ck = cand[k];
      let b = a - 1;
      while (b >= 0) {
        const kb = order[b];
        const db = candKey[kb];
        if (db < dk || (db === dk && cand[kb] < ck)) break;
        order[b + 1] = kb;
        b--;
      }
      order[b + 1] = k;
    }
  }

  /**
   * Global density scale so every nearby chain gets traffic: quantised in √2 steps with hysteresis
   * so it rarely changes (a change regenerates every car). Sets state.q, state.scale and io[3].
   */
  function densityScale() {
    const base = io[4];
    let q = base > capacity ? Math.ceil(2 * Math.log2(base / capacity)) : 0;
    if (q < state.q && base * 2 ** (-(state.q - 1) / 2) > 0.85 * capacity) q = state.q;
    state.q = q;
    const scale = 2 ** (-q / 2);
    state.scale = scale;
    io[3] = scale;
  }

  /**
   * Writes the cars of the a-th nearest candidate's window from instance n on (cars beyond the
   * pool capacity are dropped and counted). Adds to tally.
   * @returns {number} the new instance count
   */
  function fillChain(a, n) {
    const k = order[a];
    const ci = cand[k];
    const W = chainW[ci];
    const len = cLength[ci];
    const dens = chainDens[ci] * io[2] * io[3];
    let s0 = 0;
    if (W < len) {
      // a 50 m grid; int32 (Math.round returns -0 for inputs in [-0.5, 0): an optimized `* 50`
      // compiled for small integers would deoptimize on it)
      s0 = (Math.round((candS[k] - W / 2) / 50) | 0) * 50;
      const top = len - W;
      s0 = s0 < 0 ? 0 : s0 > top ? top : s0;
    }
    const fadeFlags = cFade[ci];
    const lanes = cLanes[ci];
    const centred = cCentred[ci] === 1;
    const laneW = cLaneW[ci];
    const speed = cSpeed[ci];
    const start = cStart[ci];
    const count = cCount[ci];
    const step = cStep[ci];
    const truck = chainTruck[ci];
    let demand = 0;
    let dropped = 0;
    for (let lane = 0; lane < lanes; lane++) {
      const perLane = Math.round(W * dens * (lane === lanes - 1 && lanes > 2 ? 0.75 : 1)) | 0;
      demand += perLane;
      const laneOff = centred ? (lane - (lanes - 1) * 0.5) * laneW : (lane + 0.5) * laneW;
      // right lanes slower; a per-lane jitter so neighbouring lanes overtake each other
      const v = speed * (1.06 - 0.05 * (centred ? lanes - 1 - lane : lane)) * (0.95 + 0.1 * rand[(ci * 131 + lane * 977) & (RAND_N - 1)]);
      const gap = W / (perLane > 1 ? perLane : 1);
      const truckP = truck * (lane === (centred ? lanes - 1 : 0) ? 2.2 : 0.6);
      const r0 = ci * 389 + lane * 1543;
      // cars beyond the pool capacity are dropped (counted; no per-car branch)
      const room = capacity - n;
      const m = perLane < room ? perLane : room;
      dropped += perLane - m;
      for (let j = 0; j < m; j++) {
        const r = (r0 + j * 3823) & (RAND_N - 1);
        const o = n * 4;
        iChain[o] = start;
        iChain[o + 1] = count;
        iChain[o + 2] = step;
        iChain[o + 3] = s0;
        iCar[o] = (j + 0.5 + 0.55 * (rand[r] - 0.5)) * gap;
        iCar[o + 1] = v;
        iCar[o + 2] = laneOff;
        iCar[o + 3] = W;
        iLook[o] = rand[(r + 1013) & (RAND_N - 1)] < truckP ? 1 : 0;
        iLook[o + 1] = ((rand[(r + 2029) & (RAND_N - 1)] * 12) | 0) + 0.5 * rand[(r + 3037) & (RAND_N - 1)];
        iLook[o + 2] = fadeFlags;
        iLook[o + 3] = len;
        n++;
      }
    }
    tally[0] += demand;
    tally[1] += dropped;
    return n;
  }

  /**
   * JIT warm-up: allocate() for camera positions `from` … `from + n − 1` of a fixed low-discrepancy
   * sweep over the network (busy freeways, bridges, empty water — position 0 lies far outside —,
   * full and low density), so every branch has type feedback and V8 optimizes the function before
   * the traffic goes live. The density hysteresis state is restored afterwards; the instance arrays
   * hold the last warm-up result, so the caller allocates for the real camera position next.
   * @param {Float32Array} data network samples
   * @param {number} from first sweep position
   * @param {number} n calls
   */
  function warm(data, from, n) {
    if (!NC) return;
    const q0 = state.q;
    for (let k = from; k < from + n; k++) {
      const u = (k * 0.6180339887) % 1;
      const v = (k * 0.7548776662) % 1;
      const x = k === 0 ? bounds.minX - 1e5 : bounds.minX + (bounds.maxX - bounds.minX) * u;
      const z = k === 0 ? bounds.minZ - 1e5 : bounds.minZ + (bounds.maxZ - bounds.minZ) * v;
      allocate(data, x, z, k % 3 === 2 ? 0.2 : 1);
    }
    state.q = q0;
    state.scale = 2 ** (-q0 / 2);
    state.lastX = NaN;
    state.lastZ = NaN;
    state.lastDensity = -1;
  }

  return { iChain, iCar, iLook, capacity, state, allocate, warm };
}
