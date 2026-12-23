import { T } from './tune.ts';

/** The strain of design §2, shared by all takes: steady pressure + fading shock, breathing, and one last scream. No dice. */
export class Trip {
  aboard = 0;
  shock = 0;
  /** Leaning on somebody right now, 0..1. */
  lean = 0;
  /** Seconds since the first bar began. */
  time = 0;
  /** Seconds of the scream so far, or -1. */
  scream = -1;
  /** Quality of the last shove (1 = right on the exhale), and what it cost. */
  last = { quality: 0, shock: 0, phase: 0 };

  reset(aboard: number): void {
    this.aboard = aboard;
    this.shock = 0;
    this.lean = 0;
    this.scream = -1;
  }

  /** Place in the bar, 0..1. */
  get phase(): number {
    return (this.time / T.breath.bar) % 1;
  }
  /** +1 = lungs full, -1 = empty. */
  get air(): number {
    const { hold, out } = T.breath;
    const p = this.phase;
    if (p < hold) return -1 + 2 * ease(p / hold);
    if (p < out) return 1;
    return 1 - 2 * ease((p - out) / 0.13);
  }
  get fill(): number {
    return this.aboard / T.room;
  }
  get steady(): number {
    const { steady, power, swing } = T.strain;
    const x = this.fill;
    return steady * Math.pow(x, power) + swing * x * x * this.air;
  }
  get strain(): number {
    return this.scream >= 0 ? 1 : this.steady + this.shock + T.strain.lean * this.lean * (0.3 + this.fill);
  }

  /** How good is this moment for a shove? 1 = everybody is thin, 0 = everybody is full of air. */
  quality(phase = this.phase): number {
    const { goodFrom, goodTo, soft } = T.breath;
    return ease((phase - goodFrom + soft) / soft) * (1 - ease((phase - goodTo) / soft));
  }

  /** One more, now. `weight` = how rough it is. Returns the shock it made. */
  shove(weight = 1): number {
    const s = T.strain;
    const quality = this.quality();
    const shock = (s.shove + s.shoveFull * this.fill) * (s.onInhale + (s.onExhale - s.onInhale) * quality) * weight;
    this.shock += shock;
    this.last = { quality, shock, phase: this.phase };
    return shock;
  }

  /** Returns true when it bursts. */
  step(dt: number, open: boolean): boolean {
    this.time += dt;
    this.shock *= Math.pow(2, -dt / T.strain.halfLife);
    if (!open) return false;
    if (this.scream < 0) {
      if (this.strain >= 1) this.scream = 0;
      return false;
    }
    this.scream += dt;
    return this.scream >= T.strain.scream;
  }

  /** ×1 when comfortable, ×3 at the edge. */
  get cram(): number {
    const { cram, crampedFrom } = T.fare;
    return 1 + cram * Math.pow(Math.min(1, Math.max(0, (this.fill - crampedFrom) / (1.02 - crampedFrom))), 1.4);
  }
}

function ease(t: number): number {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return k * k * (3 - 2 * k);
}
