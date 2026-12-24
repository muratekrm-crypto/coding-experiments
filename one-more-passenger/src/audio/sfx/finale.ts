import type { AudioEngine } from '../engine.ts';
import { CitySounds } from './act4.ts';
import type { Recipe } from './bank.ts';
import type { Where } from './desk.ts';
import { clamp, dB, lerp, num, smooth, VOICE_SR } from './dsp.ts';
import * as last from './last.ts';
import { Loop, type Layer } from './loops.ts';
import { HICAZ, note } from './timing.ts';

/** The takes of the ending, for the bank. */
export const THE_END = {
  gust: { n: 1, sr: VOICE_SR, loop: true, make: (r) => last.gust(r) },
  bag: { n: 2, sr: VOICE_SR, make: (r, i) => last.bag(r, i) },
  cab: { n: 5, sr: VOICE_SR, make: (r, i) => last.cab(r, i) },
  shoe: { n: 6, sr: VOICE_SR, make: (r, i) => last.shoe(r, i) },
  lungful: { n: 1, sr: VOICE_SR, make: (r) => last.lungful(r) },
  tyres: { n: 1, sr: VOICE_SR, loop: true, make: (r) => last.tyres(r) },
  inecek: { n: 2, sr: VOICE_SR, make: (r, i) => last.inecek(r, i) },
  groan: { n: 1, sr: VOICE_SR, make: (r) => last.groan(r) },
  pouring: { n: 1, sr: VOICE_SR, loop: true, make: (r) => last.pouring(r) },
} as const satisfies Record<string, Recipe>;

/** Levels in dB, all in one place. Takes come equally loud. */
const MIX = { gust: -7, bag: -7, cab: -9, shoe: -13, keys: -17, pop: 0, lungful: 1.5, tyres: -11, creak: -14, inecek: -12, deep: -18.5, groan: 3, open: -5, pouring: -6, squelch: -10 } as const;

/**
 * The end as it was meant, in seconds after the last shove. The picture may take longer over any of it; only the order matters, and that there is really nothing
 * between `rolls` and `calls` but the wheels and the wind.
 */
export const ENDING_SOUND = {
  /** `lastShove`; and `million` with it, which draws its breath then. */
  shove: 0,
  /** That breath is out. From here on nothing. */
  silence: 7.2,
  /** `rolling`, first slowly. */
  rolls: 10,
  /** `inecekVar`. By then the bus has almost stopped: `rolling` at 0.1 or so, from a second before. */
  calls: 17,
  /** `sighOfAMillion`, after a moment in which a million people think that they have misheard. */
  sigh: 19.6,
  /** `pouring`, and `music.credits()`. */
  door: 24,
} as const;

/** Wind, or feet: one loop with a level, a pitch and a colour. */
class Weather extends Loop {
  private readonly main: Layer;
  private readonly lid: BiquadFilterNode;
  constructor(audio: AudioEngine, private readonly what: 'gust' | 'tyres' | 'pouring', w: Where) {
    super(audio, 'effects', { inside: w.inside });
    this.lid = this.own(new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: 2000, Q: 0 }));
    this.lid.connect(this.level);
    this.main = this.layer(what, this.lid, 1, 0.8);
  }
  set(force: number, x: number | undefined, gain: number): void {
    const f = clamp(force), [lo, hi, slow, fast] = ({ gust: [900, 3200, 0.85, 1.15], tyres: [700, 2600, 0.45, 1.5], pouring: [1500, 7000, 0.92, 1.06] } as const)[this.what];
    this.to(this.lid.frequency, lerp(lo, hi, f), 0.25);
    this.to(this.main.src.playbackRate, lerp(slow, fast, f), 0.25);
    this.to(this.level.gain, dB(MIX[this.what] + gain + lerp(-12, 0, f ** 0.7)) * smooth(0, 0.08, f), 0.25);
    this.at(x);
  }
}

/** The ending. The core has nothing to say after `over`, so whoever draws it calls these; `ENDING_SOUND` has the times. Stop the music first: `music.end(1.2)`. */
export class EndSounds extends CitySounds {
  private readonly going = new Map<'gust' | 'tyres' | 'pouring', Weather>();
  private nextSpring = 0;
  private blowing = false;

  /** The wind in the empty street, as long as it is empty. `force` 0..1; each value until the next call, 0 ends it. */
  breeze({ force = 0.5, ...w }: { force?: number } & Where = {}): void {
    this.weather('gust', force, w);
  }
  /** A plastic bag goes by, from `x` to `toX` in about two hops. */
  bag({ toX, ...w }: { toX?: number } & Where = {}): void {
    const x = w.x ?? 700, d = w.delay ?? 0;
    this.shot('bag', MIX.bag, { ...w, x }, { i: 0, rank: 3, max: 2 });
    this.shot('bag', MIX.bag - 2, { ...w, x: toX ?? x + 420, delay: d + 1.45 }, { i: 1, rank: 3, max: 2 });
  }
  /**
   * The driver: `brake` (the handbrake; now it is serious), `seat`, `door`, `down` (two feet on the ground, and the door shuts), `step`, `jacket` (straightens it, in the queue).
   * A walk is one `step` for each step that is drawn: `n` counts them, so that left is not right.
   */
  driver({ what = 'step', n = 0, ...w }: { what?: 'brake' | 'seat' | 'door' | 'down' | 'step' | 'jacket'; n?: number } & Where = {}): void {
    const d = w.delay ?? 0, foot = Math.abs(Math.floor(num(n))), at = { brake: 0, seat: 1, door: 2, jacket: 4 } as const;
    if (what === 'step') return void this.shot('shoe', MIX.shoe, w, { i: (foot % 2) + 2 * this.audio.rng.int(3), rank: 4, max: 4, vary: 0.4 });
    if (what === 'down') {
      for (const k of [0, 1]) this.shot('shoe', MIX.shoe + 4, { ...w, delay: d + 0.19 * k }, { i: k, rate: 0.85, rank: 4, max: 4 });
      return void this.shot('cab', MIX.cab, { ...w, delay: d + 0.85 }, { i: 3, rank: 5, max: 3, vary: 0.3 });
    }
    this.shot('cab', MIX.cab - (what === 'jacket' ? 7 : 0), w, { i: at[what], rank: 5, max: 3, vary: 0.3 });
    // The keys stay in.
    if (what === 'seat') for (let k = 0; k < 4; k++) this.shot('tine', MIX.keys - k, { ...w, delay: d + 0.7 + 0.05 * k }, { rate: 2.1 + 0.23 * ((k * 2) % 3), rank: 1, max: 8 });
  }

  /**
   * The last shove. The first good sound the game ever made, that very take at that very pitch, whatever act it is by now; quite alone, and nearer than anything has been.
   * Everything else that is going on ends, but for the wind.
   */
  lastShove(w: Where = {}): void {
    this.blowing = true;
    this.alone();
    this.blowing = false;
    this.shot('popPerfect', MIX.pop, { ...w, inside: true }, { i: 0, rate: note(HICAZ, 9) / 806, vary: 0, rank: 9 });
  }
  /** A million people draw one breath, have it, and let it go. 6.6 s; call it with the last shove, it comes a moment later by itself. */
  million(w: Where = {}): void {
    this.shot('lungful', MIX.lungful, { ...w, x: undefined, inside: true, delay: (w.delay ?? 0) + 0.55 }, { rank: 9, max: 1, vary: 0 });
  }

  /** The bus rolls off with nobody at the wheel: tyres, no engine, and now and then a spring. `speed` 0..1; each value until the next call, 0 ends it. */
  rolling({ speed = 0.4, ...w }: { speed?: number } & Where = {}): void {
    this.weather('tyres', speed, w);
    if (this.audio.on && speed > 0.05 && this.audio.now > this.nextSpring) {
      this.nextSpring = this.audio.now + this.audio.rng.range(1.6, 3.4);
      this.shot('creak', MIX.creak, w, { i: this.audio.rng.int(3), rate: 0.7, dull: 1800, rank: 1, max: 1 });
    }
  }

  /**
   * "Inecek var!" One tiny voice from the bottom of a bus with a million people on top: small, dull, and yet the only thing there is. `again`: once more, a little nearer.
   * About 1.6 s. There must be nothing else, so it ends the wheels' creaking and holds the wind down.
   */
  inecekVar({ again = false, ...w }: { again?: boolean } & Where = {}): void {
    const i = again ? 1 : 0, g = again ? 3 : 0, p = { ...w, inside: true };
    this.nextSpring = this.audio.now + 5;
    this.shot('inecek', MIX.inecek + g, p, { i, rate: 1, dull: again ? 3900 : 3000, vary: 0, rank: 9, max: 2 });
    // The belly it is in answers, late and dark.
    for (const [at, k, hz] of [[0.09, 0, 700], [0.21, -4, 480]] as const) this.shot('inecek', MIX.deep + g + k + 5, { ...p, x: (w.x ?? 960) + (k ? -500 : 500), delay: (w.delay ?? 0) + at }, { i, rate: 1, dull: hz, vary: 0, rank: 8, max: 4 });
  }

  /** So be it. One begins, and then a million of them sigh; and the door opens. 5 s. */
  sighOfAMillion(w: Where = {}): void {
    const d = w.delay ?? 0;
    this.shot('groan', MIX.groan, { ...w, x: undefined, inside: true }, { rank: 9, max: 1, vary: 0 });
    this.shot('cab', MIX.open - 3, { ...w, delay: d + 3.5 }, { i: 2, rate: 0.9, rank: 6, max: 3, vary: 0 });
    this.shot('uncork', MIX.open, { ...w, delay: d + 4.95 }, { i: 1, rank: 7, max: 1, vary: 0 });
  }
  /** Everybody gets out, by one door. `flow` 0..1; each value until the next call, 0 ends it. Under the credits 0.4 is plenty. */
  pouring({ flow = 0.7, ...w }: { flow?: number } & Where = {}): void {
    this.weather('pouring', flow, w);
  }

  /** `silence`, which is the affair of `Sfx`. */
  protected alone(): void {}

  protected override hush(fade: number): void {
    super.hush(fade);
    for (const [what, v] of this.going) {
      if (what === 'gust' && this.blowing) continue;
      v.stop(fade);
      this.going.delete(what);
    }
  }

  private weather(what: 'gust' | 'tyres' | 'pouring', force: number, w: Where): void {
    let v = this.going.get(what);
    if (v?.dead) v = undefined;
    if (!(force > 0)) {
      v?.stop(0.6);
      this.going.delete(what);
    } else if (this.audio.on) {
      if (!v) this.going.set(what, (v = new Weather(this.audio, what, w)));
      v.set(force, w.x, w.gain ?? 0);
    }
  }
}
