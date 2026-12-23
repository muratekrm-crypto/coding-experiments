/**
 * A closed, soft shell: a ring of nodes that can only move along their outward normal, each on its own spring.
 * People press on the nodes (`press`), the panels bulge, and the bulge is there to be drawn.
 * The outline goes clockwise on screen (y points down), so the outward normal of a section (dx, dy) is (dy, -dx).
 */

export interface Corner {
  x: number;
  y: number;
  /** Radius of the rounding at this corner. */
  round?: number;
  /** Stiffness of the panel from this corner to the next. 1 = ordinary sheet metal, 0.3 = rubber, 5 = chassis. */
  stiff?: number;
  /** The panel from this corner to the next arches outward by this much at its middle. */
  bow?: number;
}

export interface OpeningSpec {
  id: string;
  /** The two posts. They are moved to the nearest place on the outline. */
  a: { x: number; y: number };
  b: { x: number; y: number };
  /** 0 = shut, 1 = open. In between, the wall reaches in from post `b`, like a sliding door. */
  open?: number;
}

export interface ContainerSpec {
  corners: Corner[];
  openings?: OpeningSpec[];
  /** Thickness of the wall: those outside touch the outline this much further out. Default 12. */
  thickness?: number;
  /**
   * How firmly people aboard stay aboard when a gap is open: 1 (default) = their flesh swells out, but only a hand gets
   * them out; 0 = they fall out like potatoes.
   */
  hold?: number;
}

export interface Opening {
  readonly id: string;
  /** How far open it is now. It follows `target` in about a tenth of a second. */
  open: number;
  target: number;
  /** Posts now, on the bulging wall. `b` is the edge of the door leaf when it is partly shut. */
  ax: number;
  ay: number;
  bx: number;
  by: number;
  /** Middle of the whole frame, open or shut. */
  cx: number;
  cy: number;
  /** Outward normal. */
  nx: number;
  ny: number;
  /** Free length between the posts. */
  gap: number;
  /** Id of the person who is in it, or -1. */
  guest: number;
  /** Where the guest's middle is, in radii: -1 = outside, 0 = stuck half in half out, 1 = inside. */
  through: number;
  /** How hard the guest is being squeezed by the posts and the crowd, 0..1. */
  strain: number;
}

/** @internal An opening with its place on the ring, in node units. */
export interface OpeningState extends Opening {
  s0: number;
  s1: number;
  /** End of the free part: s0 + (s1 - s0) * open. */
  sOpen: number;
  /** Morph targets. */
  t0: number;
  t1: number;
}

export const MAX_NODES = 256;
const SPACING = 20;
const LOAD = 76;
const SPRING = 600;
const SOFT_LIMIT = 70;
const TENSION = 7000;
/** No panel feels more than about eight times the push of a crammed bus: a wall that jumps into the crowd must not explode. */
const MAX_LOAD = 1400;

export class Container {
  /** Number of nodes in use. */
  n = 0;
  /** Inner surface now, bulge included: draw a closed smooth line through these. */
  readonly x = new Float64Array(MAX_NODES);
  readonly y = new Float64Array(MAX_NODES);
  /** Outer surface now. */
  readonly ox = new Float64Array(MAX_NODES);
  readonly oy = new Float64Array(MAX_NODES);
  /** Outline at rest. */
  readonly restX = new Float64Array(MAX_NODES);
  readonly restY = new Float64Array(MAX_NODES);
  /** Outward normals. */
  readonly nx = new Float64Array(MAX_NODES);
  readonly ny = new Float64Array(MAX_NODES);
  /** How far each node stands out from its rest place; negative = pushed in. */
  readonly bulge = new Float64Array(MAX_NODES);
  /** Pressure on each node, smoothed. About 1 where people are packed tight. */
  readonly pressure = new Float64Array(MAX_NODES);
  /** 1 on solid wall, 0 in an open gap, for drawing and contact. */
  readonly solid = new Float64Array(MAX_NODES);
  readonly openings: OpeningState[] = [];
  thickness = 12;
  hold = 1;
  /** Blows the whole shell up from inside, as if by breath: 1 = about as hard as a crammed bus presses. */
  inflate = 0;
  /** Mean pressure on the whole shell, smoothed. */
  overall = 0;
  /** Which node each corner of the spec is at, or will be at once a change of shape is over. */
  readonly corners: number[] = [];
  /** True after a burst, until `mend()`: nothing touches the shell. */
  broken = false;

  /** @internal Force per unit length, gathered during a step. */
  readonly load = new Float64Array(MAX_NODES);
  private readonly v = new Float64Array(MAX_NODES);
  private readonly stiff = new Float64Array(MAX_NODES);
  private readonly tmp = new Float64Array(MAX_NODES);
  private readonly fromX = new Float64Array(MAX_NODES);
  private readonly fromY = new Float64Array(MAX_NODES);
  private readonly fromS = new Float64Array(MAX_NODES);
  private readonly toX = new Float64Array(MAX_NODES);
  private readonly toY = new Float64Array(MAX_NODES);
  private readonly toS = new Float64Array(MAX_NODES);
  /** @internal True in a step that changes the rest shape. */
  moving = false;
  private jumped = false;
  /** @internal The shell is changing, or has just changed: distances known from the last step mean nothing. */
  get unsure(): boolean {
    return this.moving || this.jumped || this.morph < 1;
  }
  private morph = 1;
  private morphRate = 0;
  /** How far the walls may be pushed in: less than the tightest corner's radius, or the ring would fold over itself. */
  private dent = 60;
  /** @internal Speed of the fastest node. */
  fastest = 0;
  /** @internal Mean distance between nodes. */
  spacing = SPACING;

  constructor(spec: ContainerSpec) {
    this.reshape(spec, 0);
  }

  /** Change shape, size, stiffness or openings, over `seconds`. Openings keep their state when the id stays the same. */
  reshape(spec: ContainerSpec, seconds = 0.6): void {
    const path = trace(spec.corners);
    const n = Math.min(MAX_NODES, Math.max(48, Math.round(path.length / SPACING / 4) * 4));
    if (this.n > 0 && n !== this.n) this.resample(n);
    const first = this.n === 0;
    this.n = n;
    this.thickness = spec.thickness ?? 12;
    this.hold = spec.hold ?? 1;
    this.dent = 60;
    for (const q of spec.corners) this.dent = Math.min(this.dent, Math.max(8, 0.7 * (q.round ?? 30)));
    path.sample(n, this.toX, this.toY, this.toS);
    this.corners.length = 0;
    for (const q of spec.corners) this.corners.push(Math.round(path.nearest(q.x, q.y, n)) % n);

    const old = this.openings.splice(0);
    for (const o of spec.openings ?? []) {
      const s0 = path.nearest(o.a.x, o.a.y, n);
      let s1 = path.nearest(o.b.x, o.b.y, n);
      const was = old.find((p) => p.id === o.id);
      // The gap is the shorter way round between the posts, and always runs clockwise.
      let a = s0;
      if ((s1 - s0 + n) % n > n / 2) [a, s1] = [s1, s0];
      if (s1 < a) s1 += n;
      const target = o.open ?? was?.target ?? 0;
      this.openings.push({
        id: o.id, open: was?.open ?? target, target, ax: 0, ay: 0, bx: 0, by: 0, cx: 0, cy: 0, nx: 0, ny: 0, gap: 0, guest: -1, through: 0, strain: 0,
        s0: was ? near(was.s0, a, n) : a, s1: was ? near(was.s0, a, n) + (was.s1 - was.s0) : s1, sOpen: a, t0: a, t1: s1,
      });
      // Posts hold the wall in shape.
      for (let k = 0; k < n; k++) {
        const d = Math.min(ringGap(k, a, n), ringGap(k, s1, n)) * (path.length / n);
        this.toS[k]! *= 1 + 5 * Math.exp(-((d / 26) ** 2));
      }
    }
    if (first || seconds <= 0) {
      this.restX.set(this.toX);
      this.restY.set(this.toY);
      this.stiff.set(this.toS);
      for (const o of this.openings) [o.s0, o.s1] = [o.t0, o.t1];
      this.morph = 1;
    } else {
      this.fromX.set(this.restX);
      this.fromY.set(this.restY);
      this.fromS.set(this.stiff);
      this.morph = 0;
      this.morphRate = 1 / seconds;
    }
    this.jumped = true;
    this.normals();
    this.place();
  }

  opening(id: string): Opening | undefined {
    for (const o of this.openings) if (o.id === id) return o;
    return undefined;
  }

  /** 0 = shut, 1 = open; `now` skips the movement. */
  setOpen(id: string, open: number, now = false): void {
    const o = this.opening(id);
    if (!o) return;
    o.target = Math.min(1, Math.max(0, open));
    if (now) o.open = o.target;
  }

  /** Area inside the bulging shell. */
  get area(): number {
    let a = 0;
    for (let k = 0, j = this.n - 1; k < this.n; j = k++) a += this.x[j]! * this.y[k]! - this.x[k]! * this.y[j]!;
    return Math.abs(a) / 2;
  }

  /** Area inside at rest: the honest size of the room. */
  get restArea(): number {
    let a = 0;
    for (let k = 0, j = this.n - 1; k < this.n; j = k++) a += this.restX[j]! * this.restY[k]! - this.restX[k]! * this.restY[j]!;
    return Math.abs(a) / 2;
  }

  contains(px: number, py: number): boolean {
    let inside = false;
    const { x, y, n } = this;
    for (let k = 0, j = n - 1; k < n; j = k++) {
      if (y[k]! > py !== y[j]! > py && px < ((x[j]! - x[k]!) * (py - y[k]!)) / (y[j]! - y[k]!) + x[k]!) inside = !inside;
    }
    return inside;
  }

  /** Is place `s` on the ring (in node units) in an open gap? */
  isOpen(s: number): boolean {
    for (let i = 0; i < this.openings.length; i++) {
      const o = this.openings[i]!;
      let d = (s - o.s0) % this.n;
      if (d < 0) d += this.n;
      if (d < o.sOpen - o.s0) return true;
    }
    return false;
  }

  /** Knock on the wall: every node gets outward speed, most near (x, y). */
  kick(x: number, y: number, radius: number, speed: number): void {
    for (let k = 0; k < this.n; k++) {
      const d2 = (this.x[k]! - x) ** 2 + (this.y[k]! - y) ** 2;
      this.v[k]! += speed * Math.exp(-d2 / (radius * radius));
    }
  }

  /** @internal */
  step(dt: number): void {
    const { n, load, tmp, bulge, v, stiff, pressure, dent } = this;
    this.moving = this.jumped || this.morph < 1;
    this.jumped = false;
    if (this.morph < 1) {
      this.morph = Math.min(1, this.morph + dt * this.morphRate);
      const t = this.morph * this.morph * (3 - 2 * this.morph);
      for (let k = 0; k < n; k++) {
        this.restX[k] = this.fromX[k]! + (this.toX[k]! - this.fromX[k]!) * t;
        this.restY[k] = this.fromY[k]! + (this.toY[k]! - this.fromY[k]!) * t;
        stiff[k] = this.fromS[k]! + (this.toS[k]! - this.fromS[k]!) * t;
      }
      for (let i = 0; i < this.openings.length; i++) {
        const o = this.openings[i]!;
        const f = this.morph >= 1 ? 1 : Math.min(1, dt * this.morphRate * 3);
        o.s0 += (o.t0 - o.s0) * f;
        o.s1 += (o.t1 - o.s1) * f;
      }
      this.normals();
    }
    for (let i = 0; i < this.openings.length; i++) {
      const o = this.openings[i]!;
      const d = o.target - o.open;
      const max = 9 * dt;
      o.open += d > max ? max : d < -max ? -max : d;
    }

    // A panel spreads a load over its neighbourhood; without this every shoulder would make its own dent.
    let sum = 0;
    for (let pass = 0; pass < 15; pass++) {
      const from = pass & 1 ? tmp : load;
      const to = pass & 1 ? load : tmp;
      for (let k = 0; k < n; k++) to[k] = 0.25 * from[k === 0 ? n - 1 : k - 1]! + 0.5 * from[k]! + 0.25 * from[k === n - 1 ? 0 : k + 1]!;
    }
    const follow = Math.min(1, dt * 14);
    for (let k = 0; k < n; k++) {
      const crowd = this.broken ? 0 : tmp[k]!;
      const l = this.broken ? 0 : Math.max(-MAX_LOAD, Math.min(MAX_LOAD, crowd + this.inflate * 170));
      const a = bulge[k === 0 ? n - 1 : k - 1]!;
      const b = bulge[k === n - 1 ? 0 : k + 1]!;
      const u = bulge[k]!;
      const w = SPRING * stiff[k]!;
      const c = 0.42 * Math.sqrt(w);
      const hard = w * (1 + (u * u) / (SOFT_LIMIT * SOFT_LIMIT));
      // The added mass (half implicit) keeps neighbouring nodes from chattering, however stiff they are.
      const mass = 1 + (hard + 2 * TENSION) * dt * dt;
      v[k]! += ((l * LOAD - hard * u + TENSION * (a + b - 2 * u) - c * v[k]!) * dt) / (mass + c * dt);
      const p = Math.max(-MAX_LOAD, Math.min(MAX_LOAD, crowd)) / 170;
      pressure[k]! += (p - pressure[k]!) * follow;
      sum += p;
    }
    let fastest = 0;
    for (let k = 0; k < n; k++) {
      if (Math.abs(v[k]!) > fastest) fastest = Math.abs(v[k]!);
      let u = bulge[k]! + v[k]! * dt;
      if (u > 130 || u < -dent) {
        u = u > 0 ? 130 : -dent;
        v[k] = 0;
      }
      bulge[k] = u;
      load[k] = 0;
    }
    this.fastest = fastest;
    this.overall += (sum / n - this.overall) * follow;
    this.place();
  }

  private place(): void {
    const { n, x, y, bulge, restX, restY, nx, ny } = this;
    for (let k = 0; k < n; k++) {
      const u = bulge[k]!;
      x[k] = restX[k]! + nx[k]! * u;
      y[k] = restY[k]! + ny[k]! * u;
      this.ox[k] = x[k]! + nx[k]! * this.thickness;
      this.oy[k] = y[k]! + ny[k]! * this.thickness;
      this.solid[k] = 1;
    }
    for (let i = 0; i < this.openings.length; i++) {
      const o = this.openings[i]!;
      o.sOpen = o.s0 + (o.s1 - o.s0) * o.open;
      o.ax = this.at(o.s0, x);
      o.ay = this.at(o.s0, y);
      o.bx = this.at(o.sOpen, x);
      o.by = this.at(o.sOpen, y);
      const fx = this.at(o.s1, x) - o.ax;
      const fy = this.at(o.s1, y) - o.ay;
      const l = Math.sqrt(fx * fx + fy * fy) || 1;
      o.cx = o.ax + fx / 2;
      o.cy = o.ay + fy / 2;
      o.nx = fy / l;
      o.ny = -fx / l;
      o.gap = Math.sqrt((o.bx - o.ax) ** 2 + (o.by - o.ay) ** 2);
      if (o.open <= 0) continue;
      for (let k = Math.floor(o.s0) - 1; k <= o.sOpen + 1; k++) {
        const m = ((k % n) + n) % n;
        // How much of the half-segment each side of the node is wall.
        const d = Math.max(o.s0 - k, k - o.sOpen);
        const f = d >= 0.5 ? 1 : d <= -0.5 ? 0 : d + 0.5;
        if (f < this.solid[m]!) this.solid[m] = f;
      }
    }
  }

  /** Value of a node array at place `s` on the ring. */
  private at(s: number, a: Float64Array): number {
    const n = this.n;
    const k = Math.floor(s);
    const f = s - k;
    const i = ((k % n) + n) % n;
    return a[i]! * (1 - f) + a[i === n - 1 ? 0 : i + 1]! * f;
  }

  private normals(): void {
    const { n, restX, restY, nx, ny } = this;
    let len = 0;
    for (let k = 0; k < n; k++) {
      const i = k === 0 ? n - 1 : k - 1;
      const j = k === n - 1 ? 0 : k + 1;
      const dx = restX[j]! - restX[i]!;
      const dy = restY[j]! - restY[i]!;
      const l = Math.hypot(dx, dy) || 1;
      nx[k] = dy / l;
      ny[k] = -dx / l;
      len += l / 2;
    }
    this.spacing = len / n;
  }

  private resample(n: number): void {
    const m = this.n;
    for (const a of [this.restX, this.restY, this.bulge, this.v, this.stiff, this.pressure]) {
      const old = a.slice(0, m);
      for (let k = 0; k < n; k++) {
        const s = (k * m) / n;
        const i = Math.floor(s);
        a[k] = old[i]! + (old[(i + 1) % m]! - old[i]!) * (s - i);
      }
    }
    for (const o of this.openings) {
      o.s0 *= n / m;
      o.s1 *= n / m;
    }
  }
}

function near(s: number, to: number, n: number): number {
  return s + Math.round((to - s) / n) * n;
}

function ringGap(a: number, b: number, n: number): number {
  const d = Math.abs(a - b) % n;
  return Math.min(d, n - d);
}

/** The outline as a dense polyline with rounded corners and bowed panels. */
function trace(corners: Corner[]) {
  const px: number[] = [];
  const py: number[] = [];
  const ps: number[] = [];
  const add = (x: number, y: number, s: number): void => {
    const i = px.length - 1;
    if (i >= 0 && Math.hypot(px[i]! - x, py[i]! - y) < 0.01) return;
    px.push(x);
    py.push(y);
    ps.push(s);
  };
  const m = corners.length;
  for (let i = 0; i < m; i++) {
    const p = corners[(i + m - 1) % m]!;
    const c = corners[i]!;
    const q = corners[(i + 1) % m]!;
    const inLen = Math.hypot(c.x - p.x, c.y - p.y);
    const outLen = Math.hypot(q.x - c.x, q.y - c.y);
    const r = Math.min(c.round ?? 30, inLen * 0.48, outLen * 0.48);
    const ux = (c.x - p.x) / inLen;
    const uy = (c.y - p.y) / inLen;
    const wx = (q.x - c.x) / outLen;
    const wy = (q.y - c.y) / outLen;
    const sIn = p.stiff ?? 1;
    const sOut = c.stiff ?? 1;
    const strong = 3 + Math.max(sIn, sOut);
    for (let t = 0; t <= 12; t++) {
      const f = t / 12;
      const g = 1 - f;
      add(
        g * g * (c.x - ux * r) + 2 * f * g * c.x + f * f * (c.x + wx * r),
        g * g * (c.y - uy * r) + 2 * f * g * c.y + f * f * (c.y + wy * r),
        strong,
      );
    }
    const r2 = Math.min(q.round ?? 30, outLen * 0.48);
    const straight = outLen - r - r2;
    const steps = Math.max(1, Math.round(straight / 6));
    const bow = c.bow ?? 0;
    for (let t = 1; t < steps; t++) {
      const f = t / steps;
      const d = r + straight * f;
      const h = bow * 4 * f * (1 - f);
      const edge = Math.min(d - r, outLen - r2 - d);
      add(c.x + wx * d + wy * h, c.y + wy * d - wx * h, sOut + (strong - sOut) * Math.exp(-((edge / 34) ** 2)));
    }
  }
  const at = [0];
  for (let i = 1; i <= px.length; i++) {
    const j = i % px.length;
    at.push(at[i - 1]! + Math.hypot(px[j]! - px[i - 1]!, py[j]! - py[i - 1]!));
  }
  const length = at[px.length]!;
  return {
    length,
    sample(n: number, x: Float64Array, y: Float64Array, s: Float64Array): void {
      let i = 0;
      for (let k = 0; k < n; k++) {
        const d = (k * length) / n;
        while (at[i + 1]! < d) i++;
        const j = (i + 1) % px.length;
        const f = (d - at[i]!) / (at[i + 1]! - at[i]!);
        x[k] = px[i]! + (px[j]! - px[i]!) * f;
        y[k] = py[i]! + (py[j]! - py[i]!) * f;
        s[k] = ps[i]! + (ps[j]! - ps[i]!) * f;
      }
    },
    /** Nearest place on the outline, in units of its n nodes. */
    nearest(x: number, y: number, n: number): number {
      let best = Infinity;
      let where = 0;
      for (let i = 0; i < px.length; i++) {
        const j = (i + 1) % px.length;
        const ex = px[j]! - px[i]!;
        const ey = py[j]! - py[i]!;
        const f = Math.min(1, Math.max(0, ((x - px[i]!) * ex + (y - py[i]!) * ey) / (ex * ex + ey * ey)));
        const d = Math.hypot(px[i]! + ex * f - x, py[i]! + ey * f - y);
        if (d < best) {
          best = d;
          where = at[i]! + (at[i + 1]! - at[i]!) * f;
        }
      }
      return (where / length) * n;
    },
  };
}
