/** How the camera moves through the windows, one after another. Pure numbers. */

/** 0 = the window as it is in the belly, 1 = one leans in it, with its rubber round one's neck. A little less and a little more is overshoot. */
export interface Gate {
  at: number;
  speed: number;
}

export type Step = 'glass' | 'grip' | 'pop' | 'home';
/** What the camera has done: for sound and for whatever jumps with it. `level` = the world behind that window. */
export interface WayNews {
  what: Step;
  level: number;
  way: 'in' | 'out';
}

/** From here to there the rubber holds on to whoever squeezes through. */
export const GRIP = { from: 0.76, to: 0.92 } as const;
/** The way out: it lets go here. */
const LOOSE = 0.83;
/** Outside one arrives on a spring from here on. */
const NEAR = 0.24;
/** The panes slide open. */
const GLASS = 0.3;
/** In front of a window behind which nothing is painted yet, one waits here. */
const WAIT = 0.34;
/** How long the flights last at rate 1 until one can work again: as long as the rules give the hand (`DIVE` in core/data/act3). */
export const SECONDS = { in: 0.9, out: 0.7 } as const;
/** A burst does not ask. */
const THROWN = 2.6;
const SLICE = 1 / 480;

const line = (s: number, ...p: readonly (readonly [number, number])[]): number => {
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1]!, p[i]!];
    if (s <= b[0]) return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (s - a[0]) / (b[0] - a[0])));
  }
  return p[p.length - 1]![1];
};
/** Speed on the way in, in windows a second: it takes heart, sticks, and is through. */
const inward = (s: number): number => line(s, [0, 1.75], [0.3, 2.65], [0.66, 2.5], [GRIP.from + 0.05, 1.05], [GRIP.to, 1.2]);
/** And back: first the rubber stretches with us, then it lets go. */
const outward = (s: number): number => -line(s, [NEAR, 1.9], [0.5, 2.9], [LOOSE - 0.1, 2.9], [LOOSE, 1.25], [0.97, 1], [1, 1.5]);

/**
 * A chain of windows. Every one has a place and a speed of its own, so that nothing ever jumps: whoever turns round halfway is slowed
 * down and pulled back, and on the way through two of them the second begins while the first still swings.
 */
export class Way {
  readonly gates: readonly Gate[];
  /** The level one wants to be on. */
  to = 0;
  /** Stand so near before the next window, 0 = at home: only to look. */
  peek = 0;
  /** Is there something behind the window to this level? */
  open: (level: number) => boolean = () => true;
  readonly news: WayNews[] = [];
  private rate = 1;
  private rude = false;
  private rested = true;

  constructor(readonly count: number) {
    this.gates = Array.from({ length: count }, () => ({ at: 0, speed: 0 }));
  }

  gate(level: number): Gate {
    return this.gates[level - 1]!;
  }
  /** The level as a number that glides: 0.4 = on the way into the first window. */
  get deep(): number {
    return this.gates.reduce((n, g) => n + Math.max(0, Math.min(1, g.at)), 0);
  }
  /** Everything stands still. */
  get still(): boolean {
    return this.gates.every((g, i) => Math.abs(g.at - (i < this.to ? 1 : 0)) < 0.002 && Math.abs(g.speed) < 0.02);
  }

  /** Go there, from wherever one is. `seconds`: as the event `dived` says; 0 = thrown out. */
  go(to: number, seconds?: number): void {
    to = Math.max(0, Math.min(this.count, to));
    const { deep } = this;
    const down = to > deep;
    this.rude = seconds === 0;
    this.rate = this.rude ? THROWN : Math.max(0.6, Math.min(3, (down ? SECONDS.in : SECONDS.out) / (seconds ?? (down ? SECONDS.in : SECONDS.out))));
    this.to = to;
    this.rested = false;
    // The first frame already answers.
    const i = this.gates.findIndex((g, k) => (down ? k < to && g.at < 0.5 : k >= to && g.at > 0.5 && !(this.gates[k + 1] && this.gates[k + 1]!.at > 0.5)));
    const g = this.gates[i];
    if (!g || this.waits(i, down)) return;
    if (down) g.speed = Math.max(g.speed, Math.abs(g.speed) < 0.4 ? inward(0) * this.rate : g.speed);
    else g.speed = Math.min(g.speed, Math.abs(g.speed) < 0.4 ? outward(1) * this.rate : g.speed);
  }

  /** Lean towards the next window (> 0) or away from the one we are in (< 0), and come back. In windows a second. */
  lean(k: number): void {
    const g = this.gates[k > 0 ? this.to : this.to - 1];
    if (g) g.speed = Math.max(-1.6, Math.min(2.4, g.speed + k));
  }
  /** Be there at once: a loaded game. */
  set(to: number): void {
    this.to = to;
    this.rested = true;
    this.news.length = 0;
    this.gates.forEach((g, i) => Object.assign(g, { at: i < to ? 1 : 0, speed: 0 }));
  }

  /** One does not go through the second window before one is through the first, nor out of the first while one hangs in the second. */
  private waits(i: number, down: boolean): boolean {
    if (down) return i > 0 && this.gates[i - 1]!.at < GRIP.to;
    const next = this.gates[i + 1];
    return !!next && next.at > NEAR;
  }

  step(dt: number): void {
    if (dt <= 0) return;
    const n = Math.max(1, Math.ceil(dt / SLICE - 1e-6));
    for (let k = 0; k < n; k++) this.gates.forEach((g, i) => this.move(g, i, dt / n));
    if (!this.rested && this.still) {
      this.rested = true;
      this.news.push({ what: 'home', level: this.to, way: 'in' });
    }
    if (this.news.length > 24) this.news.splice(0, this.news.length - 24);
  }

  private move(g: Gate, i: number, dt: number): void {
    const down = i < this.to;
    const goal = down ? 1 : 0;
    const was = g.at;
    const h = dt * this.rate;
    let a = 0;
    const spring = (to: number, freq: number, damping: number): number => {
      const w = 6.2832 * freq;
      return w * w * (to - g.at) - 2 * damping * w * v;
    };
    // At another rate time itself runs faster, for this gate alone.
    let v = g.speed / this.rate;
    const field = (want: number): number => (want - v) / (this.rude ? 0.02 : 0.05);
    if (this.waits(i, down)) a = spring(down ? 0 : 1, 2, 0.6);
    else if (down) {
      if (g.at >= GRIP.to) a = spring(1, 1.75, 0.42);
      else if (!this.open(i + 1) && g.at > 0.12) a = spring(WAIT, 1.6, 0.7);
      else a = field(inward(g.at));
    } else if (this.peek > 0 && i === this.to) a = spring(this.peek, 0.85, 0.72);
    else if (g.at <= NEAR) a = spring(0, 1.7, 0.74);
    else a = field(outward(g.at));
    v += a * h;
    // Leaning against it, one does not fall through.
    g.at = Math.max(-0.05, Math.min(1.2, g.at + v * h));
    if (goal === 1 && was < GRIP.to && g.at >= GRIP.to) v = Math.max(v, 1.15) + 0.55;
    if (goal === 0 && was > LOOSE && g.at <= LOOSE) v = Math.min(v, -1.2) - 0.9;
    g.speed = v * this.rate;
    const cross = (at: number, up: Step | null, back: Step | null): void => {
      if (was < at && g.at >= at && up && down) this.news.push({ what: up, level: i + 1, way: 'in' });
      if (was > at && g.at <= at && back && !down) this.news.push({ what: back, level: i + 1, way: 'out' });
    };
    cross(GLASS, 'glass', 'glass');
    cross(GRIP.from, 'grip', null);
    cross(0.99, null, 'grip');
    cross(GRIP.to, 'pop', null);
    cross(LOOSE, null, 'pop');
  }
}

/** How hard the rubber holds on, 0..1: only while something moves through it. */
export function gripOf(g: Gate): number {
  const x = (g.at - 0.62) / 0.3;
  const bell = x <= 0 || g.at >= 1.02 ? 0 : g.at < GRIP.to ? Math.sin(Math.min(1, x) * Math.PI * 0.5) ** 2 : Math.max(0, 1 - (g.at - GRIP.to) / 0.1);
  return bell * Math.min(1, Math.abs(g.speed) / 0.8);
}
