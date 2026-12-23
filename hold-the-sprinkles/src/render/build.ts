// A small procedural mesh builder: every model in the game is made here from
// boxes, cylinders, lathes and hand-placed triangles. Flat-shaded by default,
// with a colour and a gloss value per vertex.

import { BufferAttribute, BufferGeometry, Color } from 'three';

const _c = new Color();

/** sRGB hex string to linear RGB floats. */
export function linearRgb(hex: string): [number, number, number] {
  _c.set(hex);
  return [_c.r, _c.g, _c.b];
}

export class MeshBuilder {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly col: number[] = [];
  readonly uv: number[] = [];
  private nextUv: number[] | null = null;
  /** Current colour (linear) and gloss, applied to everything added. */
  private r = 1;
  private g = 1;
  private b = 1;
  private gloss = 0.3;
  /** Current transform: column-major 3x4 (rotation and scale, then translation). */
  private m: number[] = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
  private readonly stack: number[][] = [];

  color(hex: string, gloss = 0.3): this {
    [this.r, this.g, this.b] = linearRgb(hex);
    this.gloss = gloss;
    return this;
  }

  push(): this {
    this.stack.push(this.m.slice());
    return this;
  }
  pop(): this {
    const m = this.stack.pop();
    if (m) this.m = m;
    return this;
  }
  translate(x: number, y: number, z: number): this {
    const m = this.m;
    m[9] += m[0] * x + m[3] * y + m[6] * z;
    m[10] += m[1] * x + m[4] * y + m[7] * z;
    m[11] += m[2] * x + m[5] * y + m[8] * z;
    return this;
  }
  scale(x: number, y: number, z: number): this {
    const m = this.m;
    m[0] *= x;
    m[1] *= x;
    m[2] *= x;
    m[3] *= y;
    m[4] *= y;
    m[5] *= y;
    m[6] *= z;
    m[7] *= z;
    m[8] *= z;
    return this;
  }
  /** Rotate about a local axis (0 = x, 1 = y, 2 = z) by an angle in radians. */
  rotate(axis: 0 | 1 | 2, angle: number): this {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const m = this.m;
    const a = ((axis + 1) % 3) * 3;
    const b = ((axis + 2) % 3) * 3;
    for (let i = 0; i < 3; i++) {
      const p = m[a + i];
      const q = m[b + i];
      m[a + i] = p * c + q * s;
      m[b + i] = q * c - p * s;
    }
    return this;
  }

  private tx(x: number, y: number, z: number, out: number[]): void {
    const m = this.m;
    out.push(m[0] * x + m[3] * y + m[6] * z + m[9], m[1] * x + m[4] * y + m[7] * z + m[10], m[2] * x + m[5] * y + m[8] * z + m[11]);
  }

  /** One triangle, counter-clockwise seen from outside; flat normal unless normals are given (local space). */
  tri(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, normals?: number[]): this {
    const p: number[] = [];
    this.tx(ax, ay, az, p);
    this.tx(bx, by, bz, p);
    this.tx(cx, cy, cz, p);
    this.pos.push(...p);
    if (normals) {
      const m = this.m;
      for (let i = 0; i < 9; i += 3) {
        // Normals take the rotation only (uniform scale assumed for smooth-shaded parts).
        const nx = m[0] * normals[i] + m[3] * normals[i + 1] + m[6] * normals[i + 2];
        const ny = m[1] * normals[i] + m[4] * normals[i + 1] + m[7] * normals[i + 2];
        const nz = m[2] * normals[i] + m[5] * normals[i + 1] + m[8] * normals[i + 2];
        const l = Math.hypot(nx, ny, nz) || 1;
        this.nor.push(nx / l, ny / l, nz / l);
      }
    } else {
      const ux = p[3] - p[0];
      const uy = p[4] - p[1];
      const uz = p[5] - p[2];
      const vx = p[6] - p[0];
      const vy = p[7] - p[1];
      const vz = p[8] - p[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
      this.nor.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    }
    for (let i = 0; i < 3; i++) this.col.push(this.r, this.g, this.b, this.gloss);
    if (this.nextUv) {
      this.uv.push(...this.nextUv);
      this.nextUv = null;
    } else this.uv.push(0, 0, 0, 0, 0, 0);
    return this;
  }

  /**
   * A quad a-b-c-d that shows a rectangle of the sign texture: a is the lower
   * left corner of the picture, b the lower right, c the upper right, d the upper left.
   */
  texQuad(a: number[], b: number[], c: number[], d: number[], rect: { u0: number; v0: number; u1: number; v1: number }): this {
    this.nextUv = [rect.u0, rect.v0, rect.u1, rect.v0, rect.u1, rect.v1];
    this.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.nextUv = [rect.u0, rect.v0, rect.u1, rect.v1, rect.u0, rect.v1];
    this.tri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    return this;
  }

  /** Add everything another builder holds, moved by this one's transform (a uniform scale at most, as in tri). */
  place(other: MeshBuilder): this {
    const m = this.m;
    const p = other.pos;
    const n = other.nor;
    for (let i = 0; i < p.length; i += 3) {
      this.tx(p[i], p[i + 1], p[i + 2], this.pos);
      const nx = m[0] * n[i] + m[3] * n[i + 1] + m[6] * n[i + 2];
      const ny = m[1] * n[i] + m[4] * n[i + 1] + m[7] * n[i + 2];
      const nz = m[2] * n[i] + m[5] * n[i + 1] + m[8] * n[i + 2];
      const l = Math.hypot(nx, ny, nz) || 1;
      this.nor.push(nx / l, ny / l, nz / l);
    }
    for (const v of other.col) this.col.push(v);
    for (const v of other.uv) this.uv.push(v);
    return this;
  }

  /** Add everything another builder holds (already transformed). */
  append(other: MeshBuilder): this {
    for (const v of other.pos) this.pos.push(v);
    for (const v of other.nor) this.nor.push(v);
    for (const v of other.col) this.col.push(v);
    for (const v of other.uv) this.uv.push(v);
    return this;
  }

  /** A quad a-b-c-d, counter-clockwise seen from outside. */
  quad(a: number[], b: number[], c: number[], d: number[]): this {
    this.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.tri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    return this;
  }

  /** A box centred at (cx, cy, cz) with full sizes (sx, sy, sz). */
  box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number): this {
    const x0 = cx - sx / 2;
    const x1 = cx + sx / 2;
    const y0 = cy - sy / 2;
    const y1 = cy + sy / 2;
    const z0 = cz - sz / 2;
    const z1 = cz + sz / 2;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); // top (+z)
    this.quad([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]); // bottom
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); // -y
    this.quad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]); // +y
    this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]); // +x
    this.quad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]); // -x
    return this;
  }

  /**
   * A lathe about the local z axis: profile is a list of [radius, z] pairs from
   * bottom to top. Smooth around the axis, faceted along it. Open ends are
   * capped when their radius is not zero and cap is true.
   */
  lathe(profile: [number, number][], segments: number, cap = true): this {
    const ring = (r: number, z: number, k: number): number[] => {
      const a = (k / segments) * Math.PI * 2;
      return [Math.cos(a) * r, Math.sin(a) * r, z];
    };
    for (let i = 0; i + 1 < profile.length; i++) {
      const [r0, z0] = profile[i];
      const [r1, z1] = profile[i + 1];
      // Outward normal of this band in the (radius, z) plane.
      const dr = r1 - r0;
      const dz = z1 - z0;
      const l = Math.hypot(dr, dz) || 1;
      const nr = dz / l;
      const nz = -dr / l;
      for (let k = 0; k < segments; k++) {
        const a0 = (k / segments) * Math.PI * 2;
        const a1 = ((k + 1) / segments) * Math.PI * 2;
        const n0 = [Math.cos(a0) * nr, Math.sin(a0) * nr, nz];
        const n1 = [Math.cos(a1) * nr, Math.sin(a1) * nr, nz];
        const p00 = ring(r0, z0, k);
        const p01 = ring(r0, z0, k + 1);
        const p10 = ring(r1, z1, k);
        const p11 = ring(r1, z1, k + 1);
        if (r0 > 1e-9) this.tri(p00[0], p00[1], p00[2], p01[0], p01[1], p01[2], p11[0], p11[1], p11[2], [...n0, ...n1, ...n1]);
        if (r1 > 1e-9) this.tri(p00[0], p00[1], p00[2], p11[0], p11[1], p11[2], p10[0], p10[1], p10[2], [...n0, ...n1, ...n0]);
      }
    }
    if (cap) {
      const [rb, zb] = profile[0];
      const [rt, zt] = profile[profile.length - 1];
      for (let k = 0; k < segments; k++) {
        if (rb > 1e-9) {
          const a = ring(rb, zb, k + 1);
          const b = ring(rb, zb, k);
          this.tri(0, 0, zb, a[0], a[1], a[2], b[0], b[1], b[2]);
        }
        if (rt > 1e-9) {
          const a = ring(rt, zt, k);
          const b = ring(rt, zt, k + 1);
          this.tri(0, 0, zt, a[0], a[1], a[2], b[0], b[1], b[2]);
        }
      }
    }
    return this;
  }

  /** A cylinder along local z from z0 to z1. */
  cyl(cx: number, cy: number, z0: number, z1: number, radius: number, segments = 12): this {
    this.push().translate(cx, cy, 0);
    this.lathe(
      [
        [radius, z0],
        [radius, z1],
      ],
      segments,
    );
    return this.pop();
  }

  /** A sphere of the given radius, smooth shaded. */
  sphere(cx: number, cy: number, cz: number, radius: number, segments = 10, rings = 6): this {
    const prof: [number, number][] = [];
    for (let i = 0; i <= rings; i++) {
      const a = -Math.PI / 2 + (i / rings) * Math.PI;
      prof.push([Math.cos(a) * radius, Math.sin(a) * radius]);
    }
    prof[0][0] = 0;
    prof[rings][0] = 0;
    this.push().translate(cx, cy, cz);
    // Smooth along the profile too: use the sphere's own normals.
    for (let i = 0; i < rings; i++) {
      for (let k = 0; k < segments; k++) {
        const pt = (ii: number, kk: number): number[] => {
          const a = (kk / segments) * Math.PI * 2;
          return [Math.cos(a) * prof[ii][0], Math.sin(a) * prof[ii][0], prof[ii][1]];
        };
        const p00 = pt(i, k);
        const p01 = pt(i, k + 1);
        const p10 = pt(i + 1, k);
        const p11 = pt(i + 1, k + 1);
        const n = (p: number[]): number[] => [p[0] / radius, p[1] / radius, p[2] / radius];
        if (i > 0) this.tri(p00[0], p00[1], p00[2], p01[0], p01[1], p01[2], p11[0], p11[1], p11[2], [...n(p00), ...n(p01), ...n(p11)]);
        if (i < rings - 1) this.tri(p00[0], p00[1], p00[2], p11[0], p11[1], p11[2], p10[0], p10[1], p10[2], [...n(p00), ...n(p11), ...n(p10)]);
      }
    }
    return this.pop();
  }

  get triangles(): number {
    return this.pos.length / 9;
  }

  /** Apply a function to every vertex position (and normal): used to bend flat models onto the donut. */
  mapVertices(fn: (p: number[], n: number[]) => void): this {
    const p = [0, 0, 0];
    const n = [0, 0, 0];
    for (let i = 0; i < this.pos.length; i += 3) {
      p[0] = this.pos[i];
      p[1] = this.pos[i + 1];
      p[2] = this.pos[i + 2];
      n[0] = this.nor[i];
      n[1] = this.nor[i + 1];
      n[2] = this.nor[i + 2];
      fn(p, n);
      this.pos[i] = p[0];
      this.pos[i + 1] = p[1];
      this.pos[i + 2] = p[2];
      this.nor[i] = n[0];
      this.nor[i + 1] = n[1];
      this.nor[i + 2] = n[2];
    }
    return this;
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 4));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    g.computeBoundingSphere();
    return g;
  }
}

/** A rod from a to c (local points), radius r. */
export function rod(b: MeshBuilder, a: readonly number[], c: readonly number[], r: number, seg = 8): void {
  const dx = c[0] - a[0];
  const dy = c[1] - a[1];
  const dz = c[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  if (len <= 1e-9) return;
  b.push().translate(a[0], a[1], a[2]).rotate(2, Math.atan2(dy, dx)).rotate(1, Math.acos(Math.max(-1, Math.min(1, dz / len))));
  b.cyl(0, 0, 0, len, r, seg);
  b.pop();
}

/** A bent wire through the points, radius r, with round joints. */
export function wire(b: MeshBuilder, pts: readonly (readonly number[])[], r: number, seg = 6): void {
  for (let i = 0; i + 1 < pts.length; i++) rod(b, pts[i], pts[i + 1], r, seg);
  for (let i = 1; i + 1 < pts.length; i++) b.sphere(pts[i][0], pts[i][1], pts[i][2], r, seg, 3);
}

/**
 * An ellipsoid with half axes (rx, ry, rz) about (cx, cy, cz), smooth shaded
 * with its true normals (the builder's own scale would bend them).
 */
export function ellipsoid(b: MeshBuilder, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, segments = 12, rings = 7): void {
  const pt = (i: number, k: number): number[] => {
    const a = -Math.PI / 2 + (i / rings) * Math.PI;
    const t = (k / segments) * Math.PI * 2;
    const c = i === 0 || i === rings ? 0 : Math.cos(a);
    return [Math.cos(t) * c, Math.sin(t) * c, Math.sin(a)];
  };
  const p = (q: number[]): number[] => [cx + q[0] * rx, cy + q[1] * ry, cz + q[2] * rz];
  const n = (q: number[]): number[] => {
    const x = q[0] / rx;
    const y = q[1] / ry;
    const z = q[2] / rz;
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  };
  for (let i = 0; i < rings; i++) {
    for (let k = 0; k < segments; k++) {
      const q00 = pt(i, k);
      const q01 = pt(i, k + 1);
      const q10 = pt(i + 1, k);
      const q11 = pt(i + 1, k + 1);
      const [a, bb, c, d] = [p(q00), p(q01), p(q10), p(q11)];
      if (i > 0) b.tri(a[0], a[1], a[2], bb[0], bb[1], bb[2], d[0], d[1], d[2], [...n(q00), ...n(q01), ...n(q11)]);
      if (i < rings - 1) b.tri(a[0], a[1], a[2], d[0], d[1], d[2], c[0], c[1], c[2], [...n(q00), ...n(q11), ...n(q10)]);
    }
  }
}
