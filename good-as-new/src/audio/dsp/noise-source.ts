/**
 * One thing that is wrong with a machine, before any metal or air gets hold of it. Out come two
 * streams: the force with which it shakes what it sits on, and the gas it lets go.
 *
 * It is told what moves (which kind), where in its turn the machine is, and three numbers. It never
 * learns what is broken: a tappet, a leaking port and a jumping spark are all ticks to it, and
 * become different because `bright` and `rough` say how hard, how short and how fuzzy the blow is.
 */
import { CHUNK, Rand, clamp, lowpass, mix, pole, sane, step } from './core.ts';
import { Blows, Gas } from './noise-bodies.ts';
import type { Piece, Weight } from './noise-bodies.ts';
import { Squeal } from './squeal.ts';

/** The twelve kinds, and two that belong to every healthy engine and are only felt in its iron. */
export type NoiseVoiceKind =
  | 'tick' | 'knock' | 'squeal' | 'growl' | 'hiss' | 'hum' | 'whine' | 'clunk' | 'rattle' | 'scrape' | 'pop' | 'miss'
  | 'push' | 'breath';

export interface Beat {
  /** Share of a round by which it comes later than the round begins, 0 to 1. */
  late: number;
  loud: number;
}

export interface Note {
  /** Another number is another noise. */
  id: number;
  kind: NoiseVoiceKind;
  /** What it sits in. */
  piece: Piece;
  /** Where in its round it is at this moment, 0 to 1. NaN: nobody knows, let it run. */
  at: number;
  /** Rounds per second. 0: it doesn't beat. */
  hz: number;
  beats: readonly Beat[];
  bright: number;
  rough: number;
  /** Counts up whenever something happens once. */
  strike: number;
  /** Belts need to know what they run on. */
  belt?: { rpm: number; crank: number; load: number; wet: number };
}

const MOST_BEATS = 8;
/** How much each kind has to be turned up, so that all of them are as loud as their number says. */
const LEVEL: Readonly<Record<NoiseVoiceKind, number>> = {
  tick: 1, knock: 0.8, squeal: 0.45, growl: 1.25, hiss: 0.55, hum: 1.1, whine: 0.5, clunk: 1.5, rattle: 3, scrape: 0.2, pop: 1.7, miss: 3,
  push: 1, breath: 1,
};

/** The weight behind a blow: what swings when it lands. */
const WEIGHTS: Partial<Readonly<Record<NoiseVoiceKind, readonly Weight[]>>> = {
  knock: [[104, 0.11, 5], [192, 0.1, 4]],
  clunk: [[68, 0.1, 9], [141, 0.09, 6]],
  pop: [[74, 0.2, 4], [158, 0.16, 3]],
  push: [[62, 0.3, 4], [121, 0.2, 4.5]],
};

/** Rolling over a bruise in the outer ring: so many balls pass per turn of the shaft, and so many in the inner one. */
const OUTER = 3.1;
const INNER = 4.9;

const BEATING: ReadonlySet<NoiseVoiceKind> = new Set(['tick', 'knock', 'clunk', 'rattle', 'pop', 'miss', 'push', 'breath']);

export class Source {
  /** Force on the metal and gas in the air, for the chunk just run. */
  readonly force = new Float64Array(CHUNK);
  readonly gas = new Float64Array(CHUNK);

  readonly #rate: number;
  readonly #rand: Rand;
  readonly #blows: Blows;
  /** Short waves that go straight into the air: a spark, a bang. */
  readonly #cracks: Blows;
  readonly #jet: Gas;
  readonly #noise = new Float64Array(CHUNK);
  readonly #hold = new Float64Array(CHUNK);
  readonly #sung = [new Float32Array(CHUNK)] as const;
  readonly #belt: Squeal;
  readonly #disc: Squeal;

  #kind: NoiseVoiceKind = 'tick';
  #hz = 0;
  #count = 0;
  readonly #late = new Float64Array(MOST_BEATS);
  readonly #loud = new Float64Array(MOST_BEATS);
  #bright = 0.5;
  #rough = 0.3;
  #strike = 0;
  #struck = false;
  /** Place in the round as heard, and where the machine says it is. */
  #pos = 0;
  #goal = NaN;
  /** Between two beats there is nothing to work out. */
  #still = true;
  /** Loudness of what goes on all the time, as heard. */
  #level = 0;
  /** Shaft, inner ring, slow drift, fast drift, soft noise, second soft noise, slip. */
  readonly #s = new Float64Array(8);
  /** Bubbles: where each is in its wobble, how fast, how strong. */
  readonly #bubbles = new Float64Array(9);

  constructor(rate: number, seed: number) {
    this.#rate = rate;
    this.#rand = new Rand(seed);
    this.#blows = new Blows(rate);
    this.#cracks = new Blows(rate);
    this.#jet = new Gas(rate);
    this.#belt = new Squeal(rate);
    // A brake disc is the same trick on iron: stiffer and higher.
    this.#disc = new Squeal(rate / 1.6);
  }

  /** Something else from now on. Only call this when nobody hears it. */
  begin(note: Note): void {
    this.#kind = note.kind;
    this.#blows.clear();
    this.#cracks.clear();
    this.#jet.clear();
    this.#s.fill(0);
    this.#bubbles.fill(0);
    this.#level = 0;
    this.#pos = Number.isFinite(note.at) ? wrap(note.at) : this.#rand.unit();
    this.#goal = NaN;
    // What has just turned up is happening now, if it happens at all.
    this.#strike = note.strike;
    this.#struck = note.strike > 0;
    this.set(note);
  }

  set(note: Note): void {
    this.#hz = sane(note.hz, 0, 2000, this.#hz);
    this.#bright = sane(note.bright, 0, 1, this.#bright);
    this.#rough = sane(note.rough, 0, 1, this.#rough);
    this.#count = Math.min(MOST_BEATS, note.beats.length);
    for (let k = 0; k < this.#count; k++) {
      this.#late[k] = wrap(sane(note.beats[k]!.late, -1, 2, 0));
      this.#loud[k] = sane(note.beats[k]!.loud, 0, 1.5, 0);
    }
    if (Number.isFinite(note.at)) {
      this.#goal = wrap(note.at);
      // Too far off to catch up without being noticed.
      if (Math.abs(near(this.#goal - this.#pos)) > 0.3 && this.#hz < 40) this.#pos = this.#goal;
    } else this.#goal = NaN;
    if (note.strike > this.#strike) this.#struck = true;
    this.#strike = note.strike;
    if (this.#kind === 'squeal') {
      const slip = this.#loud[0]!;
      const { belt } = note;
      if (belt) this.#belt.set({ ...belt, slip, rough: this.#rough });
      else this.#disc.set({ rpm: Math.max(300, this.#hz * 60), slip, load: this.#bright, wet: 0, rough: this.#rough });
      if (!belt) this.#belt.set({ slip: 0 });
      else this.#disc.set({ slip: 0 });
    }
  }

  /** Nothing more happens. What is under way comes to its end. */
  hush(): void {
    this.#count = 0;
    this.#loud.fill(0);
    if (this.#kind === 'squeal') {
      this.#belt.set({ slip: 0 });
      this.#disc.set({ slip: 0 });
    }
  }

  /** What swings along when it strikes. */
  get weight(): readonly Weight[] {
    return WEIGHTS[this.#kind] ?? [];
  }

  /** How loud it is as a whole, for whoever turns it into something heard. */
  get volume(): number {
    return LEVEL[this.#kind];
  }

  /** True while there is or may soon be something to hear. */
  get busy(): boolean {
    return this.#count > 0 || this.#level > 1e-4 || this.#struck || this.#blows.busy || this.#cracks.busy || this.#jet.busy;
  }

  /** True when the chunk just run holds nothing at all. */
  get still(): boolean {
    return this.#still;
  }

  run(n: number): void {
    this.force.fill(0, 0, n);
    this.gas.fill(0, 0, n);
    const kind = this.#kind;
    this.#still = false;
    if (kind === 'squeal') return this.#sing(n);
    const rand = this.#rand;
    const noise = this.#noise;
    this.#colour();
    if (this.#struck) {
      this.#struck = false;
      this.#hit(0, this.#loud[0]!);
    }
    const from = this.#pos;
    const pace = this.#advance(n);
    if (BEATING.has(kind)) {
      for (let k = 0; k < this.#count; k++) {
        const loud = this.#loud[k]!;
        const a = from - this.#late[k]! + 1;
        if (pace > 0 && Math.floor(a + pace * n) > Math.floor(a) && loud > 0) {
          this.#hit(Math.min(n - 0.001, (Math.floor(a) + 1 - a) / pace), loud);
        }
      }
      this.#still = !this.#blows.busy && !this.#cracks.busy && !this.#jet.busy;
      if (this.#jet.busy) {
        for (let i = 0; i < n; i++) noise[i] = rand.white();
        this.#jet.run(this.gas, noise, n);
      }
    } else {
      for (let i = 0; i < n; i++) noise[i] = rand.white();
      this.#level += pole(0.03, this.#rate / n) * ((this.#count > 0 ? this.#loud[0]! : 0) - this.#level);
      // Nothing goes on for a second in exactly the same way.
      const s = this.#s;
      s[2] = s[2]! + pole(0.35, this.#rate / n) * (14 * rand.bell() - s[2]!);
      const at = wrap(from - this.#late[0]!);
      if (kind === 'growl') this.#roll(at, pace, n);
      else if (kind === 'hum' || kind === 'whine') this.#tone(at, pace, n);
      else if (kind === 'hiss') this.#blow(n);
      else this.#rub(at, pace, n);
    }
    this.#blows.run(this.force, n);
    this.#cracks.run(this.gas, n);
  }

  /** Moves on through the round, drawn towards where the machine is. Returns rounds per sample. */
  #advance(n: number): number {
    const usual = this.#hz / this.#rate;
    let pace = usual;
    if (!Number.isNaN(this.#goal)) {
      const off = near(this.#goal - this.#pos);
      // It never stands still or goes back, or a beat would come twice.
      pace = clamp(usual + (off / (0.022 * this.#rate)), 0.5 * usual, 1.8 * usual);
      this.#goal = wrap(this.#goal + usual * n);
    }
    this.#pos = wrap(this.#pos + pace * n);
    return pace;
  }

  /** What the gas sounds like. */
  #colour(): void {
    const b = this.#bright;
    const jet = this.#jet;
    // No puff outlives the next beat.
    const most = this.#hz > 0 ? 0.3 / this.#hz : 1;
    switch (this.#kind) {
      case 'pop':
        jet.colour(260 + 1500 * b, 0.6, 0.8);
        jet.shape(0.0008, Math.min(most, 0.022 + 0.03 * this.#rough));
        break;
      case 'miss':
      case 'breath':
        jet.colour(130 + 500 * b, 0.8, 0.5);
        jet.shape(0.009, Math.min(most, 0.03));
        break;
      case 'hiss':
        jet.colour(620 * 11 ** b, mix(0.9, 0.6, b), 0.25 * (1 - b));
        break;
      default:
        jet.colour(380 * 17 ** b, 0.7, 0.35 * (1 - b));
        jet.shape(mix(0.0011, 0.0002, b), Math.min(most, (0.003 + 0.026 * this.#rough) * (1.25 - b)));
    }
  }

  /** One beat, `from` samples into the chunk. */
  #hit(from: number, loud: number): void {
    const rand = this.#rand;
    const blows = this.#blows;
    const cracks = this.#cracks;
    const rough = this.#rough;
    const b = this.#bright;
    const ms = this.#rate / 1000;
    const a = loud * (1 + (0.06 + 0.2 * rough) * clamp(rand.bell(), -2, 2) * 0.6);
    switch (this.#kind) {
      case 'tick': {
        // The fuzzier the tick, the less of it is metal. And nothing made of iron strikes as sharply
        // as air does when it tears.
        const torn = step(0.84, 0.95, b);
        const metal = 0.6 * a * (1 - 0.82 * rough) * (1 - 0.75 * torn);
        const width = 0.9 * 0.05 ** b;
        blows.add(from, metal, width);
        // Play is taken up twice: once by the one end, a moment later by the other.
        blows.add(from + (1.1 + 0.5 * rand.unit()) * ms, 0.42 * metal * (1 - rough) * (0.6 + 0.4 * rand.unit()), width * 1.5);
        if (torn > 0) {
          let when = from;
          let strong = 0.6 * a * torn;
          for (let k = 0; k < 4 && strong > 0.02 * a; k++) {
            cracks.add(when, 0.09 * strong, 0.06);
            cracks.add(when + 0.045 * ms, -0.08 * strong, 0.09);
            when += (0.3 + 1.5 * rand.unit()) * ms;
            strong *= 0.15 + 0.5 * rand.unit();
          }
        }
        // Sharp gas is heard far more easily than dull gas.
        const puff = 5.5 * a * rough ** 1.3 * (1.2 - b);
        this.#jet.puff(from, 1.5 * puff);
        // The push of air in front of the hiss.
        cracks.add(from, 0.022 * puff * (1 - b), 1.5);
        break;
      }
      case 'knock': {
        const width = 3 * 0.2 ** b;
        blows.add(from, a, width);
        blows.add(from, 0.3 * a, 0.35);
        // It lands, lifts and lands again before the oil holds it.
        blows.add(from + (8 + 5 * rand.unit()) * ms, a * (0.12 + 0.35 * rough) * rand.unit(), width);
        break;
      }
      case 'clunk': {
        blows.add(from, a, 3.4 * 0.25 ** b);
        blows.add(from + 0.9 * ms, 0.6 * a, 0.7 * 0.12 ** b);
        for (let k = 0, when = 17 + 8 * rand.unit(), left = a * (0.1 + 0.5 * rough); k < 4; k++) {
          blows.add(from + when * ms, left * (0.5 + 0.5 * rand.unit()), 0.5);
          when += (15 - 3 * k) * (0.6 + 0.8 * rand.unit());
          left *= 0.6;
        }
        break;
      }
      case 'rattle': {
        // The shake throws it against its neighbour, and it bounces ever faster until the next.
        let when = 2.5 * rand.unit() * rough;
        let gap = (9 + 14 * rand.unit()) * Math.min(1, 18 / Math.max(1, this.#hz));
        let left = a * (0.35 + 0.65 * rand.unit());
        const bounces = 3 + Math.floor(4 * rand.unit());
        for (let k = 0; k < bounces && when < 78; k++) {
          blows.add(from + when * ms, left * (0.7 + 0.6 * rand.unit()), 0.55 * 0.1 ** b * (0.7 + 0.6 * rand.unit()));
          when += gap;
          gap *= 0.52 + 0.3 * rand.unit();
          left *= 0.68;
        }
        break;
      }
      case 'pop': {
        const width = 4.2 * 0.4 ** b;
        cracks.add(from, 0.5 * a, width);
        cracks.add(from + 0.75 * width * ms, -0.4 * a, 1.3 * width);
        blows.add(from, 0.7 * a, width);
        this.#jet.puff(from, a);
        // Up the pipe and back.
        for (const [late, left] of [[19, -0.15], [38, 0.08]] as const) cracks.add(from + late * ms, left * a, width * 1.4);
        break;
      }
      case 'push': {
        blows.add(from, a, 2.2);
        blows.add(from + 0.4 * ms, 0.35 * a, 0.6);
        break;
      }
      case 'miss':
      case 'breath':
        this.#jet.puff(from, a);
        blows.add(from, 0.25 * a, 5);
        break;
      default:
    }
  }

  /** Balls over bruises. */
  #roll(from: number, pace: number, n: number): void {
    const s = this.#s;
    const rand = this.#rand;
    const b = this.#bright;
    const rough = this.#rough;
    const loud = this.#level * (1 + 0.25 * rough * s[2]!);
    const width = 0.95 * 0.11 ** b;
    if (loud < 1e-5) return;
    // Every ball that comes under load meets the bruise in the ring that stands still.
    if (Math.floor(from + pace * n) > Math.floor(from) && pace > 0) {
      const when = (Math.floor(from) + 1 - from) / pace + (rough * 0.09 * rand.bell()) / pace;
      const zone = 1 + 0.3 * Math.cos(2 * Math.PI * s[0]!);
      this.#blows.add(Math.max(0, when), loud * (0.45 + 0.55 * rough) * zone * Math.max(0.1, 1 + 0.45 * rough * rand.bell()), width);
    }
    // The bruise in the ring that turns is met faster, and is under load only half the way round.
    const inner = (pace * INNER) / OUTER;
    const next = s[1]! + inner * n;
    if (next >= 1) {
      const under = Math.max(0, Math.cos(2 * Math.PI * s[0]!));
      this.#blows.add(Math.max(0, (1 - s[1]!) / inner), loud * rough * 0.9 * under * (1 + 0.5 * rand.white()), width * 0.7);
    }
    s[1] = next - Math.floor(next);
    s[0] = wrap(s[0]! + (pace * n) / OUTER);
    // Dry grease and rust between them: crumbs, hundreds a second.
    const crumbs = clamp((8 * pace * this.#rate + 120) * rough * rough, 0, 2600) / this.#rate;
    const chunk = loud * 0.55 * rough;
    for (let i = 0; i < n; i++) if (rand.unit() < crumbs) this.#blows.add(i, chunk * rand.white(), 0.07 + 0.25 * (1 - b));
    // And the whir of anything that turns in grease.
    const soft = lowpass(500 + 1500 * b, this.#rate);
    let low = s[4]!;
    for (let i = 0; i < n; i++) {
      low += soft * (this.#noise[i]! - low);
      this.force[i] = this.force[i]! + low * loud * 0.5;
    }
    s[4] = low;
  }

  /** Teeth, windings, tight rubber; and the slow ones: wheels. */
  #tone(from: number, pace: number, n: number): void {
    const s = this.#s;
    const rough = this.#rough;
    const b = this.#bright;
    const hums = this.#kind === 'hum';
    const loud = this.#level * (1 + 0.12 * s[2]!);
    if (loud < 1e-5) return;
    // A hum is mostly its lowest tones. A whine has its weight higher up.
    const peak = hums ? 1 : 1.2 + 5 * b;
    const wide = hums ? 1.6 + 3 * b : 1.1 + 1.5 * b;
    const soft = lowpass(hums ? 60 + 500 * b : 700 + 3500 * b, this.#rate);
    const quick = lowpass(hums ? 7 : 34, this.#rate);
    let low = s[4]!;
    let shake = s[5]!;
    let pos = from;
    const depth = hums ? 0.35 + 0.4 * rough : 0.12 + 0.3 * rough;
    let once = s[0]!;
    // One wheel, or one shaft, is a handful of beats.
    const slowly = pace / (hums ? 5 : 10);
    for (let i = 0; i < n; i++) {
      low += soft * (this.#noise[i]! - low);
      shake += quick * (this.#noise[i]! - shake);
      const angle = 2 * Math.PI * (pos + rough * 5 * shake + 0.05 * s[2]!);
      const c = 2 * Math.cos(angle);
      let before = 0;
      let now = Math.sin(angle);
      let sum = 0;
      for (let h = 1; h <= 7; h++) {
        const off = (h - peak) / wide;
        sum += now / (1 + off * off * off * off);
        const then = c * now - before;
        before = now;
        now = then;
      }
      const swell = 1 - depth * (0.5 + 0.5 * Math.cos(2 * Math.PI * once));
      const grit = low * (hums ? 4 : 0.5) * (0.25 + rough) * (1 + 0.4 * c);
      const y = loud * swell * (sum * (hums ? 0.34 : 0.3) + grit);
      this.force[i] = this.force[i]! + y;
      pos += pace;
      once += slowly;
    }
    s[0] = wrap(once);
    s[4] = low;
    s[5] = shake;
  }

  /** Something under pressure finds a way out. */
  #blow(n: number): void {
    const s = this.#s;
    const rand = this.#rand;
    const rough = this.#rough;
    const hold = this.#hold;
    const loud = this.#level * (1 + 0.1 * s[2]!);
    // Drops get torn off the edge: short gusts on top of the steady stream.
    const spits = (14 + 40 * rough) / this.#rate;
    const fades = 1 - Math.exp(-1 / (0.013 * this.#rate));
    let spit = s[5]!;
    for (let i = 0; i < n; i++) {
      if (rand.unit() < spits) spit += rand.unit();
      spit -= spit * fades;
      s[6] = s[6]! + 0.02 * (spit - s[6]!);
      hold[i] = loud * (1 - 0.45 * rough + 1.5 * rough * s[6]!);
    }
    s[5] = spit;
    this.#jet.run(this.gas, this.#noise, n, hold);
    let low = s[4]!;
    const soft = lowpass(420, this.#rate);
    for (let i = 0; i < n; i++) {
      low += soft * (this.#noise[i]! - low);
      this.force[i] = this.force[i]! + 0.3 * low * hold[i]!;
    }
    s[4] = low;
    this.#bubble(loud * step(0.6, 0.95, rough) * (1 - this.#bright), n);
  }

  /** Steam that forms under water. A bubble rings higher the closer it gets to the top. */
  #bubble(loud: number, n: number): void {
    const b = this.#bubbles;
    const rand = this.#rand;
    if (loud < 1e-4 && b[2]! + b[5]! + b[8]! < 1e-4) return;
    for (let k = 0; k < 3; k++) {
      const at = k * 3;
      if (b[at + 2]! < 0.02 * loud && rand.unit() < (9 * n) / this.#rate) {
        b[at] = 0;
        b[at + 1] = 190 * 4 ** rand.unit();
        b[at + 2] = loud * (0.5 + rand.unit());
      }
      const fade = Math.exp(-b[at + 1]! / 9 / this.#rate);
      const rise = 1 + 9 / this.#rate;
      for (let i = 0; i < n; i++) {
        b[at] = b[at]! + (2 * Math.PI * b[at + 1]!) / this.#rate;
        const y = b[at + 2]! * Math.sin(b[at]!);
        this.gas[i] = this.gas[i]! + 0.3 * y;
        this.force[i] = this.force[i]! + 0.12 * y;
        b[at + 1] = b[at + 1]! * rise;
        b[at + 2] = b[at + 2]! * fade;
      }
    }
  }

  /** Two hard things that touch where they shouldn't, once a round or all the time. */
  #rub(from: number, pace: number, n: number): void {
    const s = this.#s;
    const rand = this.#rand;
    const rough = this.#rough;
    const b = this.#bright;
    const loud = this.#level;
    if (loud < 1e-5) return;
    const smooth = lowpass(700 + 4500 * b, this.#rate);
    const grains = mix(5200, 900, rough) / this.#rate;
    const catches = (130 + 900 * b * b) * (1 + 0.5 * s[2]!) / this.#rate;
    let pos = from;
    let low = s[4]!;
    for (let i = 0; i < n; i++) {
      // Out of true by a hair, so it touches for part of the way round, hardest in the middle.
      const there = pace > 0 ? Math.max(0, 0.5 + 0.8 * Math.cos(2 * Math.PI * (pos - Math.floor(pos)))) : 0.7 * (1 + 0.5 * s[2]!);
      const press = loud * Math.max(0, there);
      if (press > 0) {
        if (rand.unit() < grains) this.#blows.add(i, press * (0.25 + rough) * rand.white() * 1.3, 0.05 + 0.18 * (1 - b));
        // It sticks and lets go, faster the harder it is dragged.
        s[6] = s[6]! + catches * (0.6 + 0.6 * there);
        if (s[6]! >= 1) {
          s[6] = s[6]! - 1 - 0.35 * rough * rand.unit();
          this.#blows.add(i, press * (1 - 0.5 * rough), 0.5 * 0.2 ** b);
        }
      }
      low += smooth * (this.#noise[i]! - low);
      this.gas[i] = this.gas[i]! + low * press * 0.03;
      pos += pace;
    }
    s[4] = low;
  }

  /** Rubber on steel, or iron on iron. It keeps its own time, and its own loudness. */
  #sing(n: number): void {
    const [sung] = this.#sung;
    sung.fill(0, 0, n);
    this.#belt.render(this.#sung, n);
    this.#disc.render(this.#sung, n);
    let top = 0;
    for (let i = 0; i < n; i++) {
      const y = sung[i]!;
      this.gas[i] = y;
      this.force[i] = 2.2 * y;
      if (y > top || -y > top) top = Math.abs(y);
    }
    this.#level = top;
  }
}

function wrap(x: number): number {
  return x - Math.floor(x);
}

/** The short way round. */
function near(x: number): number {
  return x - Math.round(x);
}
