// Placement helpers: feature lookup with fallbacks, oriented footprint boxes, local frames.
import * as THREE from 'three';
import { lonLatToLocal, PLACES } from '../../../core/geo.js';

/** Minimum-area oriented rectangle of a polygon [[x, z], ...]. */
export function orientedBox(poly) {
  let best = null;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(ang), s = Math.sin(ang);
    let mnu = Infinity, mxu = -Infinity, mnv = Infinity, mxv = -Infinity;
    for (const p of poly) { const u = p[0] * c + p[1] * s, v = -p[0] * s + p[1] * c; mnu = Math.min(mnu, u); mxu = Math.max(mxu, u); mnv = Math.min(mnv, v); mxv = Math.max(mxv, v); }
    const A = (mxu - mnu) * (mxv - mnv);
    if (!best || A < best.A) best = { A, c, s, L: mxu - mnu, W: mxv - mnv, cu: (mxu + mnu) / 2, cv: (mxv + mnv) / 2 };
  }
  const cx = best.cu * best.c - best.cv * best.s, cz = best.cu * best.s + best.cv * best.c;
  return { cx, cz, L: best.L, W: best.W, ux: best.c, uz: best.s };
}

/**
 * Landmark feature from engine.data.landmarks.features[key] with fallback.
 * fb: { place: PLACES key | [x, z], heading (deg of local +a axis), size: [L, W], height }
 * Returns { x, z, ground, height, footprint, ax, az (unit +a), L, W, hasData }.
 */
export function feature(ctx, key, fb = {}) {
  const f = ctx.data?.landmarks?.features?.[key];
  let x, z, fp = null, L = fb.size?.[0] ?? 40, W = fb.size?.[1] ?? 40, ax, az, height = fb.height ?? 50;
  if (f && Number.isFinite(f.x)) {
    x = f.x; z = f.z; fp = f.footprint?.length >= 3 ? f.footprint : null; if (f.height > 0) height = f.height;
    if (fp) { const ob = orientedBox(fp); x = ob.cx; z = ob.cz; L = ob.L; W = ob.W; ax = ob.ux; az = ob.uz; if (L < W && fb.longAxis !== false) { [L, W] = [W, L]; [ax, az] = [-az, ax]; } }
  } else {
    const p = Array.isArray(fb.place) ? { x: fb.place[0], z: fb.place[1] } : PLACES[fb.place] ? lonLatToLocal(PLACES[fb.place].lon, PLACES[fb.place].lat) : { x: 0, z: 0 };
    x = p.x; z = p.z;
  }
  if (ax === undefined || fb.forceHeading) { const r = ((fb.heading ?? 0) * Math.PI) / 180; ax = Math.sin(r); az = -Math.cos(r); }
  if (fb.heading !== undefined && !fb.forceHeading) {
    // snap the data axis to the quadrant closest to the requested heading (keeps the model's front consistent)
    const r = (fb.heading * Math.PI) / 180, hx = Math.sin(r), hz = -Math.cos(r);
    let best = [ax, az], bd = -2;
    for (const [qx, qz] of [[ax, az], [-az, ax], [-ax, -az], [az, -ax]]) { const dd = qx * hx + qz * hz; if (dd > bd) { bd = dd; best = [qx, qz]; } }
    if ((best[0] !== ax || best[1] !== az) && Math.abs(best[0] * ax + best[1] * az) < 0.5) [L, W] = [W, L];
    [ax, az] = best;
  }
  const ground = ctx.H(x, z);
  return { x, z, ground: Number.isFinite(f?.y) && f.y > ground - 20 ? Math.min(f.y, ground) : ground, height, footprint: fp, ax, az, L, W, hasData: !!f, building: f?.building ?? -1 };
}

/** Right-handed local frame (a = +a axis, y up, c = a x up) at (x, y, z). */
export function frameOf(x, y, z, ax, az) {
  return { o: new THREE.Vector3(x, y, z), ex: new THREE.Vector3(ax, 0, az), ey: new THREE.Vector3(0, 1, 0), ez: new THREE.Vector3(-az, 0, ax) };
}

/** Polygon expanded outward by d metres (about its centroid; fine for convex-ish footprints). */
export function expandPoly(poly, d) {
  let cx = 0, cz = 0; for (const p of poly) { cx += p[0]; cz += p[1]; } cx /= poly.length; cz /= poly.length;
  return poly.map(([x, z]) => { const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1; return [x + (dx / l) * d, z + (dz / l) * d]; });
}

/** Rectangle polygon in world coords for a frame (half sizes ha along a, hc along c). */
export function rectWorld(fr, ha, hc) {
  const P = (a, c) => [fr.o.x + fr.ex.x * a + fr.ez.x * c, fr.o.z + fr.ex.z * a + fr.ez.z * c];
  return [P(-ha, -hc), P(ha, -hc), P(ha, hc), P(-ha, hc)];
}
