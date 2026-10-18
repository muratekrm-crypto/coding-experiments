// Landmark deck coverage (pure, unit-tested): where a landmark bridge model draws a road deck itself
// (ctx.landmarks.bridgePaths lanes: Golden Gate, Bay Bridge incl. the Rincon Hill / Yerba Buena
// approaches, San Mateo, Richmond–San Rafael, Dumbarton), the map's copy of that road is not drawn —
// no ribbon at grade under (or inside) the modelled deck, no duplicate street lights.
//
// A map road sample is covered when it lies within the deck's half width (+ margin) of a lane
// polyline AND runs parallel to it (cross streets passing under a viaduct stay). "Structural" map
// roads — bridges, roads above ground level, freeways and ramps — are the deck's own road whatever
// height the map draws them at (the map has the Yerba Buena / Dumbarton / San Mateo causeways at
// grade); a local street only when it is within `underClear` of the deck height (an alley under an
// elevated approach, or a street on the hill above a tunnel, stays).

/**
 * @param {Record<string, {lanes?: Array<Array<{x:number, y?:number, z:number}>>, lanesPerDirection?:number, laneWidth?:number}>} bridgePaths
 * @param {{margin?:number, cell?:number, minDot?:number, underClear?:number}} [o]
 * @returns {null | {
 *   covered:(x:number, z:number, ux:number, uz:number, y:number, structural:boolean) => boolean,
 *   boxes: number[][], segments:number, signature:string }}
 *   boxes: [minX, minZ, maxX, maxZ] per bridge (tile invalidation); null when there are no lanes
 */
export function buildLaneCoverage(bridgePaths, { margin = 5, cell = 100, minDot = 0.8, underClear = 3 } = {}) {
  const segs = []; // ax, az, ay, bx, bz, by, halfW per segment
  const boxes = [];
  const keys = [];
  for (const [key, bp] of Object.entries(bridgePaths ?? {})) {
    const lanes = bp?.lanes;
    if (!Array.isArray(lanes)) continue;
    const per = Number(bp.lanesPerDirection) > 0 ? Number(bp.lanesPerDirection) : 3;
    const lw = Number(bp.laneWidth) > 0 ? Number(bp.laneWidth) : 3.6;
    const halfW = (per * lw) / 2 + margin;
    let minX = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxZ = -Infinity;
    let n0 = segs.length;
    for (const lane of lanes) {
      if (!Array.isArray(lane)) continue;
      for (let i = 1; i < lane.length; i++) {
        const a = lane[i - 1];
        const b = lane[i];
        if (!a || !b || ![a.x, a.z, b.x, b.z].every(Number.isFinite)) continue;
        if (Math.hypot(b.x - a.x, b.z - a.z) < 0.01) continue;
        segs.push(a.x, a.z, Number.isFinite(a.y) ? a.y : NaN, b.x, b.z, Number.isFinite(b.y) ? b.y : NaN, halfW);
        minX = Math.min(minX, a.x, b.x);
        maxX = Math.max(maxX, a.x, b.x);
        minZ = Math.min(minZ, a.z, b.z);
        maxZ = Math.max(maxZ, a.z, b.z);
      }
    }
    if (segs.length > n0) {
      boxes.push([minX - halfW, minZ - halfW, maxX + halfW, maxZ + halfW]);
      keys.push(`${key}:${(segs.length - n0) / 7}`);
    }
  }
  const nSeg = segs.length / 7;
  if (!nSeg) return null;
  // uniform grid of segment ids (each segment in every cell its expanded bbox touches)
  const grid = new Map();
  const ck = (cx, cz) => cx * 65536 + cz; // |cx|, |cz| < 32768 for the whole map at 100 m cells
  for (let s = 0; s < nSeg; s++) {
    const o = 7 * s;
    const hw = segs[o + 6];
    const cx0 = Math.floor((Math.min(segs[o], segs[o + 3]) - hw) / cell);
    const cx1 = Math.floor((Math.max(segs[o], segs[o + 3]) + hw) / cell);
    const cz0 = Math.floor((Math.min(segs[o + 1], segs[o + 4]) - hw) / cell);
    const cz1 = Math.floor((Math.max(segs[o + 1], segs[o + 4]) + hw) / cell);
    for (let cz = cz0; cz <= cz1; cz++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const k = ck(cx, cz);
        let a = grid.get(k);
        if (!a) grid.set(k, (a = []));
        a.push(s);
      }
    }
  }
  const covered = (x, z, ux, uz, y, structural) => {
    const ids = grid.get(ck(Math.floor(x / cell), Math.floor(z / cell)));
    if (!ids) return false;
    for (let j = 0; j < ids.length; j++) {
      const o = 7 * ids[j];
      const ax = segs[o];
      const az = segs[o + 1];
      const dx = segs[o + 3] - ax;
      const dz = segs[o + 4] - az;
      const L2 = dx * dx + dz * dz;
      const L = Math.sqrt(L2);
      // parallel (either travel direction)
      if (Math.abs(ux * dx + uz * dz) < minDot * L) continue;
      let t = ((x - ax) * dx + (z - az) * dz) / L2;
      if (t < -0.02 || t > 1.02) continue;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const hw = segs[o + 6];
      const ex = ax + dx * t - x;
      const ez = az + dz * t - z;
      if (ex * ex + ez * ez > hw * hw) continue;
      if (!structural) {
        const ay = segs[o + 2];
        const by = segs[o + 5];
        const yl = ay + (by - ay) * t;
        if (Number.isFinite(yl) && Math.abs(yl - y) > underClear) continue;
      }
      return true;
    }
    return false;
  };
  return { covered, boxes, segments: nSeg, signature: keys.sort().join(',') };
}
