// PhysicsWorld: fixed-step accumulator (1/480 s), slipstream (drafting), wall + car-car collisions.
// Car-car broadphase uses the cars sorted by track distance s, so only neighbours are tested (scales to 40+ cars).
import { clamp, smoothstep } from './math.js';

const _c = { depth: 0, nx: 0, nz: 0, s: 0, n: 0, wall: null };
const _va = { x: 0, y: 0, z: 0 }, _vb = { x: 0, y: 0, z: 0 }, _smp = {};

export class PhysicsWorld {
  constructor(track, opts = {}) {
    this.track = track;
    this.vehicles = [];
    this.fixedDt = opts.fixedDt || 1 / 480;
    this.maxStepsPerCall = opts.maxStepsPerCall || 40;   // cap (spiral-of-death guard): ~1/12 s per call
    this.acc = 0;
    this.time = 0;
    this.drafting = opts.drafting !== false;
    this.collisions = opts.collisions !== false;
    // tunables
    this.wallRestitution = 0.18; this.wallFriction = 0.42;
    this.carRestitution = 0.1; this.carFriction = 0.3;
    this.draftLength = 40; this.draftFull = 9; this.draftMaxDrag = 0.33; this.draftFrontDf = 0.30; this.leaderPenalty = 0.035;
    this._order = [];
    this.alpha = 0;   // render interpolation fraction (remaining accumulator / fixedDt)
    this.stats = { steps: 0, carPairs: 0, carContacts: 0, wallContacts: 0 };
  }

  add(v) { if (!this.vehicles.includes(v)) { this.vehicles.push(v); this._order.push(v); } return v; }
  remove(v) {
    let i = this.vehicles.indexOf(v); if (i >= 0) this.vehicles.splice(i, 1);
    i = this._order.indexOf(v); if (i >= 0) this._order.splice(i, 1);
  }

  step(dt) {
    if (!(dt > 0)) return 0;
    this.acc += Math.min(dt, 0.25);
    let n = Math.floor(this.acc / this.fixedDt + 1e-9);
    if (n > this.maxStepsPerCall) { n = this.maxStepsPerCall; this.acc = n * this.fixedDt; }
    if (n > 0 && this.drafting) this._updateDrafting();
    for (let i = 0; i < n; i++) this._substep(this.fixedDt);
    this.acc -= n * this.fixedDt;
    this.alpha = this.acc / this.fixedDt;
    return n;
  }

  _substep(h) {
    const vs = this.vehicles;
    for (let i = 0; i < vs.length; i++) if (!vs[i].frozen) vs[i].step(h);
    this.time += h;
    this.stats.steps++;
    if (!this.collisions) return;
    for (let i = 0; i < vs.length; i++) if (!vs[i].frozen) this._walls(vs[i]);
    this._cars();
  }

  // ------------------------------------------------------------------------------------------- drafting
  _sortByS() {
    const a = this._order;
    for (let i = 1; i < a.length; i++) {   // insertion sort: the order changes slowly
      const v = a[i]; let j = i - 1;
      while (j >= 0 && a[j].s > v.s) { a[j + 1] = a[j]; j--; }
      a[j + 1] = v;
    }
  }

  _updateDrafting() {
    const tr = this.track, a = this._order, N = a.length, L = tr.length || 1e12;
    this._sortByS();
    for (let i = 0; i < N; i++) { a[i]._draftAcc = 1; a[i]._leadPen = 0; }
    for (let i = 0; i < N; i++) {
      const F = a[i];                    // follower
      if (F.frozen) continue;
      const fm = F._m;
      for (let k = 1; k < N; k++) {
        const Ld = a[(i + k) % N];         // candidate leader ahead in s
        let ds = Ld.s - F.s; if (ds < 0) ds += L;
        if (ds > this.draftLength + 6) break;
        if (Ld.frozen || Ld.speed < 15) continue;
        // follower position in the leader's frame
        const lm = Ld._m;
        const dx = F.position.x - Ld.position.x, dy = F.position.y - Ld.position.y, dz = F.position.z - Ld.position.z;
        const behind = -(dx * lm[6] + dy * lm[7] + dz * lm[8]) - Ld.rearExtent - F.frontExtent; // bumper gap
        if (behind < -0.5 || behind > this.draftLength) continue;
        const lat = dx * lm[0] + dy * lm[1] + dz * lm[2];
        const wakeHalf = 1.25 * 2 * Ld.boxHW;   // ~2.5 car widths wide
        const fl = 1 - smoothstep(0.35 * wakeHalf, wakeHalf, Math.abs(lat));
        if (fl <= 0) continue;
        // aligned roughly with the leader
        const align = fm[6] * lm[6] + fm[7] * lm[7] + fm[8] * lm[8];
        if (align < 0.8) continue;
        const g = Math.max(0, behind);
        const fd = g < this.draftFull ? 1 : Math.pow(1 - (g - this.draftFull) / (this.draftLength - this.draftFull), 1.6);
        const str = fl * fd * clamp((Ld.speed - 15) / 25, 0, 1);
        F._draftAcc *= (1 - 0.85 * str);
        // leader penalty (follower's bow wave disturbs the leader's base pressure), only very close
        if (g < 8) Ld._leadPen = Math.max(Ld._leadPen, fl * (1 - g / 8));
      }
    }
    for (let i = 0; i < N; i++) {
      const v = a[i];
      const d = clamp((1 - v._draftAcc) / 0.85, 0, 1);
      v.drafting = d;
      v.draftDragMul = 1 - this.draftMaxDrag * d + this.leaderPenalty * v._leadPen;
      v.draftFrontDfMul = 1 - this.draftFrontDf * d;
      v.draftRearDfMul = 1 - 0.1 * d;
    }
  }

  // ------------------------------------------------------------------------------------------- walls
  _walls(v) {
    const tr = this.track;
    if (!tr.wallContact) return;
    // cheap reject: lateral extent of the body across the track direction
    const c = tr.sample ? tr.sample(v.s, _smp) : null;
    const m = v._m;
    let ext = v.halfDiag;
    if (c) {
      const lx = c.lx, lz = c.lz;
      ext = Math.abs(m[0] * lx + m[2] * lz) * v.boxHW + Math.abs(m[6] * lx + m[8] * lz) * (v.boxHL + Math.abs(v.boxCz)) + 0.3;
    }
    const n = v.n;
    let near = false;
    if (tr.outerN !== undefined && n - ext < tr.outerN + 0.05) near = true;
    if (tr.innerN !== undefined && n + ext > tr.innerN - 0.05) near = true;
    if (tr.pit && tr.pit.nWall !== undefined && Math.abs(n - tr.pit.nWall) < ext + tr.pit.wallHalf + 0.1) near = true;
    if (!near) return;
    const p = v.position, pts = v.perim;
    const yOff = 0;   // probe at CG height
    let maxDepth = 0, mnx = 0, mnz = 0;
    for (let k = 0; k < pts.length; k += 2) {
      const bx = pts[k], bz = pts[k + 1];
      const qx = p.x + m[0] * bx + m[3] * yOff + m[6] * bz;
      const qy = p.y + m[1] * bx + m[4] * yOff + m[7] * bz;
      const qz = p.z + m[2] * bx + m[5] * yOff + m[8] * bz;
      const hit = tr.wallContact(qx, qz, v.s, _c, n);
      if (!hit) continue;
      this.stats.wallContacts++;
      const nx = hit.nx, nz = hit.nz;
      this._resolveWall(v, qx, qy, qz, nx, nz, hit.wall);
      if (hit.depth > maxDepth) { maxDepth = hit.depth; mnx = nx; mnz = nz; }
    }
    if (maxDepth > 0.002) {
      const corr = Math.min(maxDepth, 0.25) * 0.9;
      p.x += mnx * corr; p.z += mnz * corr;
    }
  }

  _resolveWall(v, qx, qy, qz, nx, nz, type) {
    const vel = v.velocityAt(qx, qy, qz, _va);
    const vn = vel.x * nx + vel.z * nz;
    if (vn >= 0) return;
    const kn = v.invMassAt(qx, qy, qz, nx, 0, nz);
    const imp = -vn;
    // SAFER barrier: restitution drops with impact speed (energy absorbed by the foam/steel)
    const e = imp > 0.6 ? this.wallRestitution * (1 - 0.55 * smoothstep(4, 22, imp)) : 0;
    const jn = (1 + e) * imp / kn;
    // Coulomb friction along the wall (tangent in the horizontal plane + vertical)
    let tx = vel.x - vn * nx, ty = vel.y, tz = vel.z - vn * nz;
    const vt = Math.sqrt(tx * tx + ty * ty + tz * tz);
    let jx = nx * jn, jy = 0, jz = nz * jn;
    if (vt > 1e-4) {
      tx /= vt; ty /= vt; tz /= vt;
      const kt = v.invMassAt(qx, qy, qz, tx, ty, tz);
      const jt = Math.min(vt / kt, this.wallFriction * jn);
      jx -= tx * jt; jy -= ty * jt; jz -= tz * jt;
    }
    v.applyImpulse(qx, qy, qz, jx, jy, jz);
    if (imp > 1.0) {
      const energy = 0.5 * imp * imp / kn * (1 - e * e);
      v.addDamage(qx, qy, qz, Math.max(0, energy - 4000));
      if (imp > v.lastImpact.speed * 0.5 || v.time - v.lastImpact.t > 0.25) this._impact(v, imp, qx, qy, qz, 'wall');
    }
    if (vt > 3) v._markScrape(qx, qy, qz, Math.min(1, jn / 40 + 0.25) * Math.min(1, vt / 30));
  }

  _impact(v, speed, x, y, z, type) {
    const li = v.lastImpact;
    li.speed = speed; li.x = x; li.y = y; li.z = z; li.type = type; li.t = v.time;
  }

  // ------------------------------------------------------------------------------------------- car-car
  _cars() {
    const a = this._order, N = a.length;
    if (N < 2) return;
    this._sortByS();
    const L = this.track.length || 1e12;
    for (let i = 0; i < N; i++) {
      const A = a[i];
      if (A.frozen) continue;
      for (let k = 1; k < N; k++) {
        const B = a[(i + k) % N];
        let ds = B.s - A.s; if (ds < 0) ds += L;
        if (ds > A.halfDiag + B.halfDiag + 0.5) break;
        if (B.frozen) continue;
        if (Math.abs(B.n - A.n) > A.halfDiag + B.halfDiag) continue;
        this.stats.carPairs++;
        this._carPair(A, B);
      }
    }
  }

  _carPair(A, B) {
    const ma = A._m, mb = B._m, pa = A.position, pb = B.position;
    // box centres (CG + box offset along forward)
    const ax = pa.x + ma[6] * A.boxCz, ay = pa.y + ma[7] * A.boxCz, az = pa.z + ma[8] * A.boxCz;
    const bx = pb.x + mb[6] * B.boxCz, by = pb.y + mb[7] * B.boxCz, bz = pb.z + mb[8] * B.boxCz;
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    if (Math.abs(dy) > 1.3) return;
    const rr = A.boxHL + A.boxHW + B.boxHL + B.boxHW;
    if (dx * dx + dz * dz > rr * rr) return;
    // contact plane = average body up; SAT over the 4 in-plane axes
    let ux = ma[3] + mb[3], uy = ma[4] + mb[4], uz = ma[5] + mb[5];
    const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    let best = 1e9, bnx = 0, bny = 0, bnz = 0, axisOwner = 0;
    for (let k = 0; k < 4; k++) {
      const M = k < 2 ? ma : mb, o = (k & 1) === 0 ? 0 : 6;
      // axis projected into the contact plane
      let ex = M[o], ey = M[o + 1], ez = M[o + 2];
      const d = ex * ux + ey * uy + ez * uz; ex -= d * ux; ey -= d * uy; ez -= d * uz;
      const el = Math.hypot(ex, ey, ez); if (el < 1e-6) continue; ex /= el; ey /= el; ez /= el;
      const pA = A.boxHW * Math.abs(ma[0] * ex + ma[1] * ey + ma[2] * ez) + A.boxHL * Math.abs(ma[6] * ex + ma[7] * ey + ma[8] * ez);
      const pB = B.boxHW * Math.abs(mb[0] * ex + mb[1] * ey + mb[2] * ez) + B.boxHL * Math.abs(mb[6] * ex + mb[7] * ey + mb[8] * ez);
      const dd = dx * ex + dy * ey + dz * ez;
      const ov = pA + pB - Math.abs(dd);
      if (ov <= 0) return;   // separating axis
      if (ov < best) { best = ov; const sg = dd >= 0 ? 1 : -1; bnx = ex * sg; bny = ey * sg; bnz = ez * sg; axisOwner = k < 2 ? 0 : 1; }
    }
    this.stats.carContacts++;
    // contact point: deepest vertex of the incident box (average of the two deepest if nearly parallel)
    let cx, cz;
    {
      const inc = axisOwner === 0 ? B : A, M = axisOwner === 0 ? mb : ma;
      const ccx = axisOwner === 0 ? bx : ax, ccy = axisOwner === 0 ? by : ay, ccz = axisOwner === 0 ? bz : az;
      const sgn = axisOwner === 0 ? -1 : 1;   // incident vertices most along -n (B) or +n (A)
      let d1 = -1e9, d2 = -1e9, x1 = 0, z1 = 0, x2 = 0, z2 = 0;
      for (let vtx = 0; vtx < 4; vtx++) {
        const sx = (vtx & 1) ? 1 : -1, sz = (vtx & 2) ? 1 : -1;
        const vx = ccx + M[0] * inc.boxHW * sx + M[6] * inc.boxHL * sz;
        const vy = ccy + M[1] * inc.boxHW * sx + M[7] * inc.boxHL * sz;
        const vz = ccz + M[2] * inc.boxHW * sx + M[8] * inc.boxHL * sz;
        const d = sgn * (vx * bnx + vy * bny + vz * bnz);
        if (d > d1) { d2 = d1; x2 = x1; z2 = z1; d1 = d; x1 = vx; z1 = vz; }
        else if (d > d2) { d2 = d; x2 = vx; z2 = vz; }
      }
      if (d1 - d2 < 0.12) { cx = 0.5 * (x1 + x2); cz = 0.5 * (z1 + z2); } else { cx = x1; cz = z1; }
      // move the contact point to the middle of the overlap along n
      cx -= sgn * bnx * best * 0.5; cz -= sgn * bnz * best * 0.5;
    }
    const cy = 0.5 * (pa.y + pb.y);   // at CG height: no artificial roll/flip torques
    // relative velocity of B w.r.t. A at the contact
    const va = A.velocityAt(cx, cy, cz, _va), vb = B.velocityAt(cx, cy, cz, _vb);
    const rvx = vb.x - va.x, rvy = vb.y - va.y, rvz = vb.z - va.z;
    const vn = rvx * bnx + rvy * bny + rvz * bnz;
    // positional correction (split by inverse mass)
    const slop = 0.005;
    if (best > slop) {
      const wa = 1 / A.mass, wb = 1 / B.mass, corr = Math.min(best - slop, 0.3) * 0.8 / (wa + wb);
      pa.x -= bnx * corr * wa; pa.y -= bny * corr * wa; pa.z -= bnz * corr * wa;
      pb.x += bnx * corr * wb; pb.y += bny * corr * wb; pb.z += bnz * corr * wb;
    }
    if (vn >= 0) return;
    const kn = A.invMassAt(cx, cy, cz, bnx, bny, bnz) + B.invMassAt(cx, cy, cz, bnx, bny, bnz);
    const e = -vn > 1.0 ? this.carRestitution : 0;
    const jn = -(1 + e) * vn / kn;
    let jx = bnx * jn, jy = bny * jn, jz = bnz * jn;
    let tx = rvx - vn * bnx, ty = rvy - vn * bny, tz = rvz - vn * bnz;
    const vt = Math.hypot(tx, ty, tz);
    if (vt > 1e-4) {
      tx /= vt; ty /= vt; tz /= vt;
      const kt = A.invMassAt(cx, cy, cz, tx, ty, tz) + B.invMassAt(cx, cy, cz, tx, ty, tz);
      const jt = Math.min(vt / kt, this.carFriction * jn);
      jx -= tx * jt; jy -= ty * jt; jz -= tz * jt;
    }
    B.applyImpulse(cx, cy, cz, jx, jy, jz);
    A.applyImpulse(cx, cy, cz, -jx, -jy, -jz);
    const imp = -vn;
    if (imp > 1.0) {
      const energy = 0.5 * imp * imp / kn * (1 - e * e);
      const ed = Math.max(0, energy - 3000);
      A.addDamage(cx, cy, cz, ed); B.addDamage(cx, cy, cz, ed);
      this._impact(A, imp, cx, cy, cz, 'car'); this._impact(B, imp, cx, cy, cz, 'car');
    }
    if (vt > 3) { const it = Math.min(1, jn / 40 + 0.2) * Math.min(1, vt / 25); A._markScrape(cx, cy, cz, it); B._markScrape(cx, cy, cz, it); }
  }
}
