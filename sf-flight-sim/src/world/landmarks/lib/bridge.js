// Shared helpers for bridge decks built along an arc-length path.
import * as THREE from 'three';

/**
 * Deck frame on a Path: u = path arc length - s0, t = lateral (right of travel, + lateralOffset),
 * y = metres above sea level.
 */
export class DeckFrame {
  constructor(path, { s0 = 0, lateral = 0 } = {}) {
    this.path = path; this.s0 = s0; this.lat = lateral;
    this._p = { x: 0, z: 0 }; this._t = { x: 0, z: 0 };
  }
  W(u, t, y, out = new THREE.Vector3()) {
    const p = this.path.at(this.s0 + u, this._p), d = this.path.tangent(this.s0 + u, this._t), tt = t + this.lat;
    return out.set(p.x - d.z * tt, y, p.z + d.x * tt);
  }
  tangent(u) { const d = this.path.tangent(this.s0 + u, this._t); return new THREE.Vector3(d.x, 0, d.z); }
  right(u) { const d = this.path.tangent(this.s0 + u, this._t); return new THREE.Vector3(-d.z, 0, d.x); }
  /** Right-handed basis (along, up, right) at u as a quaternion. */
  quat(u) {
    const a = this.tangent(u), r = new THREE.Vector3(-a.z, 0, a.x);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, new THREE.Vector3(0, 1, 0), r));
  }
  /** Project a world point: returns u (local). */
  uOf(x, z) { return this.path.project(x, z) - this.s0; }
}

/**
 * Sweep an open cross-section polyline [[t, dy], ...] along u in [ua, ub] (y = yFn(u) + dy).
 * Face normal = along x (profile direction): go -t for up-facing tops, +y on right (+t) faces.
 */
export function sweep(g, F, yFn, ua, ub, profile, { uv = null, step = 8 } = {}) {
  if (ub - ua < 0.05) return;
  const n = Math.max(1, Math.ceil((ub - ua) / step));
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const u = ua + ((ub - ua) * i) / n, y = yFn(u);
    const prof = typeof profile === 'function' ? profile(u) : profile;
    const cur = prof.map(([t, dy]) => ({ p: F.W(u, t, y + dy), t, dy, u }));
    if (prev) {
      for (let k = 0; k + 1 < cur.length; k++) {
        const a0 = prev[k], a1 = prev[k + 1], b0 = cur[k], b1 = cur[k + 1];
        let q;
        if (uv) q = [uv(a0.u, a0.t, a0.dy), uv(b0.u, b0.t, b0.dy), uv(b1.u, b1.t, b1.dy), uv(a1.u, a1.t, a1.dy)];
        else { const w = Math.hypot(a1.t - a0.t, a1.dy - a0.dy); q = [[a0.u, 0], [b0.u, 0], [b0.u, w], [a0.u, w]]; }
        g.quadW(a0.p, b0.p, b1.p, a1.p, q);
      }
    }
    prev = cur;
  }
}

/** Closed box profile (right face up, top leftwards, left face down, bottom rightwards). */
export function boxProfile(tc, hw, y0, y1) { return [[tc + hw, y0], [tc + hw, y1], [tc - hw, y1], [tc - hw, y0], [tc + hw, y0]]; }

/** Instance matrix for a panel template (local a along 0..len, y up, c right) from ua to ub. */
export function panelMatrix(F, yFn, ua, ub, len, tOff = 0) {
  const A = F.W(ua, tOff, yFn(ua)), B = F.W(ub, tOff, yFn(ub));
  const ex = B.clone().sub(A).normalize(), r = F.right((ua + ub) / 2);
  const ey = new THREE.Vector3().crossVectors(r, ex).normalize(), ez = new THREE.Vector3().crossVectors(ex, ey).normalize();
  const m = new THREE.Matrix4().makeBasis(ex, ey, ez); m.setPosition(A);
  const d = A.distanceTo(B); if (Math.abs(d - len) > 0.01) m.scale(new THREE.Vector3(d / len, 1, 1));
  return m;
}

/** Parabolic cable between (0, y0) and (1, y1) with extra sag below the chord at mid (k in 0..1). */
export const parabola = (k, y0, y1, sag) => y0 + (y1 - y0) * k - 4 * sag * k * (1 - k);

/** Fill an InstancedMesh from matrices. */
export function instanced(geo, mat, matrices, name, { cast = true, receive = true } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, matrices.length));
  matrices.forEach((x, i) => m.setMatrixAt(i, x));
  m.count = matrices.length;
  m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere();
  m.name = name; m.castShadow = cast; m.receiveShadow = receive;
  return m;
}

export function meshOf(geo, mat, name, cast = true, receive = true) {
  const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = cast; m.receiveShadow = receive; return m;
}

/** Corridor polygon (for building exclusions) along the frame from ua to ub, half width hw. */
export function corridor(F, ua, ub, hw, step = 25) {
  const L = [], R = [];
  for (let u = ua; u <= ub + 0.01; u += step) { const a = F.W(Math.min(u, ub), -hw, 0), b = F.W(Math.min(u, ub), hw, 0); L.push([a.x, a.z]); R.push([b.x, b.z]); }
  return L.concat(R.reverse());
}

/** Register deck surfaces + deck collider boxes along [ua, ub]. */
export function deckPhysics(ctx, F, yFn, ua, ub, { name, hw, top = 1.2, bottom = -8, tOff = 0, maxLen = 24 }) {
  let uS = ua;
  while (uS < ub - 0.5) {
    let uE = Math.min(ub, uS + maxLen);
    while (uE - uS > 4 && Math.abs(yFn(uE) - yFn(uS)) > 0.35) uE = uS + (uE - uS) / 2;
    const um = (uS + uE) / 2;
    const A = F.W(uS, tOff, yFn(uS)), B = F.W(uE, tOff, yFn(uE));
    const ex = B.clone().sub(A).normalize(), r = F.right(um);
    const ey = new THREE.Vector3().crossVectors(r, ex).normalize(), ez = new THREE.Vector3().crossVectors(ex, ey);
    ctx.colliders.obbFrame(name, A, ex, ey, ez, 0, bottom, -hw - 0.6, A.distanceTo(B), top, hw + 0.6);
    const poly = [F.W(uS, tOff - hw, 0), F.W(uE, tOff - hw, 0), F.W(uE, tOff + hw, 0), F.W(uS, tOff + hw, 0)].map((v) => [v.x, v.z]);
    ctx.addSurface({ name, type: 'deck', polygon: poly, height: yFn(um) + 0.02, friction: 0.8 });
    uS = uE;
  }
}
