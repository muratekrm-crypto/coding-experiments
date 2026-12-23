/**
 * Struck things. A phrase is a handful of bodies and a list of blows on them: a bolt in a tray is
 * two bodies that meet nine times. A blow is a short push, as long as the two things touch, or a
 * rub when it is made of grain. The bodies do the rest and ring until they fade.
 *
 * Everything in a phrase is on the audio clock, so what follows a blow follows it exactly.
 */
import { CHUNK, Rand, sane } from './core.ts';
import { HELD, TONES, ring, tones } from './hit-bodies.ts';
import type { Body } from './hit-bodies.ts';

export interface Blow {
  /** Seconds after the phrase begins. */
  at: number;
  /** Which body of the phrase. Two things that meet are two blows at the same time. */
  body: number;
  /** About how high the wave gets: 0.3 is a bolt cracking loose, 0.03 a clink. */
  level: number;
  /** Seconds of contact, see `contact`. */
  width: number;
  /** 0 is a clean knock, 1 is nothing but grit and fibres. */
  grain?: number;
  /** Where in its width the push is strongest. */
  rise?: number;
  /** Where the body is struck, 0 to 1. Every place wakes other tones. */
  place?: number;
  /** From now on the body is held this firmly. */
  grip?: number;
}

export interface Phrase {
  /** Rises from phrase to phrase; each number is played once. */
  id: number;
  bodies: readonly Body[];
  blows: readonly Blow[];
}

export interface HitParams {
  /** The latest phrases. Old ones may still be in it, so that none gets lost on the way here. */
  phrases: readonly Phrase[];
}

export const HIT_OUTPUTS = ['hit'] as const;

/** Bodies that can ring at once in one voice, and blows that can wait for their turn. */
const SLOTS = 24;
const BLOWS = 192;
/** A tone weaker than this is over: 90 dB below full. */
const OVER = 3e-5 ** 2;
/** From here on the wave is bent, so that two at once still stay below half of full scale. */
const KNEE = 0.24;
const CEILING = 0.43;

/** The last bend in the way out of both voices of the hands. */
export function soften(x: number): number {
  const high = Math.abs(x);
  return high <= KNEE ? x : Math.sign(x) * (KNEE + (CEILING - KNEE) * Math.tanh((high - KNEE) / (CEILING - KNEE)));
}

/**
 * What is left of a sound that has to make room for another. It swings to rest within a few
 * milliseconds from where it was and the way it was going, so nobody hears it being cut.
 */
export class Remains {
  /** Place and pace. */
  readonly #state = new Float64Array(2);
  readonly #pull: number;

  constructor(sampleRate: number) {
    this.#pull = 1 / (0.0012 * sampleRate);
  }

  add(now: number, before: number): void {
    this.#state[0]! += now;
    this.#state[1]! += now - before;
  }

  get over(): boolean {
    return this.#state[0] === 0 && this.#state[1] === 0;
  }

  next(): number {
    const pull = this.#pull;
    const place = this.#state[0]!;
    const pace = this.#state[1]! - pull * (2 * this.#state[1]! + pull * place);
    const there = place + pace;
    const still = Math.abs(there) + Math.abs(pace) < 1e-8;
    this.#state[0] = still ? 0 : there;
    this.#state[1] = still ? 0 : pace;
    return there;
  }
}

export class Hit {
  readonly outputs = HIT_OUTPUTS;
  readonly #rate: number;
  readonly #chance = new Rand(0x51a7);
  readonly #tones = tones();
  #last = 0;
  /** Samples rendered so far. */
  #now = 0;

  // One row of TONES per slot.
  readonly #c1 = new Float64Array(SLOTS * TONES);
  readonly #c2 = new Float64Array(SLOTS * TONES);
  readonly #b = new Float64Array(SLOTS * TONES);
  readonly #u = new Float64Array(SLOTS * TONES);
  readonly #v = new Float64Array(SLOTS * TONES);
  readonly #hz = new Float64Array(SLOTS * TONES);
  readonly #fade = new Float64Array(SLOTS * TONES);
  readonly #gain = new Float64Array(SLOTS * TONES);
  readonly #count = new Int32Array(SLOTS);
  /** Tones still sounding. */
  readonly #active = new Int32Array(SLOTS);
  /** Blows that are still to come or under way. */
  readonly #due = new Int32Array(SLOTS);
  readonly #x1 = new Float64Array(SLOTS);
  readonly #x2 = new Float64Array(SLOTS);
  readonly #touched = new Uint8Array(SLOTS);

  /** Blows: slot, start and end in samples, scale, grain, peak, level, place, grip. */
  readonly #blowSlot = new Int32Array(BLOWS).fill(-1);
  readonly #start = new Float64Array(BLOWS);
  readonly #width = new Float64Array(BLOWS);
  readonly #push = new Float64Array(BLOWS);
  readonly #grain = new Float64Array(BLOWS);
  readonly #rise = new Float64Array(BLOWS);
  readonly #level = new Float64Array(BLOWS);
  readonly #place = new Float64Array(BLOWS);
  readonly #grip = new Float64Array(BLOWS);
  /** One past the last blow in use. */
  #used = 0;
  #ringing = 0;

  readonly #input = new Float64Array(SLOTS * CHUNK);
  readonly #wet = new Float64Array(CHUNK);
  readonly #slope = new Float64Array(CHUNK);
  readonly #rest: Remains;

  constructor(sampleRate: number) {
    this.#rate = sampleRate;
    this.#rest = new Remains(sampleRate);
  }

  set({ phrases }: Partial<HitParams>): void {
    if (!phrases) return;
    for (const phrase of phrases) {
      if (!(phrase.id > this.#last)) continue;
      this.#last = phrase.id;
      this.#begin(phrase);
    }
  }

  #begin({ bodies, blows }: Phrase): void {
    const slots = bodies.map((body) => this.#take(body));
    for (const blow of blows) {
      const slot = slots[blow.body];
      if (slot === undefined) continue;
      let k = 0;
      while (k < BLOWS && this.#blowSlot[k]! >= 0) k++;
      if (k === BLOWS) break;
      this.#blowSlot[k] = slot;
      this.#start[k] = this.#now + sane(blow.at, 0, 20, 0) * this.#rate;
      this.#width[k] = Math.max(2.4, sane(blow.width, 0, 3, 0.0002) * this.#rate);
      this.#push[k] = -1;
      this.#grain[k] = sane(blow.grain, 0, 1, 0);
      this.#rise[k] = sane(blow.rise, 0.02, 0.98, 0.5);
      this.#level[k] = sane(blow.level, 0, 1, 0);
      this.#place[k] = sane(blow.place, 0, 1, 0.3);
      this.#grip[k] = sane(blow.grip, 0, 1, 0);
      this.#due[slot]!++;
      this.#used = Math.max(this.#used, k + 1);
    }
    for (const slot of slots) this.#due[slot]!--;
  }

  /** Finds room for a body, if need be at the cost of the one that has least left to say. */
  #take(body: Body): number {
    let slot = -1;
    let least = Infinity;
    for (let s = 0; s < SLOTS; s++) {
      if (this.#active[s] === 0 && this.#due[s] === 0) {
        slot = s;
        break;
      }
      const left = this.#energy(s) + this.#due[s]!;
      if (left < least) {
        least = left;
        slot = s;
      }
    }
    const base = slot * TONES;
    for (let k = base; k < base + this.#active[slot]!; k++) this.#rest.add(this.#u[k]!, this.#v[k]!);
    if (this.#due[slot]! > 0) {
      for (let k = 0; k < this.#used; k++) if (this.#blowSlot[k] === slot) this.#blowSlot[k] = -1;
    }
    const t = this.#tones;
    ring(body, t);
    this.#hz.set(t.hz, base);
    this.#fade.set(t.fade, base);
    this.#gain.set(t.gain, base);
    this.#u.fill(0, base, base + TONES);
    this.#v.fill(0, base, base + TONES);
    this.#b.fill(0, base, base + TONES);
    this.#count[slot] = t.count;
    this.#active[slot] = 0;
    // Taken, until its blows are entered.
    this.#due[slot] = 1;
    this.#x1[slot] = 0;
    this.#x2[slot] = 0;
    this.#tune(slot);
    this.#ringing = Math.max(this.#ringing, slot + 1);
    return slot;
  }

  #tune(slot: number): void {
    const base = slot * TONES;
    for (let k = base; k < base + this.#count[slot]!; k++) {
      const r = Math.exp(-this.#fade[k]! / this.#rate);
      this.#c1[k] = 2 * r * Math.cos((2 * Math.PI * this.#hz[k]!) / this.#rate);
      this.#c2[k] = -r * r;
    }
  }

  #energy(slot: number): number {
    let sum = 0;
    const base = slot * TONES;
    for (let k = base; k < base + this.#active[slot]!; k++) sum += this.#u[k]! ** 2 + this.#v[k]! ** 2;
    return sum;
  }

  /** The moment of contact: which tones wake, and how hard to push so that it gets as loud as asked. */
  #strike(k: number): void {
    const slot = this.#blowSlot[k]!;
    const base = slot * TONES;
    const count = this.#count[slot]!;
    if (this.#grip[k]! > 0) {
      for (let i = base; i < base + count; i++) this.#fade[i]! += HELD * this.#grip[k]! ** 2;
      this.#tune(slot);
    }
    // While another blow still presses, the weights stay. They'd jump otherwise.
    if (this.#touched[slot] === 0) {
      for (let i = 0; i < count; i++) {
        const near = Math.abs(Math.cos(Math.PI * this.#place[k]! * (1 + 0.7 * i)));
        this.#b[base + i] = 0.5 * this.#gain[base + i]! * (0.2 + 0.8 * near);
      }
    }
    const seconds = this.#width[k]! / this.#rate;
    const grain = this.#grain[k]!;
    let sum = 0;
    let square = 0;
    let most = 0;
    let noise = 0;
    for (let i = base; i < base + count; i++) {
      const a = 2 * this.#b[i]!;
      const x = this.#hz[i]! * seconds;
      // The spectrum of a push shaped like one wave of a cosine.
      const share = Math.abs(x - 1) < 1e-3 ? 0.5 : Math.abs(Math.sin(Math.PI * x) / (Math.PI * x * (1 - x * x)));
      most += a;
      sum += a * share;
      square += (a * share) ** 2;
      noise += (a * a * this.#rate * Math.min(1 / (2 * this.#fade[i]!), seconds * 0.375)) / 6;
    }
    // A push far softer than the body needs stays a soft one, however loud it was meant.
    const clean = this.#level[k]! / Math.max(1e-6, 0.03 * most, 0.42 * sum + 0.5 * Math.sqrt(square));
    const rough = this.#level[k]! / Math.max(1e-6, 2.6 * Math.sqrt(noise));
    this.#push[k] = clean * (1 - grain) * (2 / this.#width[k]!);
    // Stored in the same number: grain decides how much of it is noise.
    this.#level[k] = rough * grain;
    this.#active[slot] = count;
  }

  render(out: readonly Float32Array[], n: number): void {
    for (let at = 0; at < n; at += CHUNK) this.#chunk(out[0]!, at, Math.min(CHUNK, n - at));
  }

  #chunk(out: Float32Array, at: number, n: number): void {
    const now = this.#now;
    this.#now += n;
    if (this.#ringing === 0 && this.#rest.over) return;
    const wet = this.#wet;
    wet.fill(0);
    this.#touch(now, n);

    let last = 0;
    for (let s = 0; s < this.#ringing; s++) {
      if (this.#active[s]! > 0) this.#sound(s, n);
      if (this.#active[s]! > 0 || this.#due[s]! > 0) last = s + 1;
    }
    this.#ringing = last;

    if (!this.#rest.over) for (let i = 0; i < n; i++) wet[i] = wet[i]! + this.#rest.next();
    for (let i = 0; i < n; i++) out[at + i] = out[at + i]! + soften(wet[i]!);
  }

  /** Collects what presses on every body during this chunk. */
  #touch(now: number, n: number): void {
    const input = this.#input;
    let used = 0;
    this.#touched.fill(0);
    // First those already pressing, so that a new one finds its body taken.
    for (let round = 0; round < 2; round++) {
      for (let k = 0; k < this.#used; k++) {
        const slot = this.#blowSlot[k]!;
        if (slot < 0) continue;
        used = Math.max(used, k + 1);
        const fresh = this.#push[k]! < 0;
        if (this.#start[k]! >= now + n || fresh !== (round === 1)) continue;
        if (fresh) this.#strike(k);
        const base = slot * CHUNK;
        if (this.#touched[slot] === 0) {
          input.fill(0, base, base + CHUNK);
          this.#touched[slot] = 1;
        }
        const width = this.#width[k]!;
        const push = this.#push[k]!;
        const rough = this.#level[k]!;
        const rise = this.#rise[k]!;
        const from = now - this.#start[k]!;
        const first = Math.max(0, Math.ceil(-from));
        const end = Math.min(n, Math.ceil(width - from));
        for (let i = first; i < end; i++) {
          const t = (from + i) / width;
          const half = t < rise ? (0.5 * t) / rise : 0.5 + (0.5 * (t - rise)) / (1 - rise);
          const shape = 0.5 - 0.5 * Math.cos(2 * Math.PI * half);
          input[base + i] = input[base + i]! + shape * (push + (rough > 0 ? rough * this.#chance.white() : 0));
        }
        if (width - from <= n) {
          this.#blowSlot[k] = -1;
          this.#due[slot]!--;
        }
      }
    }
    this.#used = used;
  }

  /** Lets one body ring, four tones at a time: a processor does four nearly as fast as one. */
  #sound(slot: number, n: number): void {
    const base = slot * TONES;
    const active = this.#active[slot]!;
    const pressed = this.#touched[slot] === 1;
    const slope = this.#slope;
    if (pressed || this.#x1[slot] !== 0 || this.#x2[slot] !== 0) {
      let x1 = this.#x1[slot]!;
      let x2 = this.#x2[slot]!;
      for (let i = 0; i < n; i++) {
        const x = pressed ? this.#input[slot * CHUNK + i]! : 0;
        slope[i] = x - x2;
        x2 = x1;
        x1 = x;
      }
      this.#x1[slot] = x1;
      this.#x2[slot] = x2;
      for (let k = base; k < base + active; k += 4) this.#four(k, n, slope);
    } else {
      for (let k = base; k < base + active; k += 4) this.#free(k, n);
    }
    if (this.#due[slot]! > 0) return;
    // The quickest to fade are at the end of the row.
    let left = active;
    while (left > 0) {
      const k = base + left - 1;
      const u = this.#u[k]!;
      const v = this.#v[k]!;
      const c = this.#c1[k]!;
      if ((u * u + v * v - c * u * v) / Math.max(1e-9, 1 - (c * c) / 4) > OVER) break;
      this.#u[k] = 0;
      this.#v[k] = 0;
      left--;
    }
    this.#active[slot] = left;
  }

  #four(k: number, n: number, slope: Float64Array): void {
    const a1 = this.#c1[k]!, b1 = this.#c1[k + 1]!, c1 = this.#c1[k + 2]!, d1 = this.#c1[k + 3]!;
    const a2 = this.#c2[k]!, b2 = this.#c2[k + 1]!, c2 = this.#c2[k + 2]!, d2 = this.#c2[k + 3]!;
    const ga = this.#b[k]!, gb = this.#b[k + 1]!, gc = this.#b[k + 2]!, gd = this.#b[k + 3]!;
    const u = this.#u;
    const v = this.#v;
    const wet = this.#wet;
    let ua = u[k]!, ub = u[k + 1]!, uc = u[k + 2]!, ud = u[k + 3]!;
    let va = v[k]!, vb = v[k + 1]!, vc = v[k + 2]!, vd = v[k + 3]!;
    for (let i = 0; i < n; i++) {
      const x = slope[i]!;
      const ya = a1 * ua + a2 * va + ga * x;
      const yb = b1 * ub + b2 * vb + gb * x;
      const yc = c1 * uc + c2 * vc + gc * x;
      const yd = d1 * ud + d2 * vd + gd * x;
      va = ua; vb = ub; vc = uc; vd = ud;
      ua = ya; ub = yb; uc = yc; ud = yd;
      wet[i] = wet[i]! + (ya + yb + yc + yd);
    }
    u[k] = ua; u[k + 1] = ub; u[k + 2] = uc; u[k + 3] = ud;
    v[k] = va; v[k + 1] = vb; v[k + 2] = vc; v[k + 3] = vd;
  }

  /** The same without anything pressing, which is nearly always. */
  #free(k: number, n: number): void {
    const a1 = this.#c1[k]!, b1 = this.#c1[k + 1]!, c1 = this.#c1[k + 2]!, d1 = this.#c1[k + 3]!;
    const a2 = this.#c2[k]!, b2 = this.#c2[k + 1]!, c2 = this.#c2[k + 2]!, d2 = this.#c2[k + 3]!;
    const u = this.#u;
    const v = this.#v;
    const wet = this.#wet;
    let ua = u[k]!, ub = u[k + 1]!, uc = u[k + 2]!, ud = u[k + 3]!;
    let va = v[k]!, vb = v[k + 1]!, vc = v[k + 2]!, vd = v[k + 3]!;
    for (let i = 0; i < n; i++) {
      const ya = a1 * ua + a2 * va;
      const yb = b1 * ub + b2 * vb;
      const yc = c1 * uc + c2 * vc;
      const yd = d1 * ud + d2 * vd;
      va = ua; vb = ub; vc = uc; vd = ud;
      ua = ya; ub = yb; uc = yc; ud = yd;
      wet[i] = wet[i]! + (ya + yb + yc + yd);
    }
    u[k] = ua; u[k + 1] = ub; u[k + 2] = uc; u[k + 3] = ud;
    v[k] = va; v[k + 1] = vb; v[k + 2] = vc; v[k + 3] = vd;
  }
}
