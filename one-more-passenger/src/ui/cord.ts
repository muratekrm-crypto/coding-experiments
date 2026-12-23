import { approach, Spring } from '../engine/spring.ts';
import { INK, PAPER, SUNFLOWER } from '../render/palette.ts';
import { clamp01, hash, ramp, type Desk } from './kit.ts';
import type { HudModel } from './model.ts';

const NODES = 9;
const STEP = 1 / 120;
const GRAVITY = 2600;
/** The most that a knot moves in one step. */
const FAST = 7;

/**
 * The cord of the horn, with a wooden pear at the end: pull it, and the bus leaves. It hangs near the door, where the hand is when
 * it gets serious. A real rope: it swings, it lags behind, it jerks back up.
 */
export class Cord {
  /** Where the horn is fixed, and how long the cord hangs. */
  readonly at = { x: 505, y: 0, length: 96, scale: 1 };
  /** The pear: middle of its belly. For the hand that reaches for it. */
  readonly grip = { x: 0, y: 0 };
  /** What is done when it is pulled. Returns false if the bus stays. */
  onPull: () => boolean | void = () => {};
  hot = false;
  /** Show the key on it. */
  showKey = true;
  private readonly x = new Float64Array(NODES);
  private readonly y = new Float64Array(NODES);
  private readonly px = new Float64Array(NODES);
  private readonly py = new Float64Array(NODES);
  private ready = false;
  private left = 0;
  private held = false;
  private readonly hand = { x: 0, y: 0 };
  /** Seconds that it is still being pulled, and how far. */
  private pulling = 0;
  private depth = 1;
  private readonly pull_ = new Spring(0, { freq: 5.2, damping: 0.42 });
  private readonly honk = new Spring(0, { freq: 7, damping: 0.16 });
  private honkAge = 9;
  private invite = 0;
  private scream = 0;
  private live = 0;
  private due = 1;
  private n = 0;

  /** Is this place on the cord? Generous: half a second can decide. */
  hit(x: number, y: number): boolean {
    const s = this.at.scale;
    return Math.hypot(x - this.grip.x, (y - this.grip.y) * 0.85) < 62 * s || (Math.abs(x - this.grip.x) < 30 * s && y < this.grip.y);
  }

  pull(): void {
    const goes = this.onPull() !== false;
    this.depth = goes ? 1 : 0.35;
    this.pulling = goes ? 0.26 : 0.09;
    if (goes) {
      this.honk.kick(34);
      this.honkAge = 0;
    }
  }
  /** The mouse takes hold of it. */
  grab(x: number, y: number): void {
    this.held = true;
    this.hand.x = x;
    this.hand.y = y;
    this.pull();
  }
  drag(x: number, y: number): void {
    this.hand.x = x;
    this.hand.y = y;
  }
  release(): void {
    this.held = false;
  }
  /** Something shook the street. */
  shake(k: number): void {
    this.px[NODES - 1]! -= 3.2 * k;
  }

  update(dt: number, m: HudModel): void {
    this.invite = approach(this.invite, m.boarding ? m.invite : 0, 0.2, dt);
    this.scream = approach(this.scream, m.scream ? 1 : 0, 0.03, dt);
    this.live = approach(this.live, m.mayPullAway ? 1 : 0, 0.15, dt);
    this.pulling -= dt;
    this.honkAge += dt;
    this.pull_.target = this.held && this.pulling > -0.25 ? this.depth : this.pulling > 0 ? this.depth : 0;
    this.pull_.step(dt);
    this.honk.step(dt);
    if (!this.ready) this.hang();
    this.left = Math.min(0.05, this.left + dt);
    while (this.left >= STEP) {
      this.left -= STEP;
      this.step();
    }
    const s = this.at.scale;
    const [ax, ay] = [this.x[NODES - 1]!, this.y[NODES - 1]!];
    const a = this.angle();
    this.grip.x = ax - Math.sin(a) * 58 * s;
    this.grip.y = ay + Math.cos(a) * 58 * s;
  }

  private get top(): { x: number; y: number } {
    return { x: this.at.x, y: this.at.y + 48 * this.at.scale };
  }
  private hang(): void {
    this.ready = true;
    const { x, y } = this.top;
    for (let i = 0; i < NODES; i++) {
      this.x[i] = this.px[i] = x;
      this.y[i] = this.py[i] = y + (this.at.length * this.at.scale * i) / (NODES - 1);
    }
  }
  /** The window has changed. */
  place(): void {
    this.ready = false;
  }

  private step(): void {
    const { x, y, px, py } = this;
    const end = NODES - 1;
    const long = (this.at.length * this.at.scale * (1 + 0.62 * Math.max(-0.1, this.pull_.value))) / end;
    // A nudge now and then: a little breeze, or the wish to be pulled.
    this.due -= STEP * (0.5 + 1.1 * this.invite);
    if (this.due < 0) {
      this.due = 1;
      this.n++;
      const side = this.n % 2 ? 1 : -1;
      px[end]! -= side * (0.12 + 0.42 * this.invite) * (1 - this.scream) * (0.8 + 0.4 * hash(this.n));
      if (this.invite > 0.3) py[end]! += 1.2 * this.invite;
    }
    const tug = clamp01(this.pull_.target);
    for (let i = 1; i < NODES; i++) {
      const drag = i === end ? 0.9945 : 0.985;
      // Nothing here is faster than the eye; and it does not leap up when it is let go.
      const vx = Math.max(-FAST, Math.min(FAST, (x[i]! - px[i]!) * drag * (1 - 0.06 * this.scream)));
      const vy = Math.max(-FAST * 0.4, Math.min(FAST, (y[i]! - py[i]!) * drag));
      px[i] = x[i]!;
      py[i] = y[i]!;
      x[i]! += vx;
      y[i]! += vy + GRAVITY * (1 + 5 * tug) * STEP * STEP;
    }
    const { x: tx, y: ty } = this.top;
    // The hand draws it a little to its side; it never gets far from where it is looked for.
    const far = 0.3 * (y[end]! - ty);
    if (this.held) x[end]! += Math.max(-1.5, Math.min(1.5, (Math.max(tx - far, Math.min(tx + far, this.hand.x)) - x[end]!) * 0.05));
    if (Math.abs(x[end]! - tx) > far) x[end]! += (tx + Math.sign(x[end]! - tx) * far - x[end]!) * 0.12;
    for (let k = 0; k < 14; k++) {
      x[0] = tx;
      y[0] = ty;
      for (let i = 1; i < NODES; i++) {
        const dx = x[i]! - x[i - 1]!;
        const dy = y[i]! - y[i - 1]!;
        const d = Math.hypot(dx, dy) || 1;
        // A rope: it holds, it does not push.
        const off = Math.max(0, d - long) / d;
        // The pear is heavy: it gives way least.
        const wa = i === 1 ? 0 : 0.5;
        const wb = i === 1 ? 1 : i === end ? 0.16 : 0.5;
        const sum = wa + wb;
        x[i - 1]! += (dx * off * wa) / sum;
        y[i - 1]! += (dy * off * wa) / sum;
        x[i]! -= (dx * off * wb) / sum;
        y[i]! -= (dy * off * wb) / sum;
      }
    }
  }

  private angle(): number {
    const i = NODES - 1;
    return Math.atan2(-(this.x[i]! - this.x[i - 3]!), this.y[i]! - this.y[i - 3]!);
  }

  draw(desk: Desk): void {
    const { back: b, art, time: t } = desk;
    const s = this.at.scale;
    const pts: number[] = [];
    // In the scream it trembles where it hangs: it must be easy to catch.
    const shiver = (i: number, k: number): number => (this.scream * 5 * s * i * Math.sin(t * k + i)) / (NODES - 1);
    for (let i = 0; i < NODES; i++) pts.push(this.x[i]! + shiver(i, 83), this.y[i]! + 0.4 * shiver(i, 67));
    b.ribbon(pts, 6.4 * s, INK);
    b.ribbon(pts, 3 * s, SUNFLOWER);
    // Twist of the rope.
    for (let i = 0; i < NODES - 1; i++) for (const u of [0.25, 0.75]) {
      const x = pts[i * 2]! + (pts[i * 2 + 2]! - pts[i * 2]!) * u;
      const y = pts[i * 2 + 1]! + (pts[i * 2 + 3]! - pts[i * 2 + 1]!) * u;
      b.ribbon([x - 4 * s, y + 2.6 * s, x + 4 * s, y - 2.6 * s], 1.1 * s, INK);
    }
    const h = this.honk.value;
    b.pic(art.pic.horn!, { x: this.at.x, y: this.at.y + 42 * s, rot: -0.02 * h + 0.03 * this.scream * Math.sin(t * 50), sx: s * (1 + 0.1 * h), sy: s * (1 - 0.06 * h) });
    if (this.honkAge < 0.34) {
      const u = this.honkAge / 0.34;
      for (let i = -1; i <= 1; i++) {
        const a = Math.PI + i * 0.42 - 0.02;
        const [r0, r1] = [(34 + 50 * u) * s, (34 + 50 * u + 46 * (1 - u)) * s];
        const [cx, cy] = [this.at.x - 84 * s, this.at.y + 32 * s];
        b.ribbon([cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1], [3 * s, 7 * (1 - u) * s + 1], INK);
      }
    }
    const a = this.angle() + 0.09 * this.scream * Math.sin(t * 71);
    const beat = this.invite * 0.05 * Math.max(0, Math.sin(t * 5.2)) + 0.08 * this.scream * (0.5 + 0.5 * Math.sin(t * 38));
    const big = s * (0.94 + beat + (this.hot ? 0.09 : 0) + 0.06 * this.live);
    const [x, y] = [pts[NODES * 2 - 2]!, pts[NODES * 2 - 1]!];
    // Rays round it: now would be a good moment; in the scream: NOW.
    const call = Math.max(ramp(this.invite, 0.45, 1) * 0.8, this.scream);
    if (call > 0.02 && this.pull_.value < 0.3) {
      const n = 9;
      for (let i = 0; i < n; i++) {
        const w = 0.5 + ((i + 0.5) / n) * (Math.PI * 2 - 1) - Math.PI / 2 + a;
        const k = 0.5 + 0.5 * Math.sin(t * (this.scream > 0.5 ? 30 : 7) + (i % 2) * Math.PI);
        const [r0, r1] = [(56 + 6 * k) * s, (56 + 6 * k + (12 + 16 * k) * call) * s];
        const q = [this.grip.x + Math.cos(w) * r0, this.grip.y + Math.sin(w) * r0, this.grip.x + Math.cos(w) * r1, this.grip.y + Math.sin(w) * r1];
        b.ribbon(q, [4.6 * s * call, 7 * s * call], INK);
        b.ribbon(q, [1.6 * s * call, 3.4 * s * call], PAPER);
      }
    }
    b.pic(art.pic.pear!, { x, y, rot: a, sx: big * (1 - 0.04 * clamp01(this.pull_.value)), sy: big * (1 + 0.08 * clamp01(this.pull_.value)) });
    if (this.showKey) {
      const k = Math.round((NODES - 1) * 0.42);
      const tag = desk.prints.get('enter', [-46, -10, 46, 36], (p) => void p.solid([-38, 3, -38, 3, 38, 0, 38, 0, 39, 29, 39, 29, -37, 32, -37, 32], PAPER, 4.4, { shade: 0.25, slip: 0.5 }).text('Enter', 0, 24.5, 25, INK, { font: 'Tabela Text' }));
      desk.backPrint.pic(tag, { x: pts[k * 2]!, y: pts[k * 2 + 1]!, rot: a * 0.7 + 0.05 * Math.sin(t * 2.1), sx: s });
    }
  }
}
