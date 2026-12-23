/**
 * Where a moment of the game lies on the sound card's clock. The two drift, and frames arrive unevenly, so the link is a slow
 * average; after a pause or a hitch it jumps, and `jumps` counts that so that a sequencer can start afresh.
 */
export class TimeLock {
  jumps = 0;
  /** Game seconds per real second. */
  speed = 1;
  /** The latest game time told. */
  game = 0;
  private anchorGame = 0;
  private anchorAudio = Number.NaN;

  /** Once per frame: "it is `game` in the game and `audio` on the sound card". */
  tell(game: number, audio: number, speed = 1): void {
    const err = audio - this.toAudio(game);
    if (!(Math.abs(err) < 0.06) || speed !== this.speed || game < this.game) {
      this.anchorAudio = audio;
      this.jumps++;
    } else {
      // Follow at 4% per frame: jitter of a frame moves the link by less than a millisecond.
      this.anchorAudio = this.toAudio(game) + err * 0.04;
    }
    this.anchorGame = game;
    this.game = game;
    this.speed = speed;
  }

  get ready(): boolean {
    return !Number.isNaN(this.anchorAudio);
  }

  /** Audio time, in seconds, at which the game reaches `game`. NaN before the sound has started. */
  toAudio(game: number): number {
    return this.anchorAudio + (game - this.anchorGame) / Math.max(1e-3, this.speed);
  }

  toGame(audio: number): number {
    return this.anchorGame + (audio - this.anchorAudio) * this.speed;
  }
}

/** The breath of the crowd: one bar of the music. In, then, from `exhale` on, out. */
export interface Breath {
  /** 0..1 through the bar */
  phase: number;
  /** Game seconds for one bar */
  period: number;
  /** Phase at which the exhale starts. 9/8 counted 2+2+2+3: the long beat starts at 6/9. */
  exhale: number;
}

export const newBreath = (): Breath => ({ phase: 0, period: 2.4, exhale: 6 / 9 });

/** How full the lungs are, 0..1. */
export function lungs(b: Breath): number {
  const p = b.phase - Math.floor(b.phase);
  const x = p < b.exhale ? p / b.exhale : 1 - (p - b.exhale) / (1 - b.exhale);
  return x * x * (3 - 2 * x);
}

/** How strongly air moves: 0..1 while breathing in, 0..-1 while breathing out. */
export function airflow(b: Breath): number {
  const p = b.phase - Math.floor(b.phase);
  return p < b.exhale ? Math.sin((Math.PI * p) / b.exhale) : -Math.sin((Math.PI * (p - b.exhale)) / (1 - b.exhale));
}

/** Game seconds until the bar next reaches `phase` (never 0, at most one period). */
export function until(b: Breath, phase: number): number {
  const d = (((phase - b.phase) % 1) + 1) % 1;
  return (d < 1e-9 ? 1 : d) * b.period;
}

/** The notes that ring in effects, so that they fit the music under them. */
export interface Tuning {
  /** Hz; the note that everything ends on. */
  tonic: number;
  /** Seven semitone steps within an octave. */
  steps: readonly number[];
}

/** Hicaz with a bright sixth, on D: the scale of the street band. */
export const HICAZ: Tuning = { tonic: 293.66, steps: [0, 1, 4, 5, 7, 9, 10] };

/** Frequency of the n-th note of the scale, counted from the tonic; may be negative or beyond the octave. */
export function note(t: Tuning, n: number): number {
  const k = t.steps.length;
  const oct = Math.floor(n / k);
  return t.tonic * 2 ** (oct + t.steps[n - oct * k]! / 12);
}
