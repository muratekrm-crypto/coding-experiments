// The jukebox's band (docs/SPEC.md, "Sound and music", Music): a generative
// late-night diner trio and a vibraphone, played from a mood's row
// (src/content/music.ts) and a seed. Two parts, both free of Web Audio so that
// Node renders exactly what the browser plays (tests/sound/band.test.ts):
//
// - The composer makes up the music a bar at a time: a slow chord cycle from
//   the row's moves and turnarounds, each cycle played `plays` times and then
//   a new one (half of it sometimes kept, so the tune drifts); rootless
//   electric-piano voicings led smoothly from chord to chord on the row's
//   comping rhythms; a bass that plays in two and later walks (root on the
//   beat, a line through the chord's scale, an approach into the next root);
//   brushes swept and patted; now and then a vibraphone figure built from the
//   chord's tones and steps of its scale, sometimes developed from the one
//   before. Nothing is quoted: every note comes from these rules and the seed.
// - The tape mixes the notes from the kit (src/audio/kit.ts) into a running
//   sum and hands out one bar at a time, with a short crossfade either side so
//   that bars laid end to end on the audio clock join without a seam. The
//   electric piano's tremolo and the vibraphone's motor are applied as each
//   note is mixed, in phase with the tape's own clock, so they run on across
//   notes and bars as one.
//
// Parts enter as progress grows (the row's `layers`, by zones certified): a
// change waits for the start of the next chord cycle, and a part coming in
// fades up over two bars (one going out fades down), so the level never jumps.
//
// What makes one mood unlike another is all in its row: the tempo, swing, key
// and scale (major or minor: the notes passed through and the colour tones
// kept), the chords and their moves, how long each is held, the comping, the
// piano's register, how often the bass reaches ahead and the brushes ghost, how
// busy the vibraphone's figures are, and the instruments' colour.

import type { CompPattern, LayerId, MoodRow, Quality } from '../content/music.ts';
import { KIT_RATE, samplesFor, type Kit } from './kit.ts';

export type Inst = 'keys' | 'bass' | 'vibes' | 'sweep' | 'tap' | 'kick' | 'ride';

/** One note: when in the bar (beats from its start; may lean a little before), how long (beats), which, how hard (0..1). */
export interface Note {
  inst: Inst;
  at: number;
  dur: number;
  midi: number;
  vel: number;
}

export interface Chord {
  /** Its name in the row's table. */
  name: string;
  /** Pitch class of its root, 0 = C. */
  root: number;
  q: Quality;
  /** Semitones its key stands above the home key (0 at home; the bridge's shift in a bridge). */
  key: number;
}

/** One bar of music, ready to mix. */
export interface BarScore {
  index: number;
  chord: Chord;
  notes: Note[];
  /** Each part's level at the start of the bar (0 out, 1 in; between while it fades). */
  parts: Record<LayerId, number>;
  /** The bar belongs to a bridge (the party's new records). */
  bridge: boolean;
  /** Bar within its chord cycle. */
  inCycle: number;
}

/** What the band hears of the game: how far the shift has come, and whether the new records are in. */
export interface BandProgress {
  zones: number;
  records: boolean;
}

/** Bars a part takes to fade in or out. */
export const FADE_BARS = 2;
/** The bass's range, MIDI (E1 to D3), and the piano's (D3 to G5). */
const BASS_LO = 28;
const BASS_HI = 50;
const KEYS_LO = 50;
const KEYS_HI = 79;
/** The vibraphone's range for figures (F4 to C6). */
const VIBES_LO = 65;
const VIBES_HI = 84;
const PARTS: readonly LayerId[] = ['keys', 'bass', 'brushes', 'walk', 'vibes', 'kit'];

const TONES: Record<Quality, readonly number[]> = {
  maj7: [0, 4, 7, 11],
  '6': [0, 4, 7, 9],
  m7: [0, 3, 7, 10],
  m6: [0, 3, 7, 9],
  '7': [0, 4, 7, 10],
  m7b5: [0, 3, 6, 10],
};
/** Colour tones for melody over each quality (kept only when they belong to the key). */
const TENSIONS: Record<Quality, readonly number[]> = {
  maj7: [2, 9],
  '6': [2],
  m7: [2, 5],
  m6: [2],
  '7': [2, 9],
  m7b5: [5],
};
/** Rootless voicings, two forms each (semitones above the root): A has the third at the bottom, B the seventh. */
const FORMS: Record<Quality, readonly (readonly number[])[]> = {
  maj7: [
    [4, 7, 11, 14],
    [11, 14, 16, 19],
  ],
  '6': [
    [4, 7, 9, 14],
    [9, 14, 16, 19],
  ],
  m7: [
    [3, 7, 10, 14],
    [10, 14, 15, 19],
  ],
  m6: [
    [3, 7, 9, 14],
    [9, 14, 15, 19],
  ],
  '7': [
    [4, 9, 10, 14],
    [10, 14, 16, 21],
  ],
  m7b5: [
    [3, 6, 10, 15],
    [10, 15, 18, 22],
  ],
};

/** A small seeded generator (mulberry32): the band's only source of chance. */
export class Rng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0;
  }
  next(): number {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** True with probability p. */
  chance(p: number): boolean {
    return this.next() < p;
  }
  /** A number in [-w, w]. */
  jitter(w: number): number {
    return (this.next() * 2 - 1) * w;
  }
  /** One of several choices by weight. */
  pick<T>(items: readonly T[], weight: (x: T) => number): T {
    let total = 0;
    for (const x of items) total += Math.max(0, weight(x));
    let r = this.next() * total;
    for (const x of items) {
      r -= Math.max(0, weight(x));
      if (r < 0) return x;
    }
    return items[items.length - 1];
  }
}

const mod12 = (x: number): number => ((x % 12) + 12) % 12;

/** The pitch classes of a key: the row's scale on its tonic. */
function keyScale(tonicPc: number, scale: readonly number[]): Set<number> {
  return new Set(scale.map((d) => mod12(tonicPc + d)));
}

/** A chord's tones as pitch classes. */
function chordPcs(c: Chord): number[] {
  return TONES[c.q].map((t) => mod12(c.root + t));
}

/**
 * The scale under a chord, for passing notes and figures: its tones, its colour tones that belong to the
 * key, and the key's other notes that stand clear of its tones (none a semitone from one).
 */
function chordScale(c: Chord, tonicPc: number, scale: readonly number[]): number[] {
  const key = keyScale(tonicPc + c.key, scale);
  const tones = chordPcs(c);
  const out = new Set(tones);
  for (const t of TENSIONS[c.q]) {
    const pc = mod12(c.root + t);
    if (key.has(pc)) out.add(pc);
  }
  for (const pc of key) if (!tones.some((t) => mod12(pc - t) === 1 || mod12(t - pc) === 1)) out.add(pc);
  return [...out].sort((a, b) => a - b);
}

/** A ninth or thirteenth that does not belong to the key is altered (on a dominant) or traded for a plain tone. */
function fixTension(iv: number, c: Chord, key: Set<number>): number {
  const deg = iv % 12;
  if (deg !== 2 && deg !== 9) return iv;
  if ((c.q === '6' || c.q === 'm6') && deg === 9) return iv;
  if (key.has(mod12(c.root + iv))) return iv;
  if (c.q === '7') return iv - 1;
  return deg === 2 ? iv + 3 : iv - 2;
}

/** Every voicing of a chord in the piano's range. */
function voicingsOf(c: Chord, tonicPc: number, scale: readonly number[]): number[][] {
  const key = keyScale(tonicPc + c.key, scale);
  const base = 48 + c.root;
  const out: number[][] = [];
  for (const form of FORMS[c.q]) {
    const ivs = form.map((iv) => fixTension(iv, c, key)).sort((a, b) => a - b);
    for (let o = -12; o <= 12; o += 12) {
      const v = ivs.map((iv) => base + iv + o);
      if (v[0] >= KEYS_LO && v[v.length - 1] <= KEYS_HI) out.push(v);
    }
  }
  return out;
}

/** How far the hands move from one voicing to the next (with a pull toward the mood's register, its top voice at `top0`). */
function moveCost(from: readonly number[] | null, to: readonly number[], top0: number): number {
  const top = to[to.length - 1];
  const centre = Math.abs(top - top0) * 0.35;
  if (!from) return centre;
  let d = 0;
  const n = Math.min(from.length, to.length);
  for (let i = 0; i < n; i++) d += Math.abs(from[from.length - n + i] - to[to.length - n + i]);
  return d + centre;
}

/** Where a swung eighth falls, in beats from the bar's start (positions 0 to 8). */
function eighth(p: number, swing: number): number {
  return Math.floor(p / 2) + (p % 2) * swing;
}

/** The note of pitch class `pc` nearest `ref` inside [lo, hi], leaning a little toward `centre`. */
function nearest(pc: number, ref: number, lo: number, hi: number, centre: number): number {
  let best = -1;
  let bestCost = Infinity;
  for (let m = lo; m <= hi; m++) {
    if (mod12(m) !== pc) continue;
    const cost = Math.abs(m - ref) + 0.15 * Math.abs(m - centre);
    if (cost < bestCost) {
      bestCost = cost;
      best = m;
    }
  }
  return best;
}

interface Part {
  on: boolean;
  /** Bar (fractional) at which it last changed. */
  since: number;
}

interface Figure {
  /** Rhythm: onsets and lengths in the figure's own units. */
  cell: Cell;
  /** Steps through the scale from note to note. */
  steps: number[];
}

/** A vibraphone rhythm: onsets and lengths in eighths (swung), or in triplet eighths. */
interface Cell {
  trip: boolean;
  hits: readonly (readonly [number, number])[];
}

const CELLS: readonly Cell[] = [
  { trip: false, hits: [[0, 1], [1, 1], [2, 2], [4, 4]] },
  { trip: false, hits: [[1, 1], [2, 1], [3, 1], [4, 2], [6, 4]] },
  { trip: false, hits: [[0, 2], [2, 1], [3, 3], [6, 5]] },
  { trip: false, hits: [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 3]] },
  { trip: false, hits: [[1, 2], [3, 1], [4, 4]] },
  { trip: false, hits: [[0, 3], [3, 1], [4, 1], [5, 1], [6, 6]] },
  { trip: true, hits: [[0, 1], [1, 1], [2, 1], [3, 3], [6, 6]] },
  { trip: true, hits: [[3, 1], [4, 1], [5, 1], [6, 2], [8, 1], [9, 6]] },
];

/**
 * The composer: one bar at a time, from the row, a seed and what the game's progress asks for.
 * Deterministic: the same row, seed and progress give the same notes.
 */
export class Composer {
  readonly row: MoodRow;
  /**
   * A stream of chance for the form and one for each part, so that a part coming in or going out changes
   * nothing the others play.
   */
  private readonly rng: Rng;
  private readonly rngKeys: Rng;
  private readonly rngBass: Rng;
  private readonly rngDrums: Rng;
  private readonly rngVibes: Rng;
  private readonly tonicPc: number;
  private bar = 0;
  /** Chords of the bars to come (always more than a cycle ahead), and whether each is in a bridge. */
  private readonly plan: { chord: Chord; bridge: boolean }[] = [];
  /** The cycle being played, as chord names, how many more times it comes round, cycles since a bridge. */
  private cycle: string[] = [];
  private playsLeft = 0;
  private sinceBridge = 0;
  private readonly parts = new Map<LayerId, Part>();
  /** The piano's last voicing, whether its last hit anticipated this bar, and the chord it voiced. */
  private voicing: number[] | null = null;
  private voiced: Chord | null = null;
  private anticipated = false;
  private bassLast = 38;
  /** The vibraphone: notes of a figure still to come (bar offset), slots to wait, the last figure. */
  private figureRest: (Note & { bar: number })[] = [];
  private vibesWait = 0;
  private lastFigure: Figure | null = null;
  private started = false;

  constructor(row: MoodRow, seed: number) {
    this.row = row;
    this.rng = new Rng(seed ^ 0x5eed);
    this.rngKeys = new Rng((seed ^ 0x6b657973) + 1);
    this.rngBass = new Rng((seed ^ 0x62617373) + 2);
    this.rngDrums = new Rng((seed ^ 0x6472756d) + 3);
    this.rngVibes = new Rng((seed ^ 0x76696265) + 4);
    this.tonicPc = mod12(row.tonic);
    for (const id of PARTS) this.parts.set(id, { on: false, since: -1e9 });
  }

  /** The level of a part at a time in bars (fractional). */
  private level(id: LayerId, at: number): number {
    const p = this.parts.get(id)!;
    const x = Math.min(1, Math.max(0, (at - p.since) / FADE_BARS));
    return p.on ? x : 1 - x;
  }

  /** The parts the row has in at this progress. */
  wanted(p: BandProgress): Set<LayerId> {
    const out = new Set<LayerId>();
    for (const l of this.row.layers) if (p.zones >= l.zones) out.add(l.id);
    return out;
  }

  /** At the start of a cycle: take up what progress asks for. On the very first bar, everything asked for is simply in. */
  private adopt(p: BandProgress): void {
    const want = this.wanted(p);
    for (const id of PARTS) {
      const part = this.parts.get(id)!;
      const on = want.has(id);
      if (!this.started) {
        part.on = on;
        part.since = -1e9;
      } else if (on !== part.on) {
        part.on = on;
        part.since = this.bar;
      }
    }
    this.started = true;
  }

  private chord(name: string, key: number): Chord {
    const [st, q] = this.row.chords[name];
    return { name, root: mod12(this.tonicPc + key + st), q, key };
  }

  /** A new chord cycle (names, one per chord slot): an opener, moves, a turnaround. */
  private newCycle(): string[] {
    const r = this.row;
    const slots = Math.max(2, Math.round(r.cycleBars / r.barsPerChord));
    const turn = this.rng.pick(r.turnarounds, (t) => t.w).chords;
    const out: string[] = [];
    const prev = this.cycle;
    if (prev.length === slots && this.rng.chance(r.keepHalf)) for (let i = 0; i < slots / 2; i++) out.push(prev[i]);
    else out.push(this.rng.pick(Object.keys(r.openers), (c) => r.openers[c]));
    const free = slots - turn.length;
    while (out.length < free) {
      const last = out[out.length - 1];
      const moves = r.moves[last] ?? r.openers;
      const lead = out.length === free - 1;
      const c = this.rng.pick(Object.keys(moves), (c) => {
        let w = moves[c];
        // no chord three times running
        if (out.length >= 2 && out[out.length - 2] === c && last === c) w = 0;
        // the chord before the turnaround leans toward one that leads into it
        if (lead && (r.moves[c]?.[turn[0]] ?? 0) > 0) w *= 3;
        return w;
      });
      out.push(c);
    }
    for (const c of turn) out.push(c);
    return out.slice(0, slots);
  }

  /** Fill the plan with whole cycles until it reaches past the next cycle's start. */
  private fill(p: BandProgress): void {
    const r = this.row;
    while (this.plan.length <= r.cycleBars) {
      let names: string[];
      let bridge = false;
      if (this.playsLeft > 0 && this.cycle.length > 0) {
        names = this.cycle;
        this.playsLeft--;
      } else if (p.records && this.sinceBridge >= r.records.bridgeEvery && this.cycle.length > 0) {
        // the new records: a bridge in another key, back home by its own turnaround
        names = this.newCycle();
        bridge = true;
        this.sinceBridge = 0;
      } else {
        this.cycle = this.newCycle();
        names = this.cycle;
        this.playsLeft = r.plays - 1;
        this.sinceBridge++;
      }
      const shift = bridge ? r.records.bridgeShift : 0;
      // a turnaround is two chords (each held barsPerChord bars)
      const turnLen = 2;
      names.forEach((name, i) => {
        // a bridge's last chords are the turnaround home
        const home = bridge && i >= names.length - turnLen;
        const ch = this.chord(name, home ? 0 : shift);
        for (let b = 0; b < r.barsPerChord; b++) this.plan.push({ chord: ch, bridge });
      });
    }
  }

  /** The next bar. */
  next(p: BandProgress): BarScore {
    const r = this.row;
    const inCycle = this.bar % r.cycleBars;
    if (inCycle === 0) this.adopt(p);
    this.fill(p);
    const { chord, bridge } = this.plan[0];
    const next = this.plan[1].chord;
    const notes: Note[] = [];
    const lv = (id: LayerId, at: number): number => this.level(id, this.bar + at / 4);
    const walk = this.parts.get('walk')!.on;
    if (lv('keys', 0) > 0 || lv('keys', 4) > 0) this.comp(chord, next, walk, notes, lv);
    else this.anticipated = false;
    // a chord held more than a bar: this is one of its later bars
    const held = inCycle % r.barsPerChord > 0;
    if (lv('bass', 0) > 0 || lv('bass', 4) > 0) this.bass(chord, next, walk, held, notes, lv);
    if (lv('brushes', 0) > 0 || lv('brushes', 4) > 0 || lv('kit', 0) > 0 || lv('kit', 4) > 0) this.drums(inCycle === r.cycleBars - 1, notes, lv);
    this.vibes(chord, inCycle, p.records, notes, lv);
    const parts = {} as Record<LayerId, number>;
    for (const id of PARTS) parts[id] = lv(id, 0);
    const out: BarScore = { index: this.bar, chord, notes, parts, bridge, inCycle };
    this.plan.shift();
    this.bar++;
    return out;
  }

  /** The electric piano: a comping rhythm, each hit voiced from the last with the least movement. */
  private comp(chord: Chord, next: Chord, lively: boolean, notes: Note[], lv: (id: LayerId, at: number) => number): void {
    const r = this.row;
    const rng = this.rngKeys;
    const pattern: CompPattern = rng.pick(lively ? r.comp.lively : r.comp.calm, (x) => x.w).p;
    const tied = this.anticipated;
    this.anticipated = false;
    let hitIndex = 0;
    for (const [at8, len8] of pattern) {
      // the chord was already struck on the last eighth of the bar before: it rings on
      if (tied && at8 === 0) continue;
      const anticipate = at8 >= 7;
      const c = anticipate ? next : chord;
      if (!this.voiced || this.voiced.name !== c.name || this.voiced.key !== c.key || !this.voicing) {
        const options = voicingsOf(c, this.tonicPc, r.scale)
          .map((v) => ({ v, cost: moveCost(this.voicing, v, r.feel.keysTop) }))
          .sort((a, b) => a.cost - b.cost);
        // now and then the next-smoothest, when it is nearly as smooth: the same move is not always made the same way
        const choice = options.length > 1 && options[1].cost - options[0].cost <= 4 && rng.chance(0.3) ? options[1] : options[0];
        this.voicing = choice.v.slice();
        this.voiced = c;
      } else if (hitIndex > 0 && rng.chance(0.3)) {
        // the top voice steps to a neighbouring tone of the chord's scale on a later hit
        const scale = chordScale(c, this.tonicPc, this.row.scale);
        const top = this.voicing[this.voicing.length - 1];
        const below = this.voicing[this.voicing.length - 2];
        const moves = [-2, -1, 1, 2].map((d) => top + d).filter((m) => scale.includes(mod12(m)) && m > below + 1 && m <= KEYS_HI);
        if (moves.length > 0) this.voicing[this.voicing.length - 1] = moves[Math.floor(rng.next() * moves.length)];
      }
      const start = eighth(at8, r.swing);
      // a chord struck ahead of its bar rings on into it (that bar does not strike it again on its first beat)
      const end = anticipate ? 6 : eighth(Math.min(8, at8 + len8), r.swing);
      const dur = (end - start) * (len8 <= 2 ? 0.82 : 0.97);
      const roll = rng.next() * 0.012;
      // livelier comping strikes more often, a touch lighter: the level holds when the bass starts to walk
      const vel = ((lively ? 0.47 : 0.5) + rng.jitter(0.06) + (at8 % 2 === 1 ? 0.04 : 0)) * lv('keys', start);
      const lean = rng.jitter(0.006);
      const thin = this.voicing.length > 3 && rng.chance(0.18);
      this.voicing.forEach((m, i) => {
        if (thin && i === 1) return;
        notes.push({ inst: 'keys', at: start + lean + i * roll, dur, midi: m, vel: vel * (i === this.voicing!.length - 1 ? 1.08 : 1) });
      });
      if (anticipate) this.anticipated = true;
      hitIndex++;
    }
  }

  /**
   * The bass: in two (root and fifth, a pickup now and then; on a held chord's later bars, now and then the
   * fifth first and back to the root), or walking four to the bar.
   */
  private bass(chord: Chord, next: Chord, walk: boolean, held: boolean, notes: Note[], lv: (id: LayerId, at: number) => number): void {
    const r = this.row;
    const rng = this.rngBass;
    const scale = chordScale(chord, this.tonicPc, this.row.scale);
    const tones = chordPcs(chord);
    const centre = 39;
    let first = nearest(chord.root, this.bassLast, BASS_LO + 3, BASS_HI, centre);
    if (walk && rng.chance(0.12)) first = nearest(tones[rng.chance(0.5) ? 1 : 2], this.bassLast, BASS_LO + 3, BASS_HI, centre);
    const target = nearest(next.root, first, BASS_LO + 3, BASS_HI, centre);
    const approach = (): number => {
      const opts: [number, number][] = [
        [target - 1, 3],
        [target + 1, 2],
        [target + 7, 0.8],
        [target - 5, 0.8],
      ];
      const nScale = chordScale(next, this.tonicPc, this.row.scale);
      for (const d of [-2, 2]) if (scale.includes(mod12(target + d)) || nScale.includes(mod12(target + d))) opts.push([target + d, 1.2]);
      const ok = opts.filter(([m]) => m >= BASS_LO && m <= BASS_HI && m !== first);
      return rng.pick(ok.length > 0 ? ok : opts, (o) => o[1])[0];
    };
    const vel = (base: number, at: number): number => (base + rng.jitter(0.05)) * lv('bass', at);
    const push = (at: number, dur: number, midi: number, v: number): void => {
      notes.push({ inst: 'bass', at: at + rng.jitter(0.008), dur, midi, vel: vel(v, at) });
    };
    if (!walk) {
      const pickup = rng.chance(r.feel.pickup);
      const third = rng.chance(0.2);
      // (no chance is drawn on a chord's first bar, so a mood whose chords last a bar plays as it always did)
      const away = held && rng.chance(0.5);
      if (away) first = nearest(tones[2], this.bassLast, BASS_LO + 3, BASS_HI, centre);
      const second = rng.chance(r.feel.approach) ? approach() : nearest(away ? chord.root : third ? tones[1] : tones[2], first, BASS_LO, BASS_HI, centre);
      push(0, 1.9, first, 0.8);
      const at3 = 3 + r.swing;
      push(2, pickup ? at3 - 2 - 0.08 : 1.9, second, 0.72);
      this.bassLast = second;
      if (pickup) {
        const a = approach();
        push(at3, (4 - at3) * 0.9, a, 0.6);
        this.bassLast = a;
      }
      return;
    }
    const last = approach();
    // the two notes between: a line from the root toward the approach, through the chord's scale
    const cands: number[] = [];
    for (let m = Math.max(BASS_LO, first - 9); m <= Math.min(BASS_HI + 2, first + 9); m++) if (scale.includes(mod12(m))) cands.push(m);
    const step = (d: number): number => (d === 0 ? 9 : d <= 2 ? 0 : d <= 4 ? 0.5 : d <= 7 ? 1.5 : 3);
    const dir = Math.sign(last - first);
    const ranked: { a: number; b: number; s: number }[] = [];
    for (const a of cands) {
      for (const b of cands) {
        if (a === first || b === a || b === last) continue;
        let s = step(Math.abs(a - first)) + step(Math.abs(b - a)) + step(Math.abs(last - b));
        if (!tones.includes(mod12(b))) s += 0.7;
        if (!tones.includes(mod12(a))) s += 0.25;
        if (b === first) s += 0.8;
        if (Math.abs(last - first) > 4 && Math.sign(a - first) !== dir) s += 0.6;
        ranked.push({ a, b, s });
      }
    }
    ranked.sort((x, y) => x.s - y.s);
    const top = ranked.slice(0, 5);
    const line = top.length > 0 ? rng.pick(top, (x) => 1 / (0.4 + x.s)) : { a: first, b: first + 2, s: 0 };
    const four = [first, line.a, line.b, last];
    for (let k = 0; k < 4; k++) {
      // now and then a skip: a ghosted triplet note raked into the next beat
      const skip = k < 3 && rng.chance(r.feel.skip);
      // four notes a bar where there were two, each a little lighter: the level holds as the bass starts to walk
      push(k, skip ? 0.55 : 0.92, four[k], k === 0 ? 0.7 : 0.6);
      if (skip) notes.push({ inst: 'bass', at: k + 2 / 3, dur: 0.28, midi: four[k + 1] + (rng.chance(0.5) ? 0 : 1), vel: 0.36 * lv('bass', k) });
    }
    this.bassLast = last;
  }

  /** Brushes: two sweeps round the head, pats on two and four with the ghosts of a ride pattern; the kick and ride later. */
  private drums(lastOfCycle: boolean, notes: Note[], lv: (id: LayerId, at: number) => number): void {
    const r = this.row;
    const rng = this.rngDrums;
    const sw = r.swing;
    const hit = (inst: Inst, at: number, dur: number, vel: number, part: LayerId): void => {
      // the same draws whether the part is in or not, so the kit coming in leaves the brushes as they were
      const lean = rng.jitter(0.008);
      const v = Math.max(0, vel + rng.jitter(0.06));
      const l = lv(part, at);
      if (l > 0) notes.push({ inst, at: at + lean, dur, midi: 60, vel: v * l });
    };
    const f = r.feel;
    const fill = lastOfCycle && rng.chance(f.fill);
    hit('sweep', 0, 2.1, 0.6, 'brushes');
    hit('sweep', 2, 2.1, 0.55, 'brushes');
    hit('tap', 1, 0.5, 0.8, 'brushes');
    if (rng.chance(f.ghost)) hit('tap', 1 + sw, 0.3, 0.32, 'brushes');
    if (rng.chance(f.ghostOne)) hit('tap', 0, 0.3, 0.22, 'brushes');
    if (fill) {
      hit('tap', 3, 0.3, 0.5, 'brushes');
      hit('tap', 3 + 1 / 3, 0.3, 0.58, 'brushes');
      hit('tap', 3 + 2 / 3, 0.3, 0.7, 'brushes');
    } else {
      hit('tap', 3, 0.5, 0.8, 'brushes');
      if (rng.chance(f.ghost)) hit('tap', 3 + sw, 0.3, 0.32, 'brushes');
    }
    hit('kick', 0, 1, 0.62, 'kit');
    hit('kick', 2, 1, 0.5, 'kit');
    const ride: [number, number][] = [
      [0, 0.5],
      [1, 0.75],
      [1 + sw, 0.38],
      [2, 0.5],
      [3, 0.75],
      [3 + sw, 0.38],
    ];
    for (const [at, v] of ride) hit('ride', at, 0.9, v, 'kit');
  }

  /** The vibraphone: in a two-bar slot, now and then, a figure; sometimes the last one again, moved to fit the chord. */
  private vibes(chord: Chord, inCycle: number, records: boolean, notes: Note[], lv: (id: LayerId, at: number) => number): void {
    const rng = this.rngVibes;
    // what is left of a figure from the bar before
    const carry = this.figureRest.filter((n) => n.bar === this.bar);
    this.figureRest = this.figureRest.filter((n) => n.bar > this.bar);
    for (const n of carry) notes.push({ inst: 'vibes', at: n.at, dur: n.dur, midi: n.midi, vel: n.vel * lv('vibes', n.at) });
    if (inCycle % 2 !== 0 || this.figureRest.length > 0 || carry.length > 0) return;
    if (this.vibesWait > 0) {
      this.vibesWait--;
      return;
    }
    if (lv('vibes', 0) <= 0 && lv('vibes', 4) <= 0) return;
    const chance = records ? this.row.vibes.recordsChance : this.row.vibes.chance;
    if (!rng.chance(chance)) return;
    const fig = this.figure(chord, records);
    // after a figure the vibraphone rests a slot (with the new records it may answer at once)
    this.vibesWait = records && rng.chance(0.4) ? 0 : 1;
    for (const n of fig) {
      const bar = this.bar + Math.floor(n.at / 4);
      const at = n.at - 4 * Math.floor(n.at / 4);
      if (bar === this.bar) notes.push({ inst: 'vibes', at, dur: n.dur, midi: n.midi, vel: n.vel * lv('vibes', at) });
      else this.figureRest.push({ ...n, at, bar });
    }
  }

  /** A figure over a chord: a rhythm cell, a contour through the chord's scale, a long note on a chord tone to end. */
  private figure(chord: Chord, records: boolean): Note[] {
    const r = this.row;
    const rng = this.rngVibes;
    const scale = chordScale(chord, this.tonicPc, this.row.scale);
    const tones = chordPcs(chord);
    const notesIn: number[] = [];
    for (let m = VIBES_LO - 4; m <= VIBES_HI + 4; m++) if (scale.includes(mod12(m))) notesIn.push(m);
    let fig: Figure;
    if (this.lastFigure && rng.chance(records ? 0.5 : 0.35)) {
      // the last figure again, as a sequence on this chord
      fig = this.lastFigure;
    } else {
      const v = r.vibes;
      const cell = rng.pick(CELLS, (c) => (c.trip ? v.triplets : 1) * c.hits.length ** v.busy);
      const n = cell.hits.length;
      const shape = rng.pick(['up', 'down', 'arch', 'turn'] as const, () => 1);
      const steps: number[] = [];
      for (let i = 1; i < n; i++) {
        const leap = rng.chance(0.18) ? 2 : 1;
        let d: number;
        if (shape === 'up') d = leap;
        else if (shape === 'down') d = -leap;
        else if (shape === 'arch') d = i < n / 2 ? leap : -leap;
        else d = i % 2 === 1 ? 1 : -2;
        if (rng.chance(0.12)) d = -d;
        steps.push(d);
      }
      fig = { cell, steps };
    }
    this.lastFigure = fig;
    // the first note: a tone of the chord near the middle of the vibraphone's range
    const startTones = notesIn.filter((m) => tones.includes(mod12(m)) && m >= 67 && m <= 79);
    let idx = notesIn.indexOf(startTones.length > 0 ? startTones[Math.floor(rng.next() * startTones.length)] : notesIn[Math.floor(notesIn.length / 2)]);
    const out: Note[] = [];
    // figures start on the bar or a beat into it
    const offset = rng.pick([0, 1, 2], (x) => (x === 0 ? 2 : 1));
    const unit = (x: number): number => (fig.cell.trip ? x / 3 : eighth(x % 8, r.swing) + 4 * Math.floor(x / 8));
    fig.cell.hits.forEach(([at, len], i) => {
      if (i > 0) idx = Math.max(0, Math.min(notesIn.length - 1, idx + fig.steps[i - 1]));
      let m = notesIn[idx];
      const lastNote = i === fig.cell.hits.length - 1;
      if (lastNote && !tones.includes(mod12(m))) {
        // land on the nearest tone of the chord
        for (let d = 1; d <= 3; d++) {
          if (idx + d < notesIn.length && tones.includes(mod12(notesIn[idx + d]))) {
            m = notesIn[idx + d];
            break;
          }
          if (idx - d >= 0 && tones.includes(mod12(notesIn[idx - d]))) {
            m = notesIn[idx - d];
            break;
          }
        }
      }
      m = Math.max(VIBES_LO, Math.min(VIBES_HI, m));
      const start = offset + unit(at);
      const end = offset + unit(at + len);
      out.push({ inst: 'vibes', at: start + rng.jitter(0.008), dur: Math.max(0.3, end - start) + (lastNote ? 0.6 : 0.15), midi: m, vel: (lastNote ? 0.66 : 0.56) + rng.jitter(0.06) });
    });
    return out;
  }
}

/** Which mix level a part's notes take. */
function levelOf(row: MoodRow, inst: Inst): number {
  const l = row.colour.levels;
  if (inst === 'sweep' || inst === 'tap') return l.brush;
  return l[inst];
}

/** How a note stops after it is let go, seconds (drums ring out their own length). */
const RELEASE: Record<Inst, number> = { keys: 0.09, bass: 0.06, vibes: 0.3, sweep: 0.18, tap: 0.04, kick: 0.08, ride: 0.25 };

/** Frames either side of a bar that overlap the bars beside it, faded across: bars meet without a seam. */
export const OVERLAP = 128;
/** The softest the soft knee lets through untouched, and the ceiling it bends toward (just under -1 dBFS). */
const KNEE = 0.6;
const CEILING = 0.89;

/**
 * The tape: a running sum of every note mixed so far, from which bars are handed out in order. It holds
 * a little more than two bars and the longest note (a few seconds of samples, reused).
 */
export class Tape {
  readonly row: MoodRow;
  readonly kit: Kit;
  readonly sr: number;
  /** Frames in a bar (a whole number, so bars meet exactly). */
  readonly barFrames: number;
  readonly beatFrames: number;
  private readonly acc: Float32Array;
  /** The tape frame at acc[0]. */
  private accStart = 0;
  /** Loudest sample handed out so far, and samples the soft knee has had to bend. */
  peak = 0;
  bent = 0;
  /** Sample frames mixed (the work done), for the budget. */
  work = 0;

  constructor(row: MoodRow, kit: Kit, sr: number) {
    this.row = row;
    this.kit = kit;
    this.sr = sr;
    this.barFrames = Math.round(((4 * 60) / row.bpm) * sr);
    this.beatFrames = this.barFrames / 4;
    this.acc = new Float32Array(2 * this.barFrames + Math.ceil(3.6 * sr) + 2 * OVERLAP);
  }

  /** Bytes held. */
  get bytes(): number {
    return this.acc.byteLength;
  }

  /** The tape frame where bar `index` starts. */
  barStart(index: number): number {
    return index * this.barFrames;
  }

  /** Mix one note of the bar starting at tape frame `barStart`; returns the frames mixed. */
  mix(n: Note, barStart: number): number {
    if (n.vel <= 0) return 0;
    const kit = this.kit;
    let data: Int16Array;
    let rate = 1;
    if (n.inst === 'keys' || n.inst === 'bass' || n.inst === 'vibes') {
      const s = samplesFor(n.inst === 'keys' ? kit.keys : n.inst === 'bass' ? kit.bass : kit.vibes, n.midi);
      data = s.data;
      rate = s.rate;
    } else data = kit[n.inst];
    const step = (rate * KIT_RATE) / this.sr;
    // a note leaning before the tape's start (the very first bar) loses its first frames
    const o0 = barStart + Math.round(n.at * this.beatFrames) - this.accStart;
    const skip = Math.max(0, -o0);
    const o = o0 + skip;
    let pos = skip * step;
    const avail = Math.max(0, Math.floor((data.length - 1 - pos) / step));
    const hold = Math.max(0, Math.round(n.dur * this.beatFrames) - skip);
    const release = Math.round(RELEASE[n.inst] * this.sr);
    const total = Math.min(avail, hold + release, this.acc.length - o);
    if (total <= 0) return 0;
    const gain = (n.vel * levelOf(this.row, n.inst)) / 32767;
    const c = this.row.colour;
    const depth = n.inst === 'keys' ? c.tremoloDepth : n.inst === 'vibes' ? c.motorDepth : 0;
    const acc = this.acc;
    if (depth > 0) {
      // the tremolo, in phase with the tape's clock: 1 - depth * (1 + sin) / 2
      const f = n.inst === 'keys' ? c.tremoloHz : c.motorHz;
      const w = (2 * Math.PI * f) / this.sr;
      const abs = this.accStart + o;
      const ph0 = 2 * Math.PI * (((abs * f) / this.sr) % 1);
      let cs = Math.cos(ph0);
      let sn = Math.sin(ph0);
      const cw = Math.cos(w);
      const sw = Math.sin(w);
      for (let i = 0; i < total; i++) {
        const j = pos | 0;
        const a = data[j];
        const v = a + (data[j + 1] - a) * (pos - j);
        const env = i < hold ? 1 : 1 - (i - hold) / release;
        acc[o + i] += v * gain * env * (1 - depth * 0.5 * (1 + sn));
        pos += step;
        const nc = cs * cw - sn * sw;
        sn = sn * cw + cs * sw;
        cs = nc;
      }
    } else {
      for (let i = 0; i < total; i++) {
        const j = pos | 0;
        const a = data[j];
        const v = a + (data[j + 1] - a) * (pos - j);
        const env = i < hold ? 1 : 1 - (i - hold) / release;
        acc[o + i] += v * gain * env;
        pos += step;
      }
    }
    this.work += total;
    return total;
  }

  /**
   * Hand out the bar starting at tape frame `start` (the next one due): its frames and OVERLAP more,
   * faded in over the first OVERLAP and out over the last, into `out` (barFrames + OVERLAP long). Every
   * note that sounds in it must have been mixed. The tape then lets go of what lies before the next bar.
   */
  emit(start: number, out: Float32Array): void {
    const L = this.barFrames;
    const o = start - this.accStart;
    const acc = this.acc;
    let peak = this.peak;
    for (let i = 0; i < L + OVERLAP; i++) {
      let x = acc[o + i];
      const ax = x < 0 ? -x : x;
      if (ax > KNEE) {
        // a soft knee toward the ceiling: never reached by the mix as tuned, there so nothing can ever clip
        const bent = KNEE + (CEILING - KNEE) * Math.tanh((ax - KNEE) / (CEILING - KNEE));
        x = x < 0 ? -bent : bent;
        this.bent++;
      }
      if (i < OVERLAP) x *= i / OVERLAP;
      else if (i >= L) x *= (L + OVERLAP - i) / OVERLAP;
      if ((x < 0 ? -x : x) > peak) peak = x < 0 ? -x : x;
      out[i] = x;
    }
    this.peak = peak;
    // let go of the bar just handed out (its overlap stays: the next bar starts with it)
    const drop = o + L;
    acc.copyWithin(0, drop);
    acc.fill(0, acc.length - drop);
    this.accStart += drop;
  }
}

/**
 * Render bars offline, as the browser does (tests and the evidence scripts): the composer one bar ahead
 * of the tape. `progress(bar)` says what the game's progress is when that bar is composed. Returns the
 * samples (bars laid end to end, overlaps summed) and the scores.
 */
export function renderBand(row: MoodRow, kit: Kit, seed: number, sr: number, bars: number, progress: (bar: number) => BandProgress): { samples: Float32Array; scores: BarScore[]; tape: Tape } {
  const composer = new Composer(row, seed);
  const tape = new Tape(row, kit, sr);
  const L = tape.barFrames;
  const samples = new Float32Array(bars * L + OVERLAP);
  const scores: BarScore[] = [];
  const out = new Float32Array(L + OVERLAP);
  const compose = (i: number): void => {
    const s = composer.next(progress(i));
    scores.push(s);
    for (const n of s.notes) tape.mix(n, tape.barStart(i));
  };
  compose(0);
  for (let b = 0; b < bars; b++) {
    compose(b + 1);
    tape.emit(tape.barStart(b), out);
    const at = b * L;
    for (let i = 0; i < out.length; i++) samples[at + i] += out[i];
  }
  scores.length = bars;
  return { samples, scores, tape };
}
