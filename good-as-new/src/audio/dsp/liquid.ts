/**
 * Water, tea and oil: a jet, the bubbles it drags under, the drops that fly off, and the vessel
 * around it all. One voice is one place where something runs, and lives from being told, frame by
 * frame, how strongly. Single drops and splashes are told once and need nobody afterwards.
 */
import { Band, Drift, Hush, Patter } from './air-band.ts';
import { CHUNK, Modes, Rand, clamp, pole, sane } from './core.ts';
import { ring, tones } from './hit-bodies.ts';
import { soften } from './hit.ts';
import { Bubbles } from './liquid-bubbles.ts';
import { FLOWS, VESSELS, columnHz, stream } from './liquid-recipes.ts';
import type { FlowId, Vessel, VesselId } from './liquid-recipes.ts';

/** A drop that falls into liquid, or a lump of it that is thrown. */
export interface Drop {
  /** Rises from drop to drop; each number is heard once. */
  id: number;
  /** Seconds from now. */
  at?: number;
  /** Millimetres across. 2 is a tear, 6 the fattest there is. */
  size: number;
  /** 0 is a single drop. Up to 1 it is more and more of a splash, a bucketful at the end. */
  much?: number;
}

export interface LiquidParams {
  kind: FlowId;
  /** 0 to 1. */
  flow: number;
  /** How full the vessel is, 0 to 1. */
  fill: number;
  /** 0 is water, 1 is cold oil. */
  thick: number;
  into: VesselId;
  /** The latest drops. Old ones may still be in it, so that none gets lost on the way here. */
  drops: readonly Drop[];
}

export const LIQUID_OUTPUTS = ['liquid'] as const;

/** Seconds after the last word from outside until nobody pours any more. */
const PATIENCE = 0.12;
const WALLS = 14;
const MOST_DROPS = 24;
/** Loudness of the three notes of the air in a vessel. */
const COLUMN = [2.6, 1.5, 0.8] as const;
/** How much each of them has to be turned up to sit at the same level. */
const LOUDNESS: Readonly<Record<FlowId, number>> = { pour: 0.052, gurgle: 0.045, gush: 0.12, boil: 0.05, tap: 0.085, stir: 0.05 };

export class Liquid {
  readonly outputs = LIQUID_OUTPUTS;
  readonly #rate: number;
  readonly #chance = new Rand(0x3c6ef);
  readonly #bubbles: Bubbles;
  readonly #patter: Patter;
  readonly #hush: Hush;
  readonly #unrest = new Drift(0x71);
  readonly #sway = new Drift(0x72);
  readonly #hiss: Band;
  readonly #roar: Band;
  readonly #spatter: Band;
  readonly #crown: Band;
  readonly #columns: readonly [Band, Band, Band];
  readonly #walls: Modes;
  readonly #tones = tones();
  readonly #s = stream();

  readonly #noise = new Float64Array(CHUNK);
  readonly #puffs = new Float64Array(CHUNK);
  readonly #dry = new Float64Array(CHUNK);
  readonly #hits = new Float64Array(CHUNK);
  readonly #wet = new Float64Array(CHUNK);

  #kind: FlowId = 'pour';
  #wanted: FlowId = 'pour';
  #vessel: VesselId = 'floor';
  #wantedVessel: VesselId = 'floor';
  readonly #to = { flow: 0, fill: 0, thick: 0 };
  #silent = Infinity;
  #flow = 0;
  #fill = 0;
  #thick = 0;
  #open = 0;
  #tuned = -1;
  #phase = 0;
  #next = 1;
  #swell = 0;
  /** Gains at the end of the last chunk, from where the next one glides on. */
  readonly #g = new Float64Array(8);

  #last = 0;
  readonly #dropAt = new Float64Array(MOST_DROPS).fill(-1);
  readonly #dropSize = new Float64Array(MOST_DROPS);
  readonly #dropMuch = new Float64Array(MOST_DROPS);
  /** What is left of the last splash. */
  #splash = 0;
  #splashSize = 0;
  #quiet = 1;

  constructor(sampleRate: number) {
    this.#rate = sampleRate;
    this.#bubbles = new Bubbles(sampleRate, 0x9e37);
    this.#hush = new Hush(sampleRate, 0x3c6f, 4000);
    this.#patter = new Patter(sampleRate, 0x79b9);
    const band = () => new Band(sampleRate);
    this.#hiss = band();
    this.#roar = band();
    this.#spatter = band();
    this.#crown = band();
    this.#columns = [band(), band(), band()];
    this.#walls = new Modes(sampleRate, WALLS);
  }

  set(p: Partial<LiquidParams>): void {
    if (p.kind !== undefined && p.kind in FLOWS) this.#wanted = p.kind;
    if (p.into !== undefined && p.into in VESSELS) this.#wantedVessel = p.into;
    const to = this.#to;
    to.fill = sane(p.fill, 0, 1, to.fill);
    to.thick = sane(p.thick, 0, 1, to.thick);
    if (p.flow !== undefined) {
      to.flow = sane(p.flow, 0, 1.2, 0);
      this.#silent = 0;
    }
    for (const drop of p.drops ?? []) {
      if (!(drop.id > this.#last)) continue;
      this.#last = drop.id;
      const k = this.#dropAt.indexOf(-1);
      if (k < 0) continue;
      this.#dropAt[k] = sane(drop.at, 0, 20, 0) * this.#rate;
      this.#dropSize[k] = sane(drop.size, 0.5, 9, 4);
      this.#dropMuch[k] = sane(drop.much, 0, 1, 0);
    }
  }

  render(out: readonly Float32Array[], n: number): void {
    for (let at = 0; at < n; at += CHUNK) this.#chunk(out[0]!, at, Math.min(CHUNK, n - at));
  }

  #chunk(out: Float32Array, at: number, n: number): void {
    const seconds = n / this.#rate;
    const perSecond = this.#rate / n;
    this.#silent += seconds;
    const runs = this.#silent < PATIENCE && this.#to.flow > 0;
    for (let k = 0; k < MOST_DROPS; k++) {
      const wait = this.#dropAt[k]!;
      if (wait < 0) continue;
      if (wait < n) this.#fall(wait, this.#dropSize[k]!, this.#dropMuch[k]!);
      this.#dropAt[k] = wait < n ? -1 : wait - n;
    }
    if (!runs && this.#open < 1e-4 && this.#bubbles.still && this.#splash === 0 && this.#quiet > 0.05) return;

    // Something else, or into something else, only once this has run dry.
    const other = this.#wanted !== this.#kind || this.#wantedVessel !== this.#vessel || this.#tuned < 0;
    if (other && this.#open < 0.01) {
      this.#kind = this.#wanted;
      this.#vessel = this.#wantedVessel;
      this.#flow = this.#to.flow;
      this.#fill = this.#to.fill;
      this.#thick = this.#to.thick;
      this.#tuned = -1;
    }
    this.#flow += (this.#to.flow - this.#flow) * pole(this.#to.flow > this.#flow ? 0.02 : 0.06, perSecond);
    this.#fill += (this.#to.fill - this.#fill) * pole(0.08, perSecond);
    this.#thick += (this.#to.thick - this.#thick) * pole(0.08, perSecond);
    const open = runs && !other ? 1 : 0;
    this.#open += (open - this.#open) * pole(open ? 0.012 : 0.05, perSecond);

    const s = this.#s;
    FLOWS[this.#kind](s, this.#flow, this.#fill, this.#thick);
    const vessel: Vessel = VESSELS[this.#vessel];
    if (Math.abs(this.#fill - this.#tuned) > 0.015 || this.#tuned < 0) this.#tune(vessel);

    const drift = 1 + s.unrest * this.#unrest.next(seconds, 0.22);
    const swell = this.#glug(s, seconds) * Math.max(0.15, drift);
    const loud = this.#open * LOUDNESS[this.#kind] * Math.sqrt(clamp(this.#flow * 4, 0, 1));
    const splash = this.#splash;
    this.#splash = splash < 1e-3 ? 0 : splash * Math.exp(-seconds / (0.045 + 0.13 * this.#splashSize));

    const hits = this.#hits;
    const dry = this.#dry;
    const wet = this.#wet;
    const noise = this.#noise;
    hits.fill(0, 0, n);
    dry.fill(0, 0, n);
    const often = s.rate * this.#open * swell;
    if (often > 0) this.#bubbles.shower(n, often, s.small, s.large, 1.3 * s.bubbles * loud * (0.5 + 0.5 * swell), s.rise);
    if (splash > 0.02) this.#bubbles.shower(n, (120 + 900 * this.#splashSize) * splash, 0.7, 2.5 + 9 * this.#splashSize, 0.02 + 0.045 * this.#splashSize, 0.25);
    this.#bubbles.run(dry, n);

    this.#hush.fill(noise, n);
    const wander = 1 + 0.12 * this.#sway.next(seconds, 0.09);
    this.#band(0, this.#hiss, noise, dry, n, s.hissHz * wander, s.hissWidth, s.hiss * loud * swell);
    this.#band(1, this.#roar, noise, dry, n, s.roarHz * wander, 1.3, 2.2 * s.roar * loud * swell);
    // Drops on their own way strike the vessel, and the wall says so.
    const flies = splash > 0.02 ? 300 + 900 * this.#splashSize : s.spatterOften * (0.3 + 0.7 * drift);
    this.#patter.run(this.#puffs, n, Math.max(1, flies), splash > 0.02 ? 2.4 : s.spatterMillis);
    this.#band(2, this.#spatter, this.#puffs, hits, n, s.spatterHz, 1.5, s.spatter * loud);
    this.#band(3, this.#crown, this.#puffs, dry, n, 2900 - 1500 * this.#splashSize, 1.8, (0.05 + 0.22 * this.#splashSize) * splash);

    for (let i = 0; i < n; i++) wet[i] = dry[i]! + hits[i]!;
    // The air above the liquid sings along; the fuller, the higher.
    const first = columnHz(vessel, this.#fill) * (1 + 0.01 * drift);
    const share = s.column * vessel.column * (1 - 0.35 * this.#thick);
    for (let k = 0; k < 3; k++) {
      this.#band(4 + k, this.#columns[k]!, dry, wet, n, first * (2 * k + 1), 0.09 + 0.05 * k, share * COLUMN[k]!);
    }
    for (let i = 0; i < n; i++) hits[i] = (hits[i]! * 2 + dry[i]! * 0.3) * s.walls * vessel.ring;
    this.#walls.run(hits, wet, n);

    let high = 0;
    for (let i = 0; i < n; i++) {
      const y = wet[i]!;
      high = Math.max(high, Math.abs(y));
      out[at + i] = out[at + i]! + soften(y);
    }
    this.#quiet = high < 2e-5 ? this.#quiet + seconds : 0;
  }

  #band(k: number, band: Band, from: Float64Array, to: Float64Array, n: number, hz: number, width: number, gain: number): void {
    band.run(from, to, n, hz, width, this.#g[k]!, gain);
    this.#g[k] = gain;
  }

  /** The stream swells each time the vessel it comes from gets its breath. Never quite in time. */
  #glug(s: { glug: number; glugDepth: number }, seconds: number): number {
    this.#phase += s.glug * seconds;
    if (this.#phase >= this.#next) {
      this.#phase = 0;
      this.#next = 0.6 + 0.8 * this.#chance.unit();
      this.#swell = 0.6 + 0.6 * this.#chance.unit();
    }
    const t = this.#phase / this.#next;
    const wave = t < 0.3 ? Math.sin((Math.PI / 2) * (t / 0.3)) : Math.cos((Math.PI / 2) * ((t - 0.3) / 0.7)) ** 1.5;
    return 1 - s.glugDepth + s.glugDepth * 1.7 * this.#swell * wave;
  }

  /** One drop lands, or many at once. */
  #fall(wait: number, size: number, much: number): void {
    const rand = this.#chance;
    if (much > 0) {
      this.#splash = Math.max(this.#splash, 1);
      this.#splashSize = much;
      this.#quiet = 0;
      // The hollow it tears open closes with a gulp.
      const gulp = (0.05 + 0.09 * much) * this.#rate;
      this.#bubbles.add(7 + 16 * much, 0.05 + 0.1 * much, 0.12, wait + gulp * (0.8 + 0.4 * rand.unit()));
      this.#bubbles.add(4 + 9 * much, 0.04 + 0.07 * much, 0.2, wait + gulp * (1.3 + 0.6 * rand.unit()));
      return;
    }
    // The touch is hardly heard. What everybody knows is the bubble it leaves behind, a moment later.
    this.#bubbles.add(0.33 + 0.05 * size, 0.01, 0, wait);
    const later = (0.007 + 0.0045 * size * (0.8 + 0.5 * rand.unit())) * this.#rate;
    const radius = size * (0.3 + 0.24 * rand.unit());
    this.#bubbles.add(radius, 0.03 + 0.012 * size * (0.7 + 0.6 * rand.unit()), 0.25 + 0.5 * rand.unit(), wait + later);
    if (rand.unit() < 0.45) this.#bubbles.add(radius * (0.4 + 0.35 * rand.unit()), 0.02, 0.4, wait + later * (1.4 + rand.unit()));
    this.#quiet = 0;
  }

  /** Full walls ring lower and shorter. */
  #tune(vessel: Vessel): void {
    this.#tuned = this.#fill;
    const t = this.#tones;
    ring(vessel.wall, t);
    for (let k = 0; k < WALLS; k++) {
      if (k >= t.count) {
        this.#walls.tune(k, 100, 1, 0);
        continue;
      }
      const hz = t.hz[k]! * (1 - 0.28 * this.#fill);
      this.#walls.tune(k, hz, (t.fade[k]! * (1 + 5 * this.#fill)) / (Math.PI * hz), 0.6 * t.gain[k]!);
    }
  }
}
