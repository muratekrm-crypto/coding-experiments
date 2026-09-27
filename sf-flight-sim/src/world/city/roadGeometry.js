// Road ribbon generation (pure, unit-tested): polylines → terrain-draped triangle strips.
//
// Each polyline is resampled (≤ maxSeg), offset left/right with mitred joins, and every edge
// vertex takes the terrain height UNDER ITSELF (+ a small class lift), so ribbons follow the
// cross-slope of SF's hills instead of cutting into them.
//
// Vertex attributes: position (Float32 ×3), normal (Int8 ×4, normalized), aRoad (Float32 ×4):
//   [u across (-1 … +1), v along (m from the polyline start), width (m), class * 16 + lanes]

/** Internal road classes. */
export const RC = Object.freeze({
  MOTORWAY: 0,
  TRUNK: 1,
  PRIMARY: 2,
  SECONDARY: 3,
  TERTIARY: 4,
  RESIDENTIAL: 5,
  SERVICE: 6,
  OTHER: 7, // unclassified, living street
  PATH: 8, // footway, cycleway, track, steps… (not drawn)
});

/** Is the class drawn at long range ("major") or only near the camera ("minor")? */
export const isMajor = (c) => c <= RC.SECONDARY;

/** Height above the terrain (m) — bigger roads on top where ribbons overlap. */
export const LIFT = [0.5, 0.46, 0.42, 0.38, 0.34, 0.3, 0.26, 0.28, 0.2];

/** Carriageway width (m) of a road. */
export function roadWidth(cls, lanes, isLink) {
  if (isLink) return cls <= RC.TRUNK ? 7 : 6.5;
  switch (cls) {
    case RC.MOTORWAY:
      return (lanes > 0 ? Math.min(lanes, 6) : 3) * 3.7 + 3.2;
    case RC.TRUNK:
      return (lanes > 0 ? Math.min(lanes, 6) : 2) * 3.6 + 2.4;
    case RC.PRIMARY:
      return lanes > 0 ? Math.min(lanes * 3.4 + 3, 26) : 15;
    case RC.SECONDARY:
      return lanes > 0 ? Math.min(lanes * 3.3 + 2.5, 22) : 12.5;
    case RC.TERTIARY:
      return 11;
    case RC.RESIDENTIAL:
      return 9.5;
    case RC.SERVICE:
      return 5;
    case RC.OTHER:
      return 8;
    default:
      return 3;
  }
}

class Growable {
  constructor(v = 1024, i = 2048) {
    this.pos = new Float32Array(v * 3);
    this.nrm = new Int8Array(v * 4);
    this.road = new Float32Array(v * 4);
    this.index = new Uint32Array(i);
    this.nv = 0;
    this.ni = 0;
  }
  reserve(v, i) {
    if (this.nv + v > this.pos.length / 3) {
      const cap = Math.max((this.pos.length / 3) * 2, this.nv + v);
      const g = (a, k) => {
        const b = new a.constructor(cap * k);
        b.set(a.subarray(0, this.nv * k));
        return b;
      };
      this.pos = g(this.pos, 3);
      this.nrm = g(this.nrm, 4);
      this.road = g(this.road, 4);
    }
    if (this.ni + i > this.index.length) {
      const b = new Uint32Array(Math.max(this.index.length * 2, this.ni + i));
      b.set(this.index.subarray(0, this.ni));
      this.index = b;
    }
  }
}

const NRM = { x: 0, y: 1, z: 0 };
// scratch: kept points (x, z, v) and the dense profile (x, z, v, hl, hc, hr, corner)
let PX = new Float64Array(1024);
let PZ = new Float64Array(1024);
let PV = new Float64Array(1024);
let DX = new Float64Array(4096);
let DZ = new Float64Array(4096);
let DV = new Float64Array(4096);
let DH = new Float64Array(4096 * 3);
let DK = new Uint8Array(4096);
let DP = new Uint8Array(4096); // dense sample lies on skip ground (airport pavement)
let PK = new Uint8Array(1024); // kept point lies on skip ground
let STACK = new Int32Array(8192);

function ensureKept(n) {
  if (PX.length >= n) return;
  const c = Math.max(n, PX.length * 2);
  PX = new Float64Array(c);
  PZ = new Float64Array(c);
  PV = new Float64Array(c);
  PK = new Uint8Array(c);
}
function ensureDense(n) {
  if (DX.length >= n) return;
  const c = Math.max(n, DX.length * 2);
  DX = new Float64Array(c);
  DZ = new Float64Array(c);
  DV = new Float64Array(c);
  DH = new Float64Array(c * 3);
  DK = new Uint8Array(c);
  DP = new Uint8Array(c);
  STACK = new Int32Array(c * 2);
}

/**
 * Creates an incremental ribbon builder (feed polylines one by one, then finish()).
 * @param {object} o
 * @param {(x:number, z:number)=>number} o.heightAt terrain height
 * @param {(x:number, z:number, out:object)=>object} [o.normalAt] terrain normal (unit)
 * @param {(x:number, z:number)=>number} [o.spacingAt] terrain data spacing (m) — dense sampling step
 * @param {(x:number, z:number)=>boolean} [o.skipAt] true where no road may be drawn (airport
 *   pavement: runways, taxiways, aprons) — the ribbon breaks there
 * @param {number} [o.originX=0] @param {number} [o.originZ=0] positions are relative to this
 */
export function createRibbonBuilder({ heightAt, normalAt = null, spacingAt = null, skipAt = null, originX = 0, originZ = 0 }) {
  const G = new Growable();
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  function vertex(x, y, z, u, v, width, packed) {
    const k = G.nv++;
    const px = x - originX;
    const pz = z - originZ;
    G.pos[3 * k] = px;
    G.pos[3 * k + 1] = y;
    G.pos[3 * k + 2] = pz;
    if (normalAt) {
      normalAt(x, z, NRM);
      G.nrm[4 * k] = Math.round(NRM.x * 127);
      G.nrm[4 * k + 1] = Math.round(NRM.y * 127);
      G.nrm[4 * k + 2] = Math.round(NRM.z * 127);
    } else {
      G.nrm[4 * k + 1] = 127;
    }
    G.road[4 * k] = u;
    G.road[4 * k + 1] = v;
    G.road[4 * k + 2] = width;
    G.road[4 * k + 3] = packed;
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (pz < minZ) minZ = pz;
    if (pz > maxZ) maxZ = pz;
  }

  /**
   * Resamples a polyline adaptively: dense samples every terrain spacing, then only the samples
   * needed to follow the terrain (left edge, centre and right edge jointly) within `tol` metres
   * are kept (Douglas-Peucker per original segment; original vertices always stay).
   * Fills PX/PZ/PV; returns the kept point count.
   */
  function resample(xs, zs, start, length, hw, maxSeg, tol) {
    // dense profile
    let n = 0;
    let v = 0;
    ensureDense(64);
    for (let k = start; k < start + length; k++) {
      const x = xs[k];
      const z = zs[k];
      if (k > start) {
        const ax = DX[n - 1];
        const az = DZ[n - 1];
        const dx = x - ax;
        const dz = z - az;
        const L = Math.hypot(dx, dz);
        if (L < 0.3) continue;
        const step = Math.min(maxSeg, spacingAt ? Math.max(spacingAt(ax, az), 5) : 7.5);
        const m = Math.max(1, Math.ceil(L / step));
        ensureDense(n + m + 2);
        const nx = -dz / L;
        const nz = dx / L;
        // the previous corner's edge heights use this segment's normal too
        if (n === 1 || DK[n - 1] === 1) {
          DH[3 * (n - 1)] = heightAt(ax + nx * hw, az + nz * hw);
          DH[3 * (n - 1) + 2] = heightAt(ax - nx * hw, az - nz * hw);
        }
        for (let q = 1; q <= m; q++) {
          const t = q / m;
          const px = ax + dx * t;
          const pz = az + dz * t;
          DX[n] = px;
          DZ[n] = pz;
          DV[n] = v + L * t;
          DH[3 * n] = heightAt(px + nx * hw, pz + nz * hw);
          DH[3 * n + 1] = heightAt(px, pz);
          DH[3 * n + 2] = heightAt(px - nx * hw, pz - nz * hw);
          DK[n] = q === m ? 1 : 0;
          DP[n] = skipAt && skipAt(px, pz) ? 1 : 0;
          // pavement boundaries must survive the simplification
          if (DP[n] !== DP[n - 1]) DK[n] = DK[n - 1] = 1;
          n++;
        }
        v += L;
      } else {
        DX[0] = x;
        DZ[0] = z;
        DV[0] = 0;
        DH[1] = heightAt(x, z);
        DH[0] = DH[2] = DH[1];
        DK[0] = 1;
        DP[0] = skipAt && skipAt(x, z) ? 1 : 0;
        n = 1;
      }
    }
    if (n < 2) return n;
    // Douglas-Peucker between consecutive corners on the (v, h) profiles
    const keep = DK; // corners already 1; interior samples get 2 when kept
    let a = 0;
    for (let b = 1; b < n; b++) {
      if (DK[b] !== 1) continue;
      let sp = 0;
      STACK[sp++] = a;
      STACK[sp++] = b;
      while (sp) {
        const j1 = STACK[--sp];
        const j0 = STACK[--sp];
        if (j1 - j0 < 2) continue;
        const v0 = DV[j0];
        const dv = DV[j1] - v0 || 1;
        let worst = -1;
        let werr = tol;
        for (let j = j0 + 1; j < j1; j++) {
          const t = (DV[j] - v0) / dv;
          for (let c = 0; c < 3; c++) {
            const e = Math.abs(DH[3 * j + c] - (DH[3 * j0 + c] + (DH[3 * j1 + c] - DH[3 * j0 + c]) * t));
            if (e > werr) {
              werr = e;
              worst = j;
            }
          }
        }
        if (worst > 0) {
          keep[worst] = 2;
          STACK[sp++] = j0;
          STACK[sp++] = worst;
          STACK[sp++] = worst;
          STACK[sp++] = j1;
        }
      }
      a = b;
    }
    ensureKept(n);
    let k = 0;
    for (let j = 0; j < n; j++) {
      if (!keep[j]) continue;
      PX[k] = DX[j];
      PZ[k] = DZ[j];
      PV[k] = DV[j];
      PK[k] = DP[j];
      k++;
    }
    return k;
  }

  /**
   * Adds one polyline (flat xs/zs arrays addressed by start/length).
   * @returns {number} vertices added (0 when degenerate or rejected)
   */
  function add(xs, zs, start, length, { width, cls, lanes = 0, lift = LIFT[cls] ?? 0.3, maxSeg = 60, tol = 0.25, skipBelow = -2 }) {
    const hw = width / 2;
    const n = resample(xs, zs, start, length, hw, maxSeg, tol);
    if (n < 2) return 0;
    const packed = cls * 16 + Math.min(Math.max(lanes | 0, 0), 15);
    G.reserve(2 * n, 6 * (n - 1));
    const first = G.nv;
    let emitted = 0;
    let prevOk = false;
    for (let i = 0; i < n; i++) {
      // tangent from neighbours, mitre at joins
      let tx0 = 0;
      let tz0 = 0;
      let tx1 = 0;
      let tz1 = 0;
      if (i > 0) {
        const l = Math.hypot(PX[i] - PX[i - 1], PZ[i] - PZ[i - 1]) || 1;
        tx0 = (PX[i] - PX[i - 1]) / l;
        tz0 = (PZ[i] - PZ[i - 1]) / l;
      }
      if (i < n - 1) {
        const l = Math.hypot(PX[i + 1] - PX[i], PZ[i + 1] - PZ[i]) || 1;
        tx1 = (PX[i + 1] - PX[i]) / l;
        tz1 = (PZ[i + 1] - PZ[i]) / l;
      }
      if (i === 0) {
        tx0 = tx1;
        tz0 = tz1;
      }
      if (i === n - 1) {
        tx1 = tx0;
        tz1 = tz0;
      }
      // perpendiculars (−tz, tx); average for the mitre
      let nx = -(tz0 + tz1);
      let nz = tx0 + tx1;
      let nl = Math.hypot(nx, nz);
      if (nl < 1e-6) {
        nx = -tz1;
        nz = tx1;
        nl = 1;
      }
      nx /= nl;
      nz /= nl;
      const cosH = nx * -tz1 + nz * tx1;
      const miter = 1 / Math.max(cosH, 0.45);
      const ox = nx * hw * miter;
      const oz = nz * hw * miter;
      const lxp = PX[i] + ox;
      const lzp = PZ[i] + oz;
      const rxp = PX[i] - ox;
      const rzp = PZ[i] - oz;
      const hc = heightAt(PX[i], PZ[i]);
      const ok = hc > skipBelow && !PK[i];
      const hl = Math.max(heightAt(lxp, lzp), hc - 1.5) + lift;
      const hr = Math.max(heightAt(rxp, rzp), hc - 1.5) + lift;
      vertex(lxp, hl, lzp, 1, PV[i], width, packed);
      vertex(rxp, hr, rzp, -1, PV[i], width, packed);
      if (i > 0 && ok && prevOk) {
        // faces +y (see header): (L_i-1, L_i, R_i-1), (R_i-1, L_i, R_i)
        const a = first + 2 * (i - 1);
        const b = first + 2 * i;
        G.index[G.ni++] = a;
        G.index[G.ni++] = b;
        G.index[G.ni++] = a + 1;
        G.index[G.ni++] = a + 1;
        G.index[G.ni++] = b;
        G.index[G.ni++] = b + 1;
        emitted++;
      }
      prevOk = ok;
    }
    if (!emitted) {
      G.nv = first; // nothing drawable: roll back
      return 0;
    }
    return 2 * n;
  }

  function finish() {
    if (!G.ni) return null;
    const nv = G.nv;
    return {
      position: G.pos.slice(0, nv * 3),
      normal: G.nrm.slice(0, nv * 4),
      road: G.road.slice(0, nv * 4),
      index: nv <= 65535 ? Uint16Array.from(G.index.subarray(0, G.ni)) : G.index.slice(0, G.ni),
      vertexCount: nv,
      triangleCount: G.ni / 3,
      bounds: { minX, maxX, minY, maxY, minZ, maxZ },
    };
  }

  return {
    add,
    finish,
    get vertexCount() {
      return G.nv;
    },
  };
}
