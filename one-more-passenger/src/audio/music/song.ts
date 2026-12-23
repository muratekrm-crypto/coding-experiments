import type { KitName } from './kit.ts';
import { beat, chord, cents, harmony, line, ScoreError, type Harmony, type Hit, type Line, type Mode } from './score.ts';

/**
 * Who may sit in the band. An act fills the chairs it wants (`joins`) and says how they sound (`tone`). `box` is the accordion with
 * the tune, `pad` the one that holds chords; `sea` is no player at all: gulls and the ferry.
 */
export const CHAIRS = ['lute', 'reed', 'bass', 'pad', 'drum', 'jingle', 'hands', 'voices', 'box', 'mandolin', 'tuba', 'sea'] as const;
export type Chair = (typeof CHAIRS)[number];
/** Who can have the tune. */
export type Leader = 'lute' | 'reed' | 'box' | 'mandolin' | 'tuba';

/** `title` also serves as idle, `shop` also as pause. */
export type Scene = 'title' | 'board' | 'ride' | 'shop';

/** How a chair sounds, on top of what the kit says. */
export interface Tone {
  /** dB */
  gain?: number;
  /** Semitones, for instance -12 for a darker brother of the same instrument. */
  shift?: number;
  /** Low-pass in Hz. */
  dull?: number;
  /** -1..1 */
  pan?: number;
  /** Drum only: the metal goblet drum of the seaside. */
  as?: 'darbuka';
}

/** Eight bars, as written. */
export interface SectionText {
  mode: string;
  /** Who has the tune. If they are not aboard yet, whoever is `first` in the song takes over their line. */
  lead: Leader;
  lute: string;
  reed: string;
  bass: string;
  box?: string;
  mandolin?: string;
  tuba?: string;
  /** What comes over the water on the long beat, bar by bar: g gulls, h the ferry's horn, . nothing. */
  sea?: string;
  chords: string;
  /** Drums of its own instead of those that go with the crowd, once there is one. */
  groove?: string;
  /** Bars with accordion, such as '00001111'. Default: all. */
  pad?: string;
  /** When the form comes round again, lute and reed may change places. */
  swap?: boolean;
}

/** Drums, eight bars or a number that divides eight. */
export interface GrooveText {
  drum: string;
  jingle?: string;
  hands?: string;
}

export interface SceneRule {
  form: readonly string[];
  /** Whoever is not named here stays out; the number is how full the bus must be for them to play. */
  joins: Partial<Record<Chair, number>>;
  /** Drums from this fill on, in rising order. */
  grooves: readonly (readonly [number, string])[];
  gain?: number;
}

/** One act's music. All of it is data: a new act is a new file like `act1.ts`. */
export interface SongText {
  id: string;
  /** Hz */
  tonic: number;
  /** The one player who is always there and minds the tune. Default: the lute. */
  first?: 'lute' | 'box';
  /** What has to be made before the song can begin. */
  needs: readonly KitName[];
  /** How far the off-beats lag, in eighths. Default 0.045; more is lazier. */
  swing?: number;
  /** 0..1: how hard the tune leans on the first beat, where they start to breathe in. Default 0.6: not at all. */
  call?: number;
  /** Sections that lead into the song when it follows another one: `Music.play`. */
  arrive?: readonly string[];
  /** Seconds a bar should last when the breath does not say, that is, before the first trip. */
  bar: number;
  modes: Record<string, Mode>;
  chords: Record<string, string>;
  sections: Record<string, SectionText>;
  grooves: Record<string, GrooveText>;
  scenes: Record<Scene, SceneRule>;
  strain: {
    /** Strain from which on drums change, in rising order, and the pad falls silent. */
    grooves: readonly (readonly [number, string])[];
    /** Strain from which on the reed leaves its part for `reed`. */
    from: number;
    reed: string;
  };
  /** Who trembles while everybody screams. Default: the lute. */
  trembles?: 'lute' | 'mandolin';
  /** The note they tremble on; it should want to go home. */
  scream: string;
  /** After a burst: the band finds its places again. */
  restart: string;
  /** The quick ending when the bus pulls away. Starts on any eighth, so it is counted from there. */
  cadence: { lute: string; reed: string; bass: string; drum: string; jingle: string; chords: string; box?: string; mandolin?: string; tuba?: string };
  tone?: Partial<Record<Chair, Tone>>;
}

export interface Section {
  name: string;
  mode: Mode;
  lead: Leader;
  lute: Line;
  reed: Line;
  bass: Line;
  box: Line;
  mandolin: Line;
  tuba: Line;
  sea: string;
  chords: readonly Harmony[];
  /** For every bar the voicing of both chords, in cents above the tonic: each voice goes to the nearest note. */
  voicing: readonly { in: readonly number[]; out: readonly number[] }[];
  /** Root and fifth of both chords, low, for strums. */
  open: readonly { in: readonly number[]; out: readonly number[] }[];
  groove: string | null;
  pad: string;
  swap: boolean;
  bars: number;
}
export interface Groove {
  drum: readonly (readonly Hit[])[];
  jingle: readonly (readonly Hit[])[];
  hands: readonly (readonly Hit[])[];
}
export interface Song {
  id: string;
  text: SongText;
  sections: Record<string, Section>;
  grooves: Record<string, Groove>;
  nerve: Line;
  scream: number;
  cadence: { lute: Line; reed: Line; bass: Line; box: Line; mandolin: Line; tuba: Line; drum: readonly Hit[]; jingle: readonly Hit[]; chords: Harmony };
  /** Chords of the cadence, voiced in each mode. */
  close: Record<string, { in: readonly number[]; out: readonly number[] }>;
}

type Notes = readonly number[];

const sum = (list: Notes): number => list.reduce((a, b) => a + b, 0);

/** All places for a chord on the accordion between G below and A above the tonic, or thereabouts. */
function places(notes: Notes): Notes[] {
  const out: Notes[] = [];
  const base = notes.map((c) => ((c % 1200) + 1200) % 1200).sort((a, b) => a - b);
  for (let k = 0; k < base.length; k++) {
    for (const oct of [-1200, 0]) {
      const v = base.map((c, i) => c + oct + (i < k ? 1200 : 0)).sort((a, b) => a - b);
      if (v[0]! >= -760 && v[v.length - 1]! <= 1000) out.push(v);
    }
  }
  return out;
}

/** The way with the least movement. A chord of two notes doubles its lower one for the third voice. */
function nearest(notes: Notes, last: Notes | null): Notes {
  const full = notes.length === 2 ? [...notes, notes[0]! + 1200] : notes;
  const all = places(full);
  if (!all.length) throw new ScoreError('This chord does not fit on the accordion');
  const cost = (v: Notes): number => (last ? v.reduce((s, c, i) => s + Math.abs(c - last[Math.min(i, last.length - 1)]!), 0) : 0) + 0.25 * Math.abs(sum(v) / v.length - 60);
  return all.reduce((a, b) => (cost(b) < cost(a) ? b : a));
}

/** Bass of a strum: the root somewhere from C below the tonic's octave up, its fifth, and the root again. */
function open(notes: Notes): Notes {
  let root = notes[0]!;
  while (root > -350) root -= 1200;
  while (root < -1420) root += 1200;
  const fifth = notes.find((c) => Math.abs((((c - notes[0]!) % 1200) + 1200) % 1200 - 700) < 60);
  return fifth === undefined ? [root, root + 1200] : [root, root + ((((fifth - notes[0]!) % 1200) + 1200) % 1200), root + 1200];
}

const NOTHING = '.........';

/** Reads a song and complains about whatever does not fit together. */
export function compile(text: SongText): Song {
  const mode = (name: string): Mode => {
    const m = text.modes[name];
    if (!m) throw new ScoreError(`${text.id}: no mode "${name}"`);
    return m;
  };
  const notes = (m: Mode, name: string): Notes => {
    const c = text.chords[name];
    if (!c) throw new ScoreError(`${text.id}: no chord "${name}"`);
    return chord(c).map((n) => cents(m, n.step, n.acc));
  };
  const sections: Record<string, Section> = {};
  for (const [name, s] of Object.entries(text.sections)) {
    const m = mode(s.mode), chords = harmony(s.chords);
    const rest = (l?: string): Line => (l === undefined ? chords.map(() => []) : line(l));
    const parts = { lute: line(s.lute), reed: line(s.reed), bass: line(s.bass), box: rest(s.box), mandolin: rest(s.mandolin), tuba: rest(s.tuba) };
    for (const [who, l] of Object.entries({ ...parts, chords })) {
      if (l.length !== chords.length) throw new ScoreError(`${text.id} ${name}: ${l.length} bars for the ${who}, ${chords.length} of harmony`);
    }
    let last: Notes | null = null;
    const voicing = chords.map((h) => {
      const a = (last = nearest(notes(m, h.in), last));
      const b = (last = nearest(notes(m, h.out), last));
      return { in: a, out: b };
    });
    sections[name] = {
      name, mode: m, lead: s.lead, ...parts, chords, voicing, open: chords.map((h) => ({ in: open(notes(m, h.in)), out: open(notes(m, h.out)) })),
      groove: s.groove ?? null, pad: s.pad ?? '1'.repeat(chords.length), swap: s.swap ?? false, sea: s.sea ?? '', bars: chords.length,
    };
  }
  const grooves: Record<string, Groove> = {};
  const beats = (s?: string): (readonly Hit[])[] => (s ? s.split('|').map(beat) : [[]]);
  for (const [name, g] of Object.entries(text.grooves)) grooves[name] = { drum: beats(g.drum), jingle: beats(g.jingle), hands: beats(g.hands) };

  const known = (what: string, all: object, names: readonly string[]): void => {
    for (const n of names) if (!(n in all)) throw new ScoreError(`${text.id}: no ${what} "${n}"`);
  };
  known('section', sections, [...Object.values(text.scenes).flatMap((s) => s.form), text.restart, ...(text.arrive ?? [])]);
  known('groove', grooves, [
    ...Object.values(text.scenes).flatMap((s) => s.grooves.map((g) => g[1])), ...text.strain.grooves.map((g) => g[1]),
    ...Object.values(text.sections).flatMap((s) => (s.groove ? [s.groove] : [])),
  ]);
  const c = text.cadence, end = harmony(c.chords)[0]!;
  const close: Song['close'] = {};
  for (const [name, m] of Object.entries(text.modes)) {
    // Not every mode has every chord; the cadence takes its first and last note from those it knows.
    const a = nearest(notes(m, end.in), null);
    close[name] = { in: a, out: nearest(notes(m, end.out), a) };
  }
  return {
    id: text.id, text, sections, grooves, nerve: line(text.strain.reed), scream: line(`${text.scream}_______${'_'}`)[0]![0]!.step,
    cadence: { lute: line(c.lute), reed: line(c.reed), bass: line(c.bass), box: line(c.box ?? NOTHING), mandolin: line(c.mandolin ?? NOTHING), tuba: line(c.tuba ?? NOTHING), drum: beat(c.drum), jingle: beat(c.jingle), chords: end }, close,
  };
}
