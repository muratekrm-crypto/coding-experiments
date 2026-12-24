import { hash, Rng } from '../../engine/rng.ts';
import { dB, peak, SR, VOICE_SR, type Slow } from '../sfx/dsp.ts';
import { loudness } from '../sfx/loudness.ts';
import * as drums from './drums.ts';
import * as reeds from './reeds.ts';
import * as sea from './seaside.ts';
import * as street from './street.ts';
import * as toys from './toys.ts';
import { bass, BASS_COUNT, bassHz, saz, SAZ_COUNT, sazHz, snap } from './strings.ts';

type Buf = Float32Array<ArrayBuffer>;

interface Recipe {
  n: number;
  sr?: number;
  loop?: boolean;
  /** Notes keep their own balance; everything else leaves the workshop at the same level. */
  make(r: Rng, i: number): Buf | Slow<Buf>;
}

/** The instrument cases, in the order in which the band needs them: the lute and the drum can already play while the rest is made. */
export const KIT = {
  sazHard: { n: SAZ_COUNT, make: (r, i) => saz(r, sazHz(i), 1) },
  dum: { n: 3, make: (r) => drums.dum(r) },
  tek: { n: 4, make: (r) => drums.tek(r, false) },
  ka: { n: 4, make: (r) => drums.tek(r, true) },
  sazSoft: { n: SAZ_COUNT, make: (r, i) => saz(r, sazHz(i), 0) },
  bass: { n: BASS_COUNT, sr: VOICE_SR, make: (r, i) => bass(r, bassHz(i)) },
  tap: { n: 3, make: (r) => drums.tap(r) },
  shake: { n: 3, make: (r) => drums.shake(r) },
  shiver: { n: 2, make: (r) => drums.shiver(r) },
  wind: { n: 1, loop: true, make: (r) => reeds.wind(r) },
  sway: { n: 1, sr: 8000, loop: true, make: (r) => reeds.sway(r) },
  reed: { n: 1, loop: true, make: (r) => reeds.reed(r) },
  slap: { n: 2, make: (r) => drums.slap(r) },
  clap: { n: 4, make: (r) => drums.clap(r) },
  haa: { n: 2, sr: VOICE_SR, make: (r, i) => reeds.haa(r, i) },
  snap: { n: 1, make: (r) => snap(r) },
  drop: { n: 1, make: (r) => drums.drop(r) },
  squeak: { n: 2, make: (r) => reeds.squeak(r) },
  // Act II
  musette: { n: 1, loop: true, make: (r) => sea.musette(r) },
  doum: { n: 3, make: (r) => sea.doum(r) },
  rim: { n: 4, make: (r) => sea.rim(r, false) },
  ring: { n: 4, make: (r) => sea.rim(r, true) },
  zil: { n: 2, make: (r) => sea.zil(r) },
  tuba: { n: sea.TUBA_COUNT, sr: VOICE_SR, make: (r, i) => sea.tuba(r, sea.tubaHz(i)) },
  belch: { n: sea.BELCH_COUNT, sr: VOICE_SR, make: (r, i) => sea.belch(r, i) },
  mandolin: { n: sea.MANDOLIN_COUNT, make: (r, i) => sea.mandolin(r, sea.mandolinHz(i)) },
  gull: { n: 2, sr: VOICE_SR, make: (r, i) => sea.gull(r, i) },
  ferry: { n: 1, sr: VOICE_SR, make: (r) => sea.ferry(r) },
  // Act III
  comb: { n: toys.COMB_COUNT, make: (r, i) => toys.comb(r, i) },
  pom: { n: 3, make: (r) => toys.pom(r) },
  pat: { n: 3, make: (r) => toys.pat(r, false) },
  finger: { n: 3, make: (r) => toys.pat(r, true) },
  uke: { n: toys.UKE_COUNT, make: (r, i) => toys.uke(r, toys.ukeHz(i)) },
  collar: { n: 2, make: (r) => toys.jingle(r) },
  cog: { n: 4, make: (r) => toys.cog(r) },
  pin: { n: toys.PIN_COUNT, make: (r, i) => toys.pin(r, i) },
  pea: { n: 2, make: (r) => toys.pea(r) },
  // Act IV
  horns: { n: street.HORNS_COUNT, sr: VOICE_SR, make: (r, i) => street.horns(r, i) },
  kanun: { n: street.KANUN_COUNT, make: (r, i) => street.kanun(r, i) },
  glass: { n: 1, make: (r) => street.bell(r, 'glass') },
  bowl: { n: 1, make: (r) => street.bell(r, 'bowl') },
  anvil: { n: 1, make: (r) => street.bell(r, 'anvil') },
  carriage: { n: 1, make: (r) => street.bell(r, 'carriage') },
  bing: { n: 1, make: (r) => street.bell(r, 'bing') },
  block: { n: 1, make: (r) => street.bell(r, 'block') },
  spoon: { n: 3, make: (r) => street.spoon(r) },
  davul: { n: 2, make: (r) => street.davul(r) },
  snapper: { n: 3, make: (r) => street.snapper(r) },
  drip: { n: 3, make: (r) => street.drip(r) },
  stomp: { n: 2, make: (r) => street.stomp(r) },
  hiss: { n: 2, make: (r) => street.hiss(r) },
  typing: { n: 4, make: (r) => street.typing(r) },
  thump: { n: 2, make: (r) => street.thump(r) },
  wheels: { n: 2, make: (r) => street.wheels(r) },
} as const satisfies Record<string, Recipe>;

export type KitName = keyof typeof KIT;
export const KIT_NAMES = Object.keys(KIT) as KitName[];
const recipe = (name: KitName): Recipe => KIT[name];

/** Loudest 100 ms of every take, LUFS. */
export const KIT_LEVEL = -20;

export interface Piece {
  data: Buf;
  sr: number;
}

/** Every take of the band, made once, a few milliseconds at a time. The same seed always gives the same takes. */
export class Kit {
  private readonly pieces = new Map<string, Piece>();
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly root: Rng;
  private readonly todo: Generator<void, void>;
  private readonly order = [...KIT_NAMES];
  private made = 0;
  private readonly total = KIT_NAMES.reduce((sum, name) => sum + recipe(name).n, 0);
  /** ms spent so far */
  cost = 0;

  constructor(seed = 1) {
    this.root = new Rng(hash(`band ${seed}`));
    this.todo = this.work();
  }

  get progress(): number {
    return this.made / this.total;
  }

  /** These first: what a song cannot begin without. */
  prefer(names: readonly KitName[]): void {
    this.order.sort((a, b) => Number(names.includes(b)) - Number(names.includes(a)));
  }

  /** Works for about `ms` milliseconds. True when all is made. */
  prepare(ms = 3): boolean {
    if (this.made >= this.total && this.buffers.size >= this.total) return true;
    const t0 = performance.now();
    let done = false;
    while (!done && performance.now() - t0 < ms) done = this.todo.next().done === true;
    this.cost += performance.now() - t0;
    return done;
  }

  piece(name: KitName, i = 0): Piece {
    const steps = this.make(name, i);
    for (;;) {
      const s = steps.next();
      if (s.done) return s.value;
    }
  }

  /** Null while it is not made yet: a band that is still tuning leaves notes out rather than hold up the game. */
  ready(name: KitName, i = 0): AudioBuffer | null {
    return this.buffers.get(`${name}${i}`) ?? null;
  }

  /** All takes of these are there. */
  has(names: readonly KitName[]): boolean {
    return names.every((name) => this.buffers.has(`${name}${KIT[name].n - 1}`));
  }

  private *work(): Generator<void, void> {
    for (let name = this.order.shift(); name; name = this.order.shift()) {
      for (let i = 0; i < recipe(name).n; i++) {
        const p = yield* this.make(name, i);
        yield;
        if (typeof AudioBuffer !== 'undefined') {
          const b = new AudioBuffer({ length: p.data.length, numberOfChannels: 1, sampleRate: p.sr });
          b.copyToChannel(p.data, 0);
          this.buffers.set(`${name}${i}`, b);
        }
        yield;
      }
    }
  }

  private *make(name: KitName, i: number): Generator<void, Piece> {
    const key = `${name}${i}`, have = this.pieces.get(key);
    if (have) return have;
    const { sr = SR, make, loop } = recipe(name);
    const r = make(this.root.fork(key), i);
    const data = r instanceof Float32Array ? r : yield* r;
    yield;
    if (name === 'sway') {
      const g = 1 / peak(data);
      for (let k = 0; k < data.length; k++) data[k]! *= g;
    } else {
      const g = Math.min(dB(KIT_LEVEL - loudness([loop ? data.subarray(0, sr) : data], sr).max), 0.97 / peak(data));
      for (let k = 0; k < data.length; k++) data[k]! *= g;
    }
    const again = this.pieces.get(key);
    if (again) return again;
    const p: Piece = { data, sr };
    this.pieces.set(key, p);
    this.made++;
    return p;
  }
}
