/**
 * The rod: a long screwdriver with its blade on a piece of the engine and its handle on the bone
 * behind your ear. No air, no room. What happens right under the blade is all there, down to the
 * weight of each blow; what has come through iron has lost its edge, and the further the more.
 */
import { CHUNK, Diffuser, Rand, lowpass, pole, sane } from './core.ts';
import type { Voice } from './core.ts';
import { Blows, Body } from './noise-bodies.ts';
import type { Piece } from './noise-bodies.ts';
import { Glide, Seat } from './noise-seat.ts';
import type { Note, NoiseVoiceKind } from './noise-source.ts';

export interface RodNote extends Note {
  /** What is left of it on the way through the metal to the blade, 0 to 1. */
  share: number;
}

export interface RodParams {
  /** Counts up with every new place, 0: held in the air. */
  touch: number;
  /** What the blade stands on. */
  piece: Piece;
  notes: readonly (RodNote | null)[];
}

export const ROD_OUTPUTS = ['rod'] as const;
export const ROD_SEATS = 10;

/** How much faster it gets quieter than the simulation's share says: ears are less exact than numbers. */
export const STEEP = 1.5;
/** Hz up to which a blow gets through: all of it from below the blade, less and less from far away. */
export function clear(share: number): number {
  return 350 + 9600 * share ** 2.2;
}

/**
 * Iron carries what is deep and goes on for long far better than air does. Without this a humming
 * wheel would drown at the blade what in the air is its equal.
 */
const BONE: Readonly<Partial<Record<NoiseVoiceKind, number>>> = {
  tick: 2.2, knock: 0.55, growl: 0.9, hum: 0.42, whine: 0.5, clunk: 0.9, rattle: 0.8, pop: 0.8, squeal: 0.8, hiss: 1.6, scrape: 1.1,
};

/** A squeal is one clean tone, and metal passes on a tone it can sing with where it swallows a blow. */
const TONE: Readonly<Partial<Record<NoiseVoiceKind, number>>> = { squeal: 3, whine: 2 };

export class Rod implements Voice<RodParams> {
  readonly outputs = ROD_OUTPUTS;

  readonly #rate: number;
  readonly #rand = new Rand(4711);
  readonly #seats: readonly Seat[];
  readonly #shares: readonly Glide[];
  /** Two low-passes and the bone per seat. */
  readonly #s = new Float64Array(ROD_SEATS * 4);
  readonly #dry = new Float64Array(CHUNK);
  readonly #lost = new Float64Array(CHUNK);
  readonly #sum = new Float64Array(CHUNK);
  readonly #iron: Diffuser;
  readonly #body: Body;
  readonly #taps: Blows;
  #touch = 0;
  #wanted = 0;
  #piece: Piece = { metal: 'iron', size: 0.3 };
  /** 1 while the blade is on the metal. */
  #open = 0;
  #rest = 1;
  /** Two low-passes, a slow wander and the pulse of the hand. */
  readonly #hand = new Float64Array(5);

  constructor(rate: number) {
    this.#rate = rate;
    this.#seats = Array.from({ length: ROD_SEATS }, (_, k) => new Seat(rate, 0x2a3 + 1409 * k));
    this.#shares = this.#seats.map(() => new Glide(rate, 0.02, 0));
    this.#iron = new Diffuser(rate, [2.3, 3.9, 6.7], 0.5);
    this.#body = new Body(rate);
    this.#taps = new Blows(rate);
  }

  set({ touch, piece, notes }: Partial<RodParams>): void {
    if (touch !== undefined && Number.isFinite(touch)) this.#wanted = touch;
    if (piece !== undefined) this.#piece = piece;
    if (notes === undefined) return;
    this.#seats.forEach((seat, k) => {
      const note = notes[k] ?? null;
      seat.set(note);
      if (note !== null) this.#shares[k]!.set(sane(note.share, 0, 1, 0));
    });
  }

  render(out: readonly Float32Array[], n: number): void {
    for (let at = 0; at < n; at += CHUNK) this.#chunk(out[0]!, at, Math.min(CHUNK, n - at));
  }

  #chunk(out: Float32Array, at: number, n: number): void {
    const step = n / (0.012 * this.#rate);
    const from = this.#open;
    if (this.#wanted !== this.#touch) {
      this.#open = Math.max(0, from - step);
      if (from === 0) {
        this.#touch = this.#wanted;
        if (this.#touch > 0) this.#land();
      }
    } else if (this.#touch > 0) this.#open = Math.min(1, from + step);
    // In the air it is a stick of wood and steel.
    if (this.#touch === 0 && from === 0) {
      this.#rest += n;
      if (this.#rest > 0.3 * this.#rate) return;
    } else this.#rest = 0;

    const dry = this.#dry;
    const lost = this.#lost;
    dry.fill(0, 0, n);
    lost.fill(0, 0, n);
    for (let k = 0; k < this.#seats.length; k++) this.#seat(k, n);
    this.#iron.run(lost, n);
    const sum = this.#sum;
    sum.fill(0, 0, n);
    for (let i = 0; i < n; i++) dry[i] = dry[i]! + 0.9 * lost[i]!;
    this.#taps.run(dry, n);
    // The piece under the blade rings along with whatever reaches it.
    this.#body.run(dry, sum, n);
    this.#hold(n);
    for (let i = 0; i < n; i++) {
      const open = from + ((this.#open - from) * (i + 1)) / n;
      out[at + i] = out[at + i]! + firm((0.8 * dry[i]! + 0.5 * sum[i]!) * open);
    }
  }

  /** The blade meets the metal. */
  #land(): void {
    this.#body.clear();
    this.#body.tune(this.#piece);
    this.#taps.add(0, 0.09, 0.5);
    this.#taps.add(0.004 * this.#rate, 0.03, 1.2);
    for (const share of this.#shares) share.jump();
  }

  #seat(k: number, n: number): void {
    const seat = this.#seats[k]!;
    const share = this.#shares[k]!;
    share.run(n);
    if (!seat.run(n)) return;
    const { metal, source: { gas, force } } = seat;
    const s = this.#s;
    const j = k * 4;
    const near = share.now;
    const edge = lowpass(clear(near) * (TONE[seat.kind] ?? 1), this.#rate);
    const deep = lowpass(210, this.#rate);
    // From close by, the blow itself comes up the steel into the bone.
    const bone = BONE[seat.kind] ?? 1;
    const weight = 0.9 * near * near * bone;
    const wander = 1 - near;
    const dry = this.#dry;
    const lost = this.#lost;
    const g0 = bone * share.from ** STEEP;
    const g1 = bone * near ** STEEP;
    const slope = (g1 - g0) / n;
    let a = s[j]!;
    let b = s[j + 1]!;
    let c = s[j + 2]!;
    let d = s[j + 3]!;
    for (let i = 0; i < n; i++) {
      const push = gas[i]!;
      a += edge * ((metal[i]! + 0.6 * push) * (g0 + slope * (i + 1)) - a);
      b += edge * (a - b);
      c += deep * (force[i]! + push - c);
      d += deep * (c - d);
      dry[i] = dry[i]! + b * near + weight * (c - d);
      lost[i] = lost[i]! + b * wander;
    }
    s[j] = Math.abs(a) < 1e-20 ? 0 : a;
    s[j + 1] = Math.abs(b) < 1e-20 ? 0 : b;
    s[j + 2] = Math.abs(c) < 1e-20 ? 0 : c;
    s[j + 3] = Math.abs(d) < 1e-20 ? 0 : d;
  }

  /** Your own hand on the wood: skin, a little unrest, and the blood in your ear. */
  #hold(n: number): void {
    const h = this.#hand;
    const dry = this.#dry;
    const rand = this.#rand;
    const per = this.#rate / n;
    h[2] = h[2]! + pole(0.4, per) * (14 * rand.bell() - h[2]!);
    h[3] = (h[3]! + 1.15 / per) % 1;
    // Lub-dub.
    const beat = Math.exp(-(((h[3]! - 0.1) / 0.035) ** 2)) + 0.6 * Math.exp(-(((h[3]! - 0.4) / 0.04) ** 2));
    const skin = lowpass(420, this.#rate);
    const blood = lowpass(70, this.#rate);
    const rub = 0.004 * Math.max(0.2, 1 + 0.8 * h[2]!);
    for (let i = 0; i < n; i++) {
      const x = rand.white();
      h[0] = h[0]! + skin * (x - h[0]!);
      h[1] = h[1]! + blood * (x - h[1]!);
      dry[i] = dry[i]! + h[0]! * rub + h[1]! * beat * 0.05;
    }
  }
}

/** A hand can only be shaken so hard: the hardest blows are felt as weight, not as height. */
function firm(x: number): number {
  return x / Math.sqrt(1 + 14 * x * x);
}
