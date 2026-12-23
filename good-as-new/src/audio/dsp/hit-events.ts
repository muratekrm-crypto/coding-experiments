/**
 * What hands do, written down as blows: which things meet, how hard, how long after one another.
 * Bolts are measured across their flats in millimetres, as on the spanner (10 to 24). Everything
 * else is measured along its longest side in metres. Every event begins at its first sample.
 *
 * Each of them is a tiny story: a touch before the blow, the blow, what it shakes loose, and how
 * it comes to rest. The order never changes, the distances and the places always do.
 */
import { Rand, clamp } from './core.ts';
import { contact } from './hit-bodies.ts';
import type { Body, MaterialId, ShapeId } from './hit-bodies.ts';
import type { Blow, Phrase } from './hit.ts';

export type Score = Omit<Phrase, 'id'>;

/** What a thing can be laid or dropped on. */
export type SurfaceId = 'cloth' | 'bench' | 'floor' | 'tray' | 'engine' | 'car';

interface Surface {
  readonly body: Body;
  /** What is felt first, which is not always what rings. */
  readonly skin: MaterialId;
  /** Share of its speed a hard thing keeps when it bounces. */
  readonly spring: number;
}

export const SURFACES: Readonly<Record<SurfaceId, Surface>> = {
  cloth: { body: { material: 'wood', shape: 'plate', size: 1.3, thick: 0.045, grip: 0.3, which: 11 }, skin: 'cloth', spring: 0.08 },
  bench: { body: { material: 'wood', shape: 'plate', size: 1.3, thick: 0.045, which: 11 }, skin: 'wood', spring: 0.3 },
  floor: { body: { material: 'concrete', shape: 'block', size: 1.4, which: 12 }, skin: 'concrete', spring: 0.42 },
  tray: { body: { material: 'sheet', shape: 'plate', size: 0.28, thick: 0.0012, grip: 0.05, which: 5 }, skin: 'sheet', spring: 0.5 },
  engine: { body: { material: 'iron', shape: 'block', size: 0.42, which: 13 }, skin: 'iron', spring: 0.35 },
  car: { body: { material: 'enamel', shape: 'plate', size: 0.8, thick: 0.0011, grip: 0.3, which: 14 }, skin: 'enamel', spring: 0.4 },
};

/** The usual shape of something made of this. */
const SHAPE: Readonly<Record<MaterialId, ShapeId>> = {
  steel: 'bar', iron: 'block', brass: 'bar', aluminium: 'block', sheet: 'plate', enamel: 'plate', glass: 'cup',
  plastic: 'block', wood: 'bar', concrete: 'block', rubber: 'block', cloth: 'block', skin: 'block',
};

/** Writes blows down. Whoever adds events in a file of their own uses this one too. */
export class Writer {
  readonly bodies: Body[] = [];
  readonly blows: Blow[] = [];
  readonly #chance: Rand;

  constructor(chance: Rand) {
    this.#chance = chance;
  }

  /** `x`, give or take this share of it. */
  about(x: number, share: number): number {
    return x * (1 + share * this.#chance.white());
  }

  between(a: number, b: number): number {
    return a + (b - a) * this.#chance.unit();
  }

  body(body: Body): number {
    // A hair higher or lower each time: warmth, dirt, the way it lies.
    this.bodies.push({ ...body, bend: (body.bend ?? 1) * this.about(1, 0.006) });
    return this.bodies.length - 1;
  }

  /** One push on one body. Levels vary by a decibel or so, places by a lot. */
  hit(at: number, body: number, level: number, width: number, rest: Partial<Blow> = {}): void {
    this.blows.push({ at, body, level: this.about(level, 0.14), width: this.about(width, 0.15), place: this.#chance.unit(), ...rest });
  }

  /** Two bodies that meet. */
  meet(at: number, a: number, levelA: number, b: number, levelB: number, width: number, rest: Partial<Blow> = {}): void {
    this.hit(at, a, levelA, width, rest);
    this.hit(at, b, levelB, width, rest);
  }

  /** Grit, fibres, skin: a short rub. */
  rub(at: number, body: number, level: number, seconds: number, rise = 0.2): void {
    this.hit(at, body, level, seconds, { grain: 1, rise });
  }
}

const bolt = (mm: number, grip = 0): Body => ({
  // A real bolt this small rings above what we hear. Ours is slimmer, as it would be in a film.
  material: 'steel', shape: 'bar', size: mm * 0.0032, thick: mm * 0.0001, grip, which: Math.round(mm),
});
const spanner = (mm: number, grip = 0.35): Body => ({
  material: 'steel', shape: 'bar', size: 0.05 + 0.0098 * mm, thick: 0.004 + 0.00022 * mm, grip, which: 40 + Math.round(mm),
});
/** The iron around a bolt. More of it answers to a bigger one. */
const boss = (mm: number): Body => ({ material: 'iron', shape: 'block', size: 0.14 + 0.02 * mm, which: 3 });

/** All of the engine, deep and short. */
const block = (mm: number, grip = 0.45): Body => ({ material: 'iron', shape: 'block', size: 0.9 + 0.075 * mm, grip, which: 4 });

const bolted = (mm: number): number => clamp(Number.isFinite(mm) ? mm : 13, 6, 36);
const metres = (size: number, usual: number): number => clamp(Number.isFinite(size) ? size : usual, 0.01, 1.5);
const share = (x: number, most = 1): number => clamp(Number.isFinite(x) ? x : 0, 0, most);

/** Seconds from the first tick of `bolt.crack` to the crack itself, for whoever moves the spanner. */
export function crackLead(tight: number): number {
  return 0.016 + 0.018 * share(tight, 1.4);
}

/** How something comes to rest after it fell: when it touches again and how hard, 1 being the first time. */
export function bounces(w: Writer, drop: number, spring: number, most: number, touch: (at: number, speed: number, k: number) => void): number {
  let speed = 1;
  let at = 0;
  for (let k = 0; k < most; k++) {
    touch(at, speed, k);
    // It turns in the air and lands on a corner, or flat: never twice as far.
    speed *= w.between(0.72, 1.24) * spring;
    if (speed < 0.035) break;
    at += Math.max(0.009, 2 * speed * (drop / 9.81));
  }
  return at;
}

const EVENTS = {
  /** A bolt lets go. `tight` 1 is as tight as it should be, 1.4 is rusted in. */
  'bolt.crack'(w: Writer, size = 13, tight = 1) {
    const mm = bolted(size);
    const t = share(tight, 1.4);
    const [head, tool, iron] = [w.body(bolt(mm, 0.35)), w.body(spanner(mm)), w.body(boss(mm))];
    const deep = w.body(block(mm));
    // The thread says it first, twice or three times.
    const lead = crackLead(t);
    const dry = contact('steel', 'iron', 0.01, 0.4);
    w.meet(0, head, 0.012 + 0.012 * t, iron, 0.018 + 0.014 * t, dry);
    w.meet(w.about(lead * 0.5, 0.2), head, 0.015 + 0.015 * t, iron, 0.02 + 0.018 * t, dry);
    if (t > 0.6) w.hit(w.about(lead * 0.8, 0.08), iron, 0.03 * t, dry);
    // Then all of it at once. The tighter, the shorter, the brighter.
    const loud = (0.05 + 0.13 * t) * (0.8 + mm / 65);
    const width = contact('steel', 'steel', mm / 1000, 0.6) * (2.9 - 1.75 * Math.min(1.2, t));
    w.hit(lead, iron, loud * 0.75, width * 1.6);
    // The whole engine feels it: that is where the weight comes from.
    w.hit(lead, deep, loud * 0.75, 0.0016 - 0.0004 * t);
    w.hit(lead, tool, loud * 0.7, width);
    w.hit(lead, head, loud * (0.15 + 0.4 * t), width * 0.8);
    w.rub(lead, iron, loud * 0.3, 0.012 + 0.006 * t, 0.1);
    // The jaw slaps over to the other flat, once or twice.
    const slap = lead + w.between(0.014, 0.03) * (0.7 + mm / 40);
    w.meet(slap, tool, loud * 0.3, head, loud * 0.17, width * 1.3);
    w.meet(slap + w.between(0.02, 0.045), tool, loud * 0.1, iron, loud * 0.06, width * 1.8);
  },

  /** A bolt falls into the tin tray. `full` 0 to 1: bolts lie there already, ring along and dull it. */
  'bolt.tray'(w: Writer, size = 13, full = 0) {
    const mm = bolted(size);
    const f = share(full);
    const tin = w.body({ ...SURFACES.tray.body, grip: 0.05 + 0.4 * f });
    const it = w.body(bolt(mm));
    const other = f > 0 ? w.body(bolt(w.between(10, 19), 0.2)) : -1;
    const loud = 0.085 + 0.0052 * (mm - 10);
    const end = bounces(w, w.between(1.0, 1.5), 0.48, 8, (at, speed, k) => {
      const width = contact('steel', 'sheet', mm / 1000, speed);
      w.meet(at, tin, loud * speed ** 0.8, it, loud * 0.75 * speed ** 0.7, width);
      if (k > 0 && w.between(0, 1) < f * 0.6) w.meet(at + 0.002, other, loud * 0.5 * speed ** 0.7, it, loud * 0.3 * speed, width * 0.6);
    });
    // It rolls on its head until it finds its place.
    let at = end;
    let step = w.between(0.05, 0.075) * (mm / 13) ** 0.5;
    for (let k = 0; k < 5; k++) {
      at += step;
      step *= w.between(0.62, 0.95);
      const speed = 0.13 * 0.68 ** k;
      w.meet(at, tin, loud * speed, it, loud * speed * 0.8, contact('steel', 'sheet', mm / 1000, 0.1));
    }
  },

  /** The head meets its seat when a bolt goes home. */
  'bolt.seat'(w: Writer, size = 13) {
    const mm = bolted(size);
    const [iron, head, tool] = [w.body(boss(mm)), w.body(bolt(mm, 0.6)), w.body(spanner(mm, 0.7))];
    const deep = w.body(block(mm));
    const width = contact('steel', 'iron', mm / 1000, 0.5);
    w.meet(0, head, 0.03, tool, 0.02, width);
    w.rub(0, iron, 0.02, 0.016, 0.7);
    const home = w.about(0.013, 0.2);
    w.hit(home, deep, 0.13 + 0.002 * mm, 0.0011);
    w.hit(home, iron, 0.12, width * 1.8);
    w.hit(home, head, 0.05, width);
    w.hit(home + w.between(0.012, 0.02), tool, 0.02, width * 1.5);
  },

  /** The thread goes. It snaps, crumbles, and then nothing holds any more. */
  'bolt.strip'(w: Writer, size = 13) {
    const mm = bolted(size);
    const [iron, head, tool] = [w.body(boss(mm)), w.body(bolt(mm, 0.5)), w.body(spanner(mm, 0.5))];
    const deep = w.body(block(mm));
    const width = contact('steel', 'iron', mm / 1000, 0.6);
    w.meet(0, iron, 0.05, head, 0.04, width);
    w.meet(0.012, iron, 0.17, tool, 0.1, width);
    let at = 0.03;
    for (let k = 0; k < 9; k++) {
      const left = 0.8 ** k;
      w.rub(at, iron, 0.14 * left, w.between(0.008, 0.02), 0.12);
      w.hit(at, head, 0.06 * left * w.between(0.3, 1), width * (1 + 0.25 * k));
      at += w.between(0.014, 0.03) * (1 + 0.12 * k);
    }
    // The spanner falls into the slack.
    w.hit(at + 0.03, deep, 0.1, 0.0016);
    w.hit(at + 0.03, tool, 0.05, width * 3);
  },

  /** The spanner finds the bolt: over one edge, over the other, down. */
  'spanner.fit'(w: Writer, size = 13) {
    const mm = bolted(size);
    const [tool, head, iron] = [w.body(spanner(mm, 0.45)), w.body(bolt(mm, 0.4)), w.body(boss(mm))];
    const width = contact('steel', 'steel', mm / 1000, 0.3);
    const second = w.between(0.016, 0.03);
    const third = second + w.between(0.018, 0.034);
    w.meet(0, tool, 0.045, head, 0.04, width);
    w.meet(second, tool, 0.028, head, 0.03, width * 1.2);
    w.meet(third, tool, 0.06, iron, 0.045, width * 1.6);
  },

  /** The spanner skates off and meets something hard. */
  'spanner.slip'(w: Writer, size = 13) {
    const mm = bolted(size);
    const [tool, head, iron] = [w.body(spanner(mm, 0.15)), w.body(bolt(mm, 0.4)), w.body(SURFACES.engine.body)];
    const width = contact('steel', 'steel', mm / 1000, 1);
    w.meet(0, tool, 0.07, head, 0.09, width);
    w.rub(0, tool, 0.07, 0.06, 0.15);
    for (let k = 1; k < 5; k++) w.meet(k * w.about(0.011, 0.25), head, 0.05 * 0.8 ** k, tool, 0.04 * 0.8 ** k, width);
    const clang = w.between(0.07, 0.1);
    w.meet(clang, tool, 0.2, iron, 0.17, width * 1.4);
    // The hand closes around it again.
    w.meet(clang + w.between(0.07, 0.11), tool, 0.07, iron, 0.05, width * 1.6, { grip: 0.35 });
  },

  /** One tooth of the ratchet: the pawl drops, the spring sets it. `speed` 0 to 1 is how fast it is swung. */
  'ratchet.click'(w: Writer, speed = 0.4) {
    const v = share(speed);
    const gear = w.body({ material: 'steel', shape: 'ring', size: 0.034, thick: 0.0024, grip: 0.45, which: 21 });
    const handle = w.body({ material: 'steel', shape: 'bar', size: 0.19, thick: 0.012, grip: 0.6, which: 22 });
    const width = contact('steel', 'steel', 0.006, 0.4 + v);
    w.meet(0, gear, 0.045 + 0.03 * v, handle, 0.03 + 0.02 * v, width);
    w.meet(w.about(0.0062 - 0.003 * v, 0.1), gear, 0.055 + 0.04 * v, handle, 0.045 + 0.03 * v, width * 1.7);
  },

  /** A stuck part gives by a hair and springs back. */
  'part.stick'(w: Writer, size = 0.25, material: MaterialId = 'aluminium') {
    const L = metres(size, 0.25);
    const [it, seat] = [w.body({ material, shape: SHAPE[material], size: L, grip: 0.75, which: 31 }), w.body(SURFACES.engine.body)];
    const gum = w.body({ material: 'rubber', shape: 'block', size: 0.12, which: 32 });
    const width = 0.0009 + 0.002 * L;
    w.rub(0, gum, 0.05, w.between(0.05, 0.08), 0.5);
    w.meet(0, seat, 0.05, it, 0.05, width);
    const back = w.between(0.06, 0.09);
    w.meet(back, seat, 0.09, it, 0.08, width * 0.8);
    w.hit(back, gum, 0.05, 0.003);
  },

  /** And off it comes. */
  'part.pop'(w: Writer, size = 0.25, material: MaterialId = 'aluminium') {
    const L = metres(size, 0.25);
    const it = w.body({ material, shape: SHAPE[material], size: L, thick: undefined, grip: 0.3, which: 31 });
    const [seat, gum] = [w.body(SURFACES.engine.body), w.body({ material: 'rubber', shape: 'block', size: 0.07 + 0.35 * L, which: 33 })];
    const loud = 0.13 + 0.16 * Math.sqrt(L);
    // What glued it tears first.
    w.rub(0, gum, 0.05, 0.03, 0.8);
    w.hit(0, seat, 0.025, 0.0004);
    const off = w.about(0.028, 0.12);
    w.hit(off, gum, loud * 0.95, 0.0035 + 0.004 * L);
    w.hit(off, it, loud * 0.75, contact(material, 'iron', 0.05 + 0.2 * L, 0.8));
    w.hit(off, seat, loud * 0.4, 0.0006);
    w.hit(off + w.between(0.03, 0.055), it, loud * 0.2, contact(material, 'iron', 0.04, 0.4), { grip: 0.4 });
  },

  /** Something is laid down: one edge, then the rest of it. */
  'part.set'(w: Writer, on: SurfaceId = 'cloth', size = 0.2, material: MaterialId = 'aluminium') {
    const L = metres(size, 0.2);
    const { body, skin } = SURFACES[on] ?? SURFACES.bench;
    const it = w.body({ material, shape: SHAPE[material], size: L, grip: 0.65, which: 31 });
    const under = w.body(body);
    const loud = 0.1 + 0.16 * Math.sqrt(L);
    const width = contact(material, skin, 0.03 + 0.2 * L, 0.35);
    const flat = w.between(0.035, 0.06);
    // Something soft in between keeps the thing itself nearly quiet.
    const own = skin === 'cloth' ? 0.35 : 0.8;
    w.meet(0, under, loud * 0.55, it, loud * 0.5 * own, width);
    w.meet(flat, under, loud, it, loud * 0.75 * own, width * 1.3);
    w.meet(flat + w.between(0.03, 0.05), under, loud * 0.22, it, loud * 0.2 * own, width);
    if (skin === 'cloth') {
      const rag = w.body({ material: 'cloth', shape: 'block', size: 0.14, which: 34 });
      w.rub(0, rag, 0.035, 0.09, 0.4);
      w.rub(flat, rag, 0.03, 0.1, 0.2);
    }
  },

  /** The back of the hand meets something that is in the way. */
  'knock'(w: Writer, material: MaterialId = 'iron', force = 0.5) {
    const v = 0.35 + share(force);
    const shape = material === 'glass' ? 'plate' : SHAPE[material];
    const thing = w.body({ material, shape, size: shape === 'plate' ? 0.5 : 0.3, thick: material === 'glass' ? 0.004 : undefined, grip: 0.15, which: 35 });
    const hand = w.body({ material: 'skin', shape: 'block', size: 0.13, which: 36 });
    // Knuckles are bone with a little leather around it.
    const width = contact('wood', material, 0.03, v);
    w.hit(0, hand, 0.09 * v, 0.0035);
    w.hit(0, thing, 0.16 * v, width);
    w.meet(w.between(0.02, 0.045), thing, 0.05 * v, hand, 0.03 * v, width * 1.5);
  },

  /** Something falls and comes to rest. */
  'drop'(w: Writer, material: MaterialId = 'steel', size = 0.1, on: SurfaceId = 'floor') {
    const L = metres(size, 0.1);
    const { body, skin, spring } = SURFACES[on] ?? SURFACES.floor;
    const it = w.body({ material, shape: SHAPE[material], size: L, which: 37 });
    const under = w.body(body);
    const loud = 0.1 + 0.26 * Math.sqrt(L);
    const lively = material === 'rubber' ? 1.5 : material === 'cloth' ? 0.1 : 1;
    // A heavy thing has little spring, a long one lands on one end and then on the other.
    const end = bounces(w, 2.2, (spring * lively) / (1 + 0.6 * L), 6, (at, speed) => {
      const width = contact(material, skin, 0.03 + 0.1 * L, speed);
      w.meet(at, under, loud * 0.9 * speed ** 0.8, it, loud * 0.8 * speed ** 0.7, width);
      w.meet(at + w.between(0.012, 0.03) * (0.5 + 3 * L), under, loud * 0.35 * speed, it, loud * 0.4 * speed, width);
    });
    if (spring > 0.2) w.meet(end + 0.05, under, loud * 0.05, it, loud * 0.06, contact(material, skin, 0.03, 0.1));
  },

  /** A thumb presses the tape down, and once more. */
  'tape.press'(w: Writer) {
    const [thumb, film] = [w.body({ material: 'skin', shape: 'block', size: 0.09, which: 41 }), w.body({ material: 'cloth', shape: 'block', size: 0.05, which: 42 })];
    for (const [at, level] of [[0, 1], [w.between(0.11, 0.15), 0.7]] as const) {
      w.hit(at, thumb, 0.06 * level, 0.006);
      w.rub(at, film, 0.05 * level, w.between(0.05, 0.08), 0.15);
    }
  },

  /** Half a turn of wire around wire. */
  'wire.twist'(w: Writer, tight = 0.5) {
    const t = share(tight);
    const wire = w.body({ material: 'brass', shape: 'bar', size: 0.05, thick: 0.0011, grip: 0.55, bend: 1 + 0.35 * t, which: 43 });
    const skin = w.body({ material: 'plastic', shape: 'block', size: 0.06, which: 44 });
    let at = 0;
    for (let k = 0; k < 7; k++) {
      const loud = (0.02 + 0.03 * t) * w.between(0.4, 1);
      w.hit(at, wire, loud, 0.0004);
      w.rub(at, skin, loud * 0.9, w.between(0.008, 0.02), 0.15);
      at += w.between(0.012, 0.034);
    }
  },

  /** Cloth is taken, shaken out or put down. `much` 0 to 1. */
  'cloth'(w: Writer, much = 0.5) {
    const m = share(much);
    const [fold, thread] = [w.body({ material: 'cloth', shape: 'block', size: 0.16, which: 45 }), w.body({ material: 'cloth', shape: 'block', size: 0.035, which: 46 })];
    w.rub(0, thread, 0.02 + 0.022 * m, w.between(0.06, 0.1), 0.25);
    const second = w.between(0.06, 0.1);
    w.rub(second, thread, 0.015 + 0.02 * m, w.between(0.1, 0.17), 0.3);
    w.rub(second, fold, 0.015 + 0.035 * m, w.between(0.07, 0.12), 0.35);
    if (m > 0.6) w.hit(second + 0.05, fold, 0.07 * m, 0.005);
  },

  /** A glass of tea is put on its saucer. */
  'tea.set'(w: Writer) {
    const glass = w.body({ material: 'glass', shape: 'cup', size: 0.055, thick: 0.0028, grip: 0.3, which: 51 });
    const saucer = w.body({ material: 'glass', shape: 'plate', size: 0.11, thick: 0.004, grip: 0.45, which: 52 });
    const spoon = w.body({ material: 'steel', shape: 'bar', size: 0.11, thick: 0.0014, grip: 0.15, which: 53 });
    const width = contact('glass', 'glass', 0.03, 0.3);
    w.meet(0, saucer, 0.05, glass, 0.045, width);
    const down = w.between(0.022, 0.04);
    w.meet(down, saucer, 0.075, glass, 0.05, width * 1.3, { grip: 0.3 });
    // The spoon always has the last word.
    w.meet(down + w.between(0.02, 0.05), spoon, 0.035, saucer, 0.02, width);
    w.hit(down + w.between(0.07, 0.11), spoon, 0.018, width);
  },

  /** Sugar is stirred. */
  'tea.spoon'(w: Writer, rounds = 3) {
    const n = Math.round(clamp(Number.isFinite(rounds) ? rounds : 3, 1, 8) * 2);
    const glass = w.body({ material: 'glass', shape: 'cup', size: 0.055, thick: 0.0028, grip: 0.12, which: 51 });
    const spoon = w.body({ material: 'steel', shape: 'bar', size: 0.11, thick: 0.0014, grip: 0.5, which: 53 });
    const width = contact('steel', 'glass', 0.02, 0.3);
    const beat = w.between(0.12, 0.15);
    let at = 0;
    for (let k = 0; k < n; k++) {
      // One side is nearer to the hand than the other.
      const loud = 0.05 * (k % 2 === 0 ? 1 : 0.66) * w.between(0.75, 1.1);
      w.meet(at, glass, loud, spoon, loud * 0.45, width);
      at += w.about(beat, 0.12);
    }
  },
};

type Tail<F> = F extends (w: Writer, ...rest: infer A) => void ? A : never;

export type HitEvent = keyof typeof EVENTS;
export type HitArgs<E extends HitEvent> = Tail<(typeof EVENTS)[E]>;
export const HIT_EVENTS = Object.keys(EVENTS) as HitEvent[];

/** Writes an event down. The same `chance` in the same state gives the same score. */
export function compose<E extends HitEvent>(event: E, chance: Rand, ...args: HitArgs<E>): Score {
  return write(chance, (w) => (EVENTS[event] as (w: Writer, ...rest: HitArgs<E>) => void)(w, ...args));
}

export function write(chance: Rand, story: (w: Writer) => void): Score {
  const writer = new Writer(chance);
  story(writer);
  writer.blows.sort((a, b) => a.at - b.at);
  return { bodies: writer.bodies, blows: writer.blows };
}
