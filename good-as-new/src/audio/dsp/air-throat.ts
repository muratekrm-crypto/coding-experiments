/**
 * Everything on the street that has a throat: sparrows, dogs, crows, somebody who calls, somebody
 * who whistles. A cry is a line of pitches with a mouth around it. There are no words in it.
 */
import { Band } from './air-band.ts';
import { CHUNK, Rand, clamp, sane, step } from './core.ts';
import { soften } from './hit.ts';

/** The first three resonances of a mouth, in Hz. */
export type Mouth = readonly [number, number, number];

export const MOUTHS = {
  a: [740, 1230, 2550], e: [520, 1820, 2480], i: [310, 2200, 2950], o: [470, 880, 2400], u: [340, 760, 2300],
  /** A long snout, a short one, a beak. */
  hound: [520, 1080, 2300], terrier: [860, 1750, 3300], crow: [1150, 1650, 3100],
} as const satisfies Record<string, Mouth>;

export interface Cry {
  /** Seconds from now. */
  at: number;
  /** Its melody: seconds after it begins, and Hz. It ends with the last one. */
  line: readonly (readonly [seconds: number, hz: number])[];
  level: number;
  /** Seconds until it is there and until it has gone. */
  attack: number;
  release: number;
  /** Without one it is a pipe: a bird or a whistle. */
  mouth?: Mouth;
  /** How the mouth is at the end. */
  close?: Mouth;
  /** 0 is a clear voice, 1 is hardly more than noise. */
  rough?: number;
  /** Trembling of the pitch as a share of it, and how often per second. */
  shiver?: number;
  shiverHz?: number;
  /** Of a pipe: how much of the octave above sounds along. */
  reed?: number;
}

export interface Song {
  /** Rises from song to song; each is heard once. */
  id: number;
  cries: readonly Cry[];
}

export interface ThroatParams {
  songs: readonly Song[];
}

export const THROAT_OUTPUTS = ['throat'] as const;

const MOST = 64;
const POINTS = 24;
/** Cries that can sound at the same time. */
const TRACKS = 5;

export class Throat {
  readonly outputs = THROAT_OUTPUTS;
  readonly #rate: number;
  readonly #chance = new Rand(0x1f83);
  #last = 0;
  readonly #wait = new Float64Array(MOST).fill(-1);
  readonly #seconds = new Float32Array(MOST * POINTS);
  /** Octaves above 1 Hz, so that a line between two pitches is as straight as a voice draws it. */
  readonly #high = new Float32Array(MOST * POINTS);
  readonly #points = new Int32Array(MOST);
  /** Level, attack, release, rough, shiver, its Hz, reed, whether it has a mouth. */
  readonly #how = new Float32Array(MOST * 8);
  readonly #mouths = new Float32Array(MOST * 6);

  /** Which cry a track sings, or -1. */
  readonly #sings = new Int32Array(TRACKS).fill(-1);
  readonly #time = new Float64Array(TRACKS);
  readonly #phase = new Float64Array(TRACKS);
  readonly #shake = new Float64Array(TRACKS);
  readonly #gain = new Float64Array(TRACKS);
  readonly #point = new Int32Array(TRACKS);
  readonly #bands: readonly (readonly [Band, Band, Band])[];
  readonly #source = new Float64Array(CHUNK);
  readonly #wet = new Float64Array(CHUNK);
  #busy = 0;

  constructor(sampleRate: number) {
    this.#rate = sampleRate;
    this.#bands = Array.from({ length: TRACKS }, () => [new Band(sampleRate), new Band(sampleRate), new Band(sampleRate)] as const);
  }

  set({ songs }: Partial<ThroatParams>): void {
    for (const { id, cries } of songs ?? []) {
      if (!(id > this.#last)) continue;
      this.#last = id;
      for (const cry of cries) this.#keep(cry);
    }
  }

  #keep(cry: Cry): void {
    const k = this.#wait.indexOf(-1);
    const count = Math.min(POINTS, cry.line.length);
    if (k < 0 || count < 2) return;
    this.#wait[k] = sane(cry.at, 0, 300, 0) * this.#rate;
    this.#points[k] = count;
    for (let i = 0; i < count; i++) {
      this.#seconds[k * POINTS + i] = sane(cry.line[i]![0], 0, 60, 0);
      this.#high[k * POINTS + i] = Math.log2(sane(cry.line[i]![1], 40, 9000, 400));
    }
    const { mouth, close = mouth } = cry;
    this.#how.set([
      sane(cry.level, 0, 1, 0), sane(cry.attack, 0.002, 5, 0.01), sane(cry.release, 0.004, 5, 0.03), sane(cry.rough, 0, 1, 0),
      sane(cry.shiver, 0, 0.3, 0), sane(cry.shiverHz, 0.5, 60, 5.5), sane(cry.reed, 0, 1, 0), mouth ? 1 : 0,
    ], k * 8);
    if (mouth && close) this.#mouths.set([...mouth, ...close], k * 6);
    this.#busy++;
  }

  render(out: readonly Float32Array[], n: number): void {
    for (let at = 0; at < n; at += CHUNK) this.#chunk(out[0]!, at, Math.min(CHUNK, n - at));
  }

  #chunk(out: Float32Array, at: number, n: number): void {
    if (this.#busy === 0) return;
    for (let k = 0; k < MOST; k++) {
      const wait = this.#wait[k]!;
      if (wait < 0 || wait >= 1e12) continue;
      if (wait >= n) {
        this.#wait[k] = wait - n;
        continue;
      }
      const t = this.#sings.indexOf(-1);
      if (t < 0) {
        this.#wait[k] = -1;
        this.#busy--;
        continue;
      }
      // Taken, until it is over.
      this.#wait[k] = 1e12;
      this.#sings[t] = k;
      this.#time[t] = -wait / this.#rate;
      this.#phase[t] = 0;
      this.#gain[t] = 0;
      this.#point[t] = 1;
      this.#shake[t] = this.#chance.unit() * 6;
    }
    const wet = this.#wet;
    wet.fill(0, 0, n);
    let any = false;
    for (let t = 0; t < TRACKS; t++) {
      if (this.#sings[t]! < 0) continue;
      any = true;
      this.#sing(t, this.#sings[t]!, n);
    }
    if (any) for (let i = 0; i < n; i++) out[at + i] = out[at + i]! + soften(wet[i]!);
  }

  #sing(t: number, k: number, n: number): void {
    const base = k * POINTS;
    const h = k * 8;
    const count = this.#points[k]!;
    const all = this.#seconds[base + count - 1]!;
    const time = this.#time[t]!;
    const middle = Math.max(0, time + n / 2 / this.#rate);
    while (this.#point[t]! < count - 1 && this.#seconds[base + this.#point[t]!]! < middle) this.#point[t]!++;
    const p = base + this.#point[t]!;
    const a = this.#seconds[p - 1]!;
    const share = clamp((middle - a) / Math.max(1e-3, this.#seconds[p]! - a), 0, 1);
    // A voice leaves a note slowly and arrives slowly.
    const high = this.#high[p - 1]! + (this.#high[p]! - this.#high[p - 1]!) * share * share * (3 - 2 * share);
    const how = this.#how;
    const level = how[h]!;
    const attack = how[h + 1]!;
    const release = how[h + 2]!;
    const rough = how[h + 3]!;
    const shiver = how[h + 4]!;
    const shiverHz = how[h + 5]!;
    const reed = how[h + 6]!;
    const mouth = how[h + 7]!;
    const rand = this.#chance;
    this.#shake[t]! += ((2 * Math.PI * shiverHz * n) / this.#rate) * (1 + 0.25 * rand.white());
    // Nobody trembles from the first moment of a note on.
    const ripe = step(0.1, 0.6, middle);
    const pitch = 2 ** high * (1 + shiver * (shiverHz > 12 ? 1 : ripe) * Math.sin(this.#shake[t]!)) * (1 + 0.05 * rough * rand.white());
    const aim = level * step(0, attack, middle) * step(all, all - release, middle);
    const from = this.#gain[t]!;
    const slope = (aim - from) / n;
    const turn = pitch / this.#rate;
    let phase = this.#phase[t]!;
    const first = Math.max(0, Math.round(-time * this.#rate));
    if (mouth === 0) {
      const wet = this.#wet;
      for (let i = first; i < n; i++) {
        phase += turn;
        const x = 2 * Math.PI * phase;
        const y = Math.sin(x) * (1 - 0.5 * reed) + reed * Math.sin(2 * x + 0.4) * 0.6 + rough * 0.6 * rand.white();
        wet[i] = wet[i]! + y * (from + slope * i);
      }
    } else {
      const source = this.#source;
      source.fill(0, 0, n);
      for (let i = first; i < n; i++) {
        phase += turn;
        const x = phase % 1;
        // The folds open slowly and fall shut.
        const push = x < 0.44 ? 0.36 * Math.sin((Math.PI * x) / 0.44) : x < 0.6 ? -0.99 * Math.sin((Math.PI * (x - 0.44)) / 0.16) : 0;
        source[i] = (push * (1 - 0.75 * rough) + rough * rand.white() * (0.35 + Math.abs(push))) * (from + slope * i);
      }
      const m = k * 6;
      const said = step(0.1, 0.9, middle / Math.max(0.01, all));
      for (let f = 0; f < 3; f++) {
        const hz = this.#mouths[m + f]! + (this.#mouths[m + 3 + f]! - this.#mouths[m + f]!) * said;
        const loud = f === 0 ? 2.1 : f === 1 ? 1.5 : 0.8;
        this.#bands[t]![f]!.run(source, this.#wet, n, hz, 0.16 + 0.03 * f + 0.2 * rough, loud, loud);
      }
    }
    this.#phase[t] = phase % 1;
    this.#gain[t] = aim;
    this.#time[t] = time + n / this.#rate;
    if (this.#time[t]! < all) return;
    this.#sings[t] = -1;
    this.#wait[k] = -1;
    this.#busy--;
    for (const band of this.#bands[t]!) band.clear();
  }
}
