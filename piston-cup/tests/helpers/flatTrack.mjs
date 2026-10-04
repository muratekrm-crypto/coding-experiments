// Flat infinite ground plane with the Track query interface (straight along +Z: s = z, n = x (+ = left)).
// Optional walls at n = -wallN (right/outer) and n = +wallN (left/inner).
export class FlatTrack {
  constructor({ grip = 1, wallN = null, halfWidth = 1000 } = {}) {
    this.grip = grip; this.wallN = wallN; this.hw = halfWidth; this.length = 1e9;
    this.outerN = wallN !== null ? -wallN : -1e9; this.innerN = wallN !== null ? wallN : 1e9;
  }
  wrapS(s) { return s; }
  deltaS(a, b) { return b - a; }
  sample(s, out = {}) { out.s = s; out.x = 0; out.z = s; out.y = 0; out.yc = 0; out.theta = 0; out.tx = 0; out.tz = 1; out.lx = 1; out.lz = 0; out.curv = 0; out.bank = 0; out.hw = this.hw; return out; }
  project(x, z, hintS, out = {}) { out.s = z; out.n = x; out.dist = Math.abs(x); return out; }
  groundAt(x, z, hintS, out = {}) { out.y = 0; out.nx = 0; out.ny = 1; out.nz = 0; out.s = z; out.n = x; out.surface = 0; out.grip = this.grip; return out; }
  worldFromTrack(s, n, out = {}) { out.x = n; out.z = s; out.y = 0; out.theta = 0; out.bank = 0; out.curv = 0; return out; }
  wallContact(x, z, hintS, out = {}) {
    if (this.wallN === null) return null;
    if (x < -this.wallN) { out.depth = -this.wallN - x; out.nx = 1; out.nz = 0; out.s = z; out.n = x; out.wall = 'outer'; return out; }
    if (x > this.wallN) { out.depth = x - this.wallN; out.nx = -1; out.nz = 0; out.s = z; out.n = x; out.wall = 'inner'; return out; }
    return null;
  }
}
