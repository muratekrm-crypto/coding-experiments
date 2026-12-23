// What the diner's geometry is put together with (dinermodel.ts, person.ts): boxes, lathes, balls, tubes and
// scalloped upholstery, written straight into typed arrays (the room is some tens of thousands of triangles, made
// once while the game starts). Every corner carries its colour, what it is made of (Stuff) with one number about
// it, and how open it lies to the room (1: in the open; less: under a shelf, in a corner), which is how the soft
// shade under and behind things gets into the picture. No three.js here.

/** What a surface is made of, for the room's shader (room.ts): paint and cloth, something glossy, metal, or a kind of light. */
export const STUFF = {
  matt: 0,
  /** Enamel, vinyl, tiles, glass: its number is how glossy, 0..1. */
  gloss: 1,
  chrome: 2,
  /** Lights, each following the time of day in its own way (diner.ts Glow); the number is how bright. */
  lamp: 10,
  sky: 11,
  street: 12,
  dusk: 13,
  warm: 14,
  neon: 15,
  /** Skin (person.ts): light goes into it and comes back out warm. */
  skin: 3,
  /** Not a thing but the soft shadow of one on the table; the number is how dark, and it is as faint as it is open. */
  shade: 4,
} as const;
export type Stuff = keyof typeof STUFF;

type P3 = readonly [number, number, number];

const HEX = new Map<string, [number, number, number]>();
function rgb8(hex: string): [number, number, number] {
  let c = HEX.get(hex);
  if (!c) {
    c = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
    HEX.set(hex, c);
  }
  return c;
}

export class RoomBuilder {
  pos: Float32Array;
  /** Normal (x, y, z) and how open the place lies, -127..127. */
  nor: Int8Array;
  /** sRGB colour and the stuff's code, 0..255. */
  col: Uint8Array;
  num: Float32Array;
  idx: Uint32Array;
  verts = 0;
  indices = 0;

  private r = 255;
  private g = 255;
  private b = 255;
  private code = 0;
  private part = 0;
  private k = 0.3;
  /** How open what is added lies: at `openY0` and below `open0`, at `openY1` and above `open1`, and between in proportion. */
  private open0 = 1;
  private open1 = 1;
  private openY0 = 0;
  private openY1 = 1;
  /** The frame parts are added in: three axes (as columns) and an origin. */
  private m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
  private readonly stack: number[][] = [];

  constructor(verts = 60000, indices = 120000) {
    this.pos = new Float32Array(verts * 3);
    this.nor = new Int8Array(verts * 4);
    this.col = new Uint8Array(verts * 4);
    this.num = new Float32Array(verts);
    this.idx = new Uint32Array(indices);
  }

  get triangles(): number {
    return this.indices / 3;
  }

  /** The colour, the stuff and its number, for all that is added from here on. */
  of(hex: string, stuff: Stuff = 'matt', k = 0.3): this {
    [this.r, this.g, this.b] = rgb8(hex);
    this.code = STUFF[stuff];
    this.k = k;
    return this;
  }

  /** What is added from here on moves with part `n` (person.ts): written with the stuff's code, 32 to a part. */
  moving(n: number): this {
    this.part = n;
    return this;
  }

  /** How open to the room what is added lies: one number, or two heights and what holds at each. */
  open(a: number, y0?: number, b?: number, y1?: number): this {
    this.open0 = a;
    this.open1 = b ?? a;
    this.openY0 = y0 ?? 0;
    this.openY1 = y1 ?? 1;
    return this;
  }

  push(): this {
    this.stack.push(this.m.slice());
    return this;
  }
  pop(): this {
    this.m = this.stack.pop() ?? this.m;
    return this;
  }
  /** Move the frame to a point (in the frame as it is). */
  at(x: number, y: number, z: number): this {
    const m = this.m;
    for (let i = 0; i < 3; i++) m[9 + i] += m[i] * x + m[3 + i] * y + m[6 + i] * z;
    return this;
  }
  /** Turn the frame about one of its axes (0 x, 1 y, 2 z). */
  turn(axis: 0 | 1 | 2, angle: number): this {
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
  /** The frame with its y axis along the way from p to q, its origin at p. Returns the distance. */
  along(p: P3, q: P3): number {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const l = Math.hypot(d[0], d[1], d[2]) || 1;
    const y = [d[0] / l, d[1] / l, d[2] / l];
    const up = Math.abs(y[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    let x = [y[1] * up[2] - y[2] * up[1], y[2] * up[0] - y[0] * up[2], y[0] * up[1] - y[1] * up[0]];
    const xl = Math.hypot(x[0], x[1], x[2]) || 1;
    x = [x[0] / xl, x[1] / xl, x[2] / xl];
    const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    this.axes([x[0], x[1], x[2]], [y[0], y[1], y[2]], [z[0], z[1], z[2]], p);
    return l;
  }
  /** Take a frame given by its axes and origin (in the frame as it is). */
  axes(x: P3, y: P3, z: P3, o: P3): this {
    const m = this.m;
    const col = (v: P3): number[] => [0, 1, 2].map((i) => m[i] * v[0] + m[3 + i] * v[1] + m[6 + i] * v[2]);
    const org = col(o);
    this.m = [...col(x), ...col(y), ...col(z), m[9] + org[0], m[10] + org[1], m[11] + org[2]];
    return this;
  }

  private room(v: number, i: number): void {
    if (this.verts + v > this.num.length) {
      const n = Math.max(this.num.length * 2, this.verts + v);
      const grow = <T extends Float32Array | Int8Array | Uint8Array>(from: T, to: T): T => {
        to.set(from as never);
        return to;
      };
      this.pos = grow(this.pos, new Float32Array(n * 3));
      this.nor = grow(this.nor, new Int8Array(n * 4));
      this.col = grow(this.col, new Uint8Array(n * 4));
      this.num = grow(this.num, new Float32Array(n));
    }
    if (this.indices + i > this.idx.length) {
      const more = new Uint32Array(Math.max(this.idx.length * 2, this.indices + i));
      more.set(this.idx);
      this.idx = more;
    }
  }

  /** One corner (a point and a normal of the frame); returns its number. */
  private corner(x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
    const m = this.m;
    const v = this.verts++;
    const wy = m[1] * x + m[4] * y + m[7] * z + m[10];
    this.pos[v * 3] = m[0] * x + m[3] * y + m[6] * z + m[9];
    this.pos[v * 3 + 1] = wy;
    this.pos[v * 3 + 2] = m[2] * x + m[5] * y + m[8] * z + m[11];
    const ax = m[0] * nx + m[3] * ny + m[6] * nz;
    const ay = m[1] * nx + m[4] * ny + m[7] * nz;
    const az = m[2] * nx + m[5] * ny + m[8] * nz;
    const size = Math.hypot(ax, ay, az);
    const l = 127 / (size || 1);
    this.nor[v * 4] = Math.round(ax * l);
    // (the corner of a face with no width faces up: a normal of nothing would light it with nothing a number is)
    this.nor[v * 4 + 1] = size > 0 ? Math.round(ay * l) : 127;
    this.nor[v * 4 + 2] = Math.round(az * l);
    const h = Math.min(1, Math.max(0, (wy - this.openY0) / (this.openY1 - this.openY0)));
    this.nor[v * 4 + 3] = Math.round(127 * Math.min(1, Math.max(0, this.open0 + (this.open1 - this.open0) * h)));
    this.col[v * 4] = this.r;
    this.col[v * 4 + 1] = this.g;
    this.col[v * 4 + 2] = this.b;
    this.col[v * 4 + 3] = this.code + this.part * 32;
    this.num[v] = this.k;
    return v;
  }
  private face(a: number, b: number, c: number, d: number): void {
    const i = this.idx;
    i[this.indices++] = a;
    i[this.indices++] = b;
    i[this.indices++] = c;
    i[this.indices++] = a;
    i[this.indices++] = c;
    i[this.indices++] = d;
  }

  /** A flat four-cornered piece, corners in order round it. */
  quad(a: P3, b: P3, c: P3, d: P3): this {
    this.room(4, 6);
    // (across its diagonals: two corners may be one)
    const ux = c[0] - a[0];
    const uy = c[1] - a[1];
    const uz = c[2] - a[2];
    const vx = d[0] - b[0];
    const vy = d[1] - b[1];
    const vz = d[2] - b[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const i = this.corner(a[0], a[1], a[2], nx, ny, nz);
    this.corner(b[0], b[1], b[2], nx, ny, nz);
    this.corner(c[0], c[1], c[2], nx, ny, nz);
    this.corner(d[0], d[1], d[2], nx, ny, nz);
    this.face(i, i + 1, i + 2, i + 3);
    return this;
  }

  /**
   * A flat sheet from corner `o` along `u` and `v` (whole lengths), cut into nu by nv, each corner as open to the
   * room as `openAt` says for it (its place along u and v, 0..1).
   */
  sheet(o: P3, u: P3, v: P3, nu: number, nv: number, openAt?: (s: number, t: number) => number): this {
    this.room((nu + 1) * (nv + 1), nu * nv * 6);
    const nx = u[1] * v[2] - u[2] * v[1];
    const ny = u[2] * v[0] - u[0] * v[2];
    const nz = u[0] * v[1] - u[1] * v[0];
    const first = this.verts;
    for (let j = 0; j <= nv; j++) {
      const t = j / nv;
      for (let i = 0; i <= nu; i++) {
        const s = i / nu;
        const c = this.corner(o[0] + u[0] * s + v[0] * t, o[1] + u[1] * s + v[1] * t, o[2] + u[2] * s + v[2] * t, nx, ny, nz);
        if (openAt) this.nor[c * 4 + 3] = Math.round(127 * Math.min(1, Math.max(0, openAt(s, t))));
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = first + j * (nu + 1) + i;
        this.face(a, a + 1, a + nu + 2, a + nu + 1);
      }
    }
    return this;
  }

  /**
   * A smooth sheet through the points `at(s, t)`, s and t from 0 to 1, cut into nu by nv. Its normals are the sheet's
   * own (to the side from which s runs right as t runs up), round across a seam where s comes back to its beginning
   * and over a pole where a whole row is one point.
   */
  surface(nu: number, nv: number, at: (s: number, t: number) => P3, openAt?: (s: number, t: number) => number): this {
    const w = nu + 1;
    const p = new Float64Array(w * (nv + 1) * 3);
    const n = new Float64Array(w * (nv + 1) * 3);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.set(at(i / nu, j / nv), (j * w + i) * 3);
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const q = [j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i];
        const d = (a: number, b: number, k: number): number => p[q[a] * 3 + k] - p[q[b] * 3 + k];
        const c = [d(2, 0, 1) * d(3, 1, 2) - d(2, 0, 2) * d(3, 1, 1), d(2, 0, 2) * d(3, 1, 0) - d(2, 0, 0) * d(3, 1, 2), d(2, 0, 0) * d(3, 1, 1) - d(2, 0, 1) * d(3, 1, 0)];
        for (const v of q) for (let k = 0; k < 3; k++) n[v * 3 + k] += c[k];
      }
    }
    const one = (a: number, b: number): boolean => Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]) < 1e-3;
    const share = (vs: number[]): void => {
      for (let k = 0; k < 3; k++) {
        let sum = 0;
        for (const v of vs) sum += n[v * 3 + k];
        for (const v of vs) n[v * 3 + k] = sum;
      }
    };
    for (let j = 0; j <= nv; j++) if (one(j * w, j * w + nu)) share([j * w, j * w + nu]);
    for (const j of [0, nv]) if (one(j * w, j * w + (nu >> 1)) && one(j * w, j * w + 1)) share(Array.from({ length: w }, (_, i) => j * w + i));
    this.room(w * (nv + 1), nu * nv * 6);
    const first = this.verts;
    for (let v = 0; v < w * (nv + 1); v++) {
      const c = this.corner(p[v * 3], p[v * 3 + 1], p[v * 3 + 2], n[v * 3], n[v * 3 + 1], n[v * 3 + 2]);
      if (openAt) this.nor[c * 4 + 3] = Math.round(127 * Math.min(1, Math.max(0, openAt((v % w) / nu, Math.floor(v / w) / nv))));
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = first + j * w + i;
        this.face(a, a + 1, a + w + 1, a + w);
      }
    }
    return this;
  }

  /** A box between two corners. `but` leaves faces out: any of a, A (the low and the high x), y, Y, w, W. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, but = ''): this {
    if (!but.includes('a')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    if (!but.includes('A')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    if (!but.includes('y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    if (!but.includes('Y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    if (!but.includes('w')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    if (!but.includes('W')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    return this;
  }

  /** Turned on a lathe about the frame's y axis: a list of [radius, y] from the bottom up; round (or `arc` of the way round), smooth across bands that meet within `crease`. */
  lathe(profile: readonly (readonly [number, number])[], seg = 16, arc = Math.PI * 2, from = 0): this {
    const n = profile.length;
    this.room((seg + 1) * (n - 1) * 2, seg * (n - 1) * 6);
    // each band's own outward normal in the (radius, y) plane; a corner takes the mean of the two bands it joins
    // unless they meet at a sharp edge
    const bn: [number, number][] = [];
    for (let i = 0; i + 1 < n; i++) {
      const dr = profile[i + 1][0] - profile[i][0];
      const dy = profile[i + 1][1] - profile[i][1];
      const l = Math.hypot(dr, dy) || 1;
      bn.push([dy / l, -dr / l]);
    }
    for (let i = 0; i + 1 < n; i++) {
      const me = bn[i];
      const join = (o: [number, number] | undefined): [number, number] => {
        if (!o || o[0] * me[0] + o[1] * me[1] < 0.6) return me;
        return [me[0] + o[0], me[1] + o[1]];
      };
      const lo = join(bn[i - 1]);
      const hi = join(bn[i + 1]);
      const first = this.verts;
      for (let k = 0; k <= seg; k++) {
        const t = from + (k / seg) * arc;
        const c = Math.cos(t);
        const s = Math.sin(t);
        this.corner(c * profile[i][0], profile[i][1], s * profile[i][0], c * lo[0], lo[1], s * lo[0]);
        this.corner(c * profile[i + 1][0], profile[i + 1][1], s * profile[i + 1][0], c * hi[0], hi[1], s * hi[0]);
      }
      for (let k = 0; k < seg; k++) {
        const a = first + k * 2;
        this.face(a, a + 1, a + 3, a + 2);
      }
    }
    return this;
  }

  /** An upright cylinder with a top (and a bottom unless `open`). */
  can(x: number, y0: number, z: number, r: number, h: number, seg = 14): this {
    return this.push()
      .at(x, y0, z)
      .lathe([[0, 0], [r, 0], [r, h], [0, h]], seg)
      .pop();
  }

  /** An ellipsoid (a ball, if the three radii are one). */
  ball(x: number, y: number, z: number, rx: number, ry = rx, rz = rx, seg = 14, rings = 8): this {
    this.room((seg + 1) * (rings + 1), seg * rings * 6);
    const first = this.verts;
    for (let j = 0; j <= rings; j++) {
      const a = -Math.PI / 2 + (j / rings) * Math.PI;
      const cy = Math.sin(a);
      const cr = Math.cos(a);
      for (let k = 0; k <= seg; k++) {
        const t = (k / seg) * Math.PI * 2;
        const cx = Math.cos(t) * cr;
        const cz = Math.sin(t) * cr;
        this.corner(x + cx * rx, y + cy * ry, z + cz * rz, cx / rx, cy / ry, cz / rz);
      }
    }
    for (let j = 0; j < rings; j++) {
      for (let k = 0; k < seg; k++) {
        const a = first + j * (seg + 1) + k;
        this.face(a, a + 1, a + seg + 2, a + seg + 1);
      }
    }
    return this;
  }

  /** A round bar from p to q, `r` thick at p and `r2` at q, with round ends if `round`. */
  bar(p: P3, q: P3, r: number, r2 = r, seg = 8, round = false): this {
    this.push();
    const l = this.along(p, q);
    if (round) {
      const cap: [number, number][] = [];
      for (let i = 0; i <= 4; i++) cap.push([r * Math.sin((i / 4) * (Math.PI / 2)), -r * Math.cos((i / 4) * (Math.PI / 2))]);
      for (let i = 0; i <= 4; i++) cap.push([r2 * Math.cos((i / 4) * (Math.PI / 2)), l + r2 * Math.sin((i / 4) * (Math.PI / 2))]);
      this.lathe(cap, seg);
    } else this.lathe([[r, 0], [r2, l]], seg);
    return this.pop();
  }

  /** A bent round bar through points. */
  tube(pts: readonly P3[], r: number, seg = 7): this {
    for (let i = 0; i + 1 < pts.length; i++) this.bar(pts[i], pts[i + 1], r, r, seg);
    for (let i = 1; i + 1 < pts.length; i++) this.ball(pts[i][0], pts[i][1], pts[i][2], r, r, r, seg, 4);
    return this;
  }

  /** A ring (a torus) about the frame's y axis, or part of one: radius `R`, thick `r`. */
  ring(x: number, y: number, z: number, R: number, r: number, seg = 28, arc = Math.PI * 2, from = 0): this {
    const n = 8;
    this.push().at(x, y, z);
    this.room((seg + 1) * (n + 1), seg * n * 6);
    const first = this.verts;
    for (let k = 0; k <= seg; k++) {
      const t = from + (k / seg) * arc;
      const c = Math.cos(t);
      const s = Math.sin(t);
      for (let j = 0; j <= n; j++) {
        const a = (j / n) * Math.PI * 2;
        const cr = Math.cos(a);
        const sy = Math.sin(a);
        this.corner(c * (R + r * cr), r * sy, s * (R + r * cr), c * cr, sy, s * cr);
      }
    }
    for (let k = 0; k < seg; k++) {
      for (let j = 0; j < n; j++) {
        const a = first + k * (n + 1) + j;
        this.face(a, a + 1, a + n + 2, a + n + 1);
      }
    }
    return this.pop();
  }

  /** A flat disc (or a ring cut from a sheet, from radius `r0`) facing the frame's y axis. */
  disc(x: number, y: number, z: number, r: number, seg = 28, r0 = 0, arc = Math.PI * 2, from = 0): this {
    return this.push()
      .at(x, y, z)
      .lathe([[r, 0], [r0, 0]], seg, arc, from)
      .pop();
  }

  /**
   * Upholstery in channels: a sheet from `o` along `u` (cut into `n` round-bellied channels, each `deep`) and up
   * along `v`, bulging toward `out`.
   */
  channels(o: P3, u: P3, v: P3, out: P3, n: number, deep: number): this {
    const per = 5;
    this.room((n * per + n) * 2, n * per * 6);
    for (let c = 0; c < n; c++) {
      const first = this.verts;
      for (let i = 0; i <= per; i++) {
        const t = i / per;
        const s = (c + t) / n;
        const belly = Math.sin(t * Math.PI);
        const lean = Math.cos(t * Math.PI);
        const ul = Math.hypot(u[0], u[1], u[2]);
        const b = [0, 1, 2].map((j) => o[j] + u[j] * s + out[j] * deep * belly);
        const nrm = [0, 1, 2].map((j) => out[j] * (0.5 + belly) - (u[j] / ul) * lean * 0.9);
        this.corner(b[0], b[1], b[2], nrm[0], nrm[1], nrm[2]);
        this.corner(b[0] + v[0], b[1] + v[1], b[2] + v[2], nrm[0], nrm[1], nrm[2]);
      }
      for (let i = 0; i < per; i++) {
        const a = first + i * 2;
        this.face(a, a + 1, a + 3, a + 2);
      }
    }
    return this;
  }
}
