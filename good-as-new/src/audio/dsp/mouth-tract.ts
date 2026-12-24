/**
 * The tube between the vocal folds and the lips, and the nose beside it. Sound runs up and down in
 * it and is thrown back wherever it gets wider or narrower, so resonances aren't set anywhere: they
 * follow from where the tongue is, and slide when it moves. That sliding is what tells speech from
 * an organ.
 */
import { clamp } from './core.ts';

/** Centimetres a second, in warm damp breath. */
const SOUND = 35000;
/** What a wave keeps per section: walls are soft. */
const KEEP = 0.9965;
const KEEP_NOSE = 0.982;
/** Folds and the pockets beside them swallow treble before they throw a wave back. Corner in Hz. */
const SOFT = 9000;
const NOSE_LENGTH = 10.5;
/** Where the soft palate opens the way into the nose, as a share of the way to the lips. */
const PALATE = 0.47;
/** Smallest area that isn't shut, in square centimetres. */
const SHUT = 1e-4;

export class Tract {
  /** Sections of the mouth. Each is as long as sound travels in one sample. */
  /** Length in sections, with the part of one that is left over at the lips. */
  readonly long: number;
  readonly count: number;
  readonly #rate: number;
  /** Length that doesn't fit into whole sections, in samples. */
  readonly #rest: number;
  readonly #soft: number;
  readonly #palate: number;
  readonly #noseCount: number;
  /** Area of the nose right behind the soft palate. The first section is the gap the palate leaves. */
  readonly #noseWide: number;

  /** Waves towards the lips and back. */
  readonly #up: Float64Array;
  readonly #down: Float64Array;
  readonly #noseUp: Float64Array;
  readonly #noseDown: Float64Array;

  /** Areas now and at the end of the chunk, and the reflections between neighbours that follow. */
  readonly #area: Float64Array;
  readonly #bend: Float64Array;
  readonly #slope: Float64Array;
  readonly #noseBend: Float64Array;
  /** Last thrown back at lips, nostrils and folds, then the waves that arrived at the lips lately. */
  readonly #ends = new Float64Array(3);
  readonly #late = new Float64Array(4);
  /** Lip area, its slope, nose area, its slope, extra length, its slope. */
  readonly #end = new Float64Array(6);
  #noseLoud = 0;
  #fresh = true;

  constructor(rate: number, centimetres: number) {
    this.#rate = rate;
    this.#soft = Math.exp((-2 * Math.PI * SOFT) / rate);
    // The filter at the folds is late by this much, as if the tube were longer.
    const late = (0.5 * this.#soft) / (1 - this.#soft);
    const exact = (centimetres * rate) / SOUND - late;
    // More than one section is left to the lips, which push forward and draw back.
    this.long = exact;
    this.count = Math.floor(exact - 1);
    this.#rest = exact - this.count;
    this.#palate = Math.round(this.count * PALATE);
    this.#noseCount = Math.max(4, Math.round((NOSE_LENGTH * (centimetres / 17) ** 0.6 * rate) / SOUND));
    this.#up = new Float64Array(this.count);
    this.#down = new Float64Array(this.count);
    this.#area = new Float64Array(this.count).fill(2);
    this.#bend = new Float64Array(this.count);
    this.#slope = new Float64Array(this.count);
    this.#noseUp = new Float64Array(this.#noseCount);
    this.#noseDown = new Float64Array(this.#noseCount);
    this.#noseBend = new Float64Array(this.#noseCount);
    // Wide behind the palate, folded in the middle, narrow at the nostrils.
    const nose = Float64Array.from({ length: this.#noseCount }, (_, i) => {
      const x = (i + 0.5) / this.#noseCount;
      return 0.9 + 2.6 * Math.sin(Math.PI * Math.min(1, x * 1.15)) ** 1.5 * (1 - 0.35 * x);
    });
    this.#noseWide = nose[1]!;
    for (let i = 2; i < this.#noseCount; i++) this.#noseBend[i] = (nose[i - 1]! - nose[i]!) / (nose[i - 1]! + nose[i]!);
  }

  /** Section in which a place lies, given as a share of the way from the folds to the lips. */
  at(place: number): number {
    return clamp(Math.floor(place * this.count), 0, this.count - 1);
  }

  /**
   * Where the walls will be after the next `n` samples: a diameter in centimetres per section, the
   * opening into the nose in square centimetres, and how much longer the lips make the tube.
   */
  reach(diameters: Float64Array, nose: number, longer: number, n: number): void {
    const area = this.#area;
    const bend = this.#bend;
    const slope = this.#slope;
    const end = this.#end;
    const share = this.#fresh ? 1 : 1 / n;
    let before = 0;
    for (let i = 0; i < this.count; i++) {
      const d = diameters[i]!;
      const a = d > 0.012 ? 0.7854 * d * d : SHUT;
      area[i] = a;
      if (i > 0) {
        const goal = (before - a) / (before + a);
        if (this.#fresh) bend[i] = goal;
        slope[i] = this.#fresh ? 0 : (goal - bend[i]!) * share;
      }
      before = a;
    }
    const goals = [before, nose, longer];
    for (let k = 0; k < 3; k++) {
      if (this.#fresh) end[2 * k] = goals[k]!;
      end[2 * k + 1] = this.#fresh ? 0 : (goals[k]! - end[2 * k]!) * share;
    }
    this.#fresh = false;
  }

  /** Area of a section at the end of the chunk. */
  area(section: number): number {
    return this.#area[section]!;
  }

  /**
   * `flow` is what the folds let through, `seal` how much of a wave they throw back, both per
   * sample. `hiss` is noise made in section `where`, and in the one before if it is `wide`. Adds what leaves lips and nostrils to `out`.
   */
  run(flow: Float64Array, seal: Float64Array, hiss: Float64Array, where: number, out: Float64Array, n: number, wide = false): void {
    const up = this.#up;
    const down = this.#down;
    const bend = this.#bend;
    const slope = this.#slope;
    const ends = this.#ends;
    const late = this.#late;
    const end = this.#end;
    const count = this.count;
    const last = count - 1;
    const palate = this.#palate;
    const throat = 1 / Math.max(0.15, this.#area[0]!);
    const before = this.#area[palate - 1]!;
    const behind = this.#area[palate]!;
    let lipArea = end[0]!;
    let noseArea = end[2]!;
    let longer = end[4]!;
    const nosy = noseArea > 0.002 || end[3]! > 0 || this.#noseLoud > 1e-9;
    // A wide mouth lets treble out, a small one keeps it in.
    const radius = Math.sqrt(Math.max(0.03, this.#area[last]!) / Math.PI);
    const pole = Math.exp((-2 * Math.PI * Math.min(4700 / radius, this.#rate * 0.42)) / this.#rate);
    let turned = ends[0]!;
    let nostrils = ends[1]!;
    let folded = ends[2]!;
    const soft = this.#soft;
    let noseLoud = 0;
    const noseBend = this.#noseBend;
    const noseWide = this.#noseWide;

    for (let i = 0; i < n; i++) {
      const rest = clamp(this.#rest + longer - 1, 0, 2.999);
      const arrived = up[last]!;
      late[3] = late[2]!;
      late[2] = late[1]!;
      late[1] = late[0]!;
      late[0] = arrived;
      // The part of a section that is left over, read between the samples.
      const whole = Math.floor(rest);
      const delayed = late[whole]! + (late[whole + 1]! - late[whole]!) * (rest - whole);
      turned = turned * pole - delayed * (1 - pole) * 0.985;

      folded = folded * soft + down[0]! * (1 - soft);
      let carry = folded * seal[i]! + flow[i]! * throat;
      const first = nosy ? palate : count;
      for (let k = 1; k < first; k++) {
        const a = up[k - 1]!;
        const b = down[k]!;
        const r = bend[k]!;
        const w = r * (a - b);
        up[k - 1] = carry;
        down[k - 1] = (b + w) * KEEP;
        carry = (a + w) * KEEP;
        bend[k] = r + slope[k]!;
      }
      if (nosy) {
        const a = up[palate - 1]!;
        const b = down[palate]!;
        const c = this.#noseDown[0]!;
        const p = (2 * (before * a + behind * b + noseArea * c)) / (before + behind + noseArea);
        up[palate - 1] = carry;
        down[palate - 1] = (p - a) * KEEP;
        carry = (p - b) * KEEP;
        bend[palate] = bend[palate]! + slope[palate]!;
        noseBend[1] = (noseArea - noseWide) / (noseArea + noseWide);
        nostrils = this.#throughNose(p - c, nostrils);
        const heard = this.#heard;
        noseLoud += heard * heard;
        out[i] = out[i]! + heard;
        for (let k = palate + 1; k < count; k++) {
          const a = up[k - 1]!;
          const b = down[k]!;
          const r = bend[k]!;
          const w = r * (a - b);
          up[k - 1] = carry;
          down[k - 1] = (b + w) * KEEP;
          carry = (a + w) * KEEP;
          bend[k] = r + slope[k]!;
        }
      }
      up[last] = carry;
      down[last] = turned;
      const noise = hiss[i]!;
      if (noise !== 0) {
        up[where] = up[where]! + noise;
        down[where] = down[where]! + noise;
        if (wide) {
          up[where - 1] = up[where - 1]! + noise;
          down[where - 1] = down[where - 1]! + noise;
        }
      }
      out[i] = out[i]! + lipArea * (arrived - turned);
      lipArea += end[1]!;
      noseArea += end[3]!;
      longer += end[5]!;
    }
    ends[0] = Math.abs(turned) < 1e-18 ? 0 : turned;
    ends[1] = Math.abs(nostrils) < 1e-18 ? 0 : nostrils;
    ends[2] = Math.abs(folded) < 1e-18 ? 0 : folded;
    end[0] = lipArea;
    end[2] = noseArea;
    end[4] = longer;
    this.#noseLoud = noseLoud;
  }

  /** What left the nostrils in the last sample. */
  #heard = 0;

  /** One sample of the nose. Gives the wave that the nostrils throw back. */
  #throughNose(entering: number, nostrils: number): number {
    const up = this.#noseUp;
    const down = this.#noseDown;
    const bend = this.#noseBend;
    const last = this.#noseCount - 1;
    const arrived = up[last]!;
    const back = nostrils * 0.35 - arrived * 0.6;
    let carry = entering;
    for (let k = 1; k <= last; k++) {
      const a = up[k - 1]!;
      const b = down[k]!;
      const w = bend[k]! * (a - b);
      up[k - 1] = carry;
      down[k - 1] = (b + w) * KEEP_NOSE;
      carry = (a + w) * KEEP_NOSE;
    }
    up[last] = carry;
    down[last] = back;
    this.#heard = 0.9 * (arrived - back);
    return back;
  }

  /** Silence, with the walls where they are. */
  clear(): void {
    for (const waves of [this.#up, this.#down, this.#noseUp, this.#noseDown, this.#ends, this.#late]) waves.fill(0);
    this.#noseLoud = 0;
  }
}
