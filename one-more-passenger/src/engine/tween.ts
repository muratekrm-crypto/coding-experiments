/** Tweens and delays on the game clock. Use these instead of setTimeout, CSS or promises: promises do not run inside a step. */
export type Ease = (t: number) => number;

export const ease = {
  linear: (t: number): number => t,
  inQuad: (t: number): number => t * t,
  outQuad: (t: number): number => 1 - (1 - t) * (1 - t),
  inOutQuad: (t: number): number => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)),
  inCubic: (t: number): number => t * t * t,
  outCubic: (t: number): number => 1 - (1 - t) ** 3,
  inOutCubic: (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - 4 * (1 - t) ** 3),
  outExpo: (t: number): number => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inBack: (t: number): number => t * t * (2.7 * t - 1.7),
  outBack: (t: number): number => 1 - (1 - t) ** 2 * (2.7 * (1 - t) - 1.7),
  outElastic: (t: number): number =>
    t <= 0 ? 0 : t >= 1 ? 1 : 1 + Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)),
} satisfies Record<string, Ease>;

type NumberKeys<T> = { [K in keyof T]-?: T[K] extends number ? K : never }[keyof T];
export type TweenGoal<T> = Partial<Record<NumberKeys<T>, number>>;

export interface TweenOpts {
  ease?: Ease;
  /** Seconds to wait first. The start values are read when the wait is over. */
  delay?: number;
  onUpdate?: () => void;
  onDone?: () => void;
}

interface Job {
  target: object | null;
  start: number;
  end: number;
  goal: [string, number, number][];
  begun: boolean;
  ease: Ease;
  onUpdate: (() => void) | undefined;
  onDone: (() => void) | undefined;
  dead: boolean;
}

/** Owns a set of tweens. `clock.onFrame((dt) => tweens.update(dt))` drives it. */
export class Tweens {
  private now = 0;
  private jobs: Job[] = [];

  /** Move numbers of `target` to `goal` in `seconds`. Returns a cancel function, which leaves the values where they are. */
  to<T extends object>(target: T, goal: TweenGoal<T>, seconds: number, opts: TweenOpts = {}): () => void {
    const entries = Object.entries(goal).map(([k, v]): [string, number, number] => [k, 0, v as number]);
    return this.add(target, entries, seconds, opts);
  }

  /** Call `fn` once after `seconds`. Returns a cancel function. */
  after(seconds: number, fn: () => void): () => void {
    return this.add(null, [], seconds, { onDone: fn });
  }

  /** Stop all tweens of this object where they are. */
  kill(target: object): void {
    for (const j of this.jobs) if (j.target === target) j.dead = true;
  }

  clear(): void {
    for (const j of this.jobs) j.dead = true;
    this.jobs = [];
  }

  get active(): number {
    return this.jobs.filter((j) => !j.dead).length;
  }

  /** Seconds. Ends fall at their exact time, in order, also when several are inside one dt; so chains do not drift. */
  update(dt: number): void {
    const until = this.now + dt;
    for (let guard = 0; ; guard++) {
      if (guard > 10000) throw new Error('Tweens: endless chain of zero-length tweens');
      let next: Job | undefined;
      for (const j of this.jobs) {
        const at = j.begun ? j.end : j.start;
        if (!j.dead && at <= until && (!next || at < (next.begun ? next.end : next.start))) next = j;
      }
      if (!next) break;
      if (!next.begun) {
        this.now = Math.max(this.now, next.start);
        this.begin(next);
      } else {
        this.now = Math.max(this.now, next.end);
        next.dead = true;
        this.apply(next, 1);
        next.onDone?.();
      }
    }
    this.now = until;
    for (const j of [...this.jobs]) {
      if (!j.dead && j.begun) this.apply(j, j.ease((until - j.start) / (j.end - j.start)));
    }
    this.jobs = this.jobs.filter((j) => !j.dead);
  }

  private add(target: object | null, goal: [string, number, number][], seconds: number, opts: TweenOpts): () => void {
    const start = this.now + Math.max(0, opts.delay ?? 0);
    const job: Job = {
      target,
      goal,
      start,
      end: start + Math.max(0, seconds),
      begun: false,
      ease: opts.ease ?? ease.outCubic,
      onUpdate: opts.onUpdate,
      onDone: opts.onDone,
      dead: false,
    };
    if (!opts.delay) this.begin(job);
    this.jobs.push(job);
    return () => void (job.dead = true);
  }

  private begin(job: Job): void {
    job.begun = true;
    const t = job.target as Record<string, number> | null;
    if (t) for (const g of job.goal) g[1] = t[g[0]]!;
  }

  private apply(job: Job, k: number): void {
    const t = job.target as Record<string, number> | null;
    if (t) for (const [key, from, to] of job.goal) t[key] = k === 1 ? to : from + (to - from) * k;
    job.onUpdate?.();
  }
}
