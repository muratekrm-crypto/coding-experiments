import type { KitName } from './kit.ts';
import type { BellName } from './street.ts';
import { beat, chord, cents, EIGHTHS, harmony, line, LONG, ScoreError, type Harmony, type Hit, type Line, type Mode, type Note } from './score.ts';

/**
 * Who may sit in the band. An act fills the chairs it wants (`joins`) and says how they sound (`tone`). `box` is the accordion with
 * the tune, `pad` the one that holds chords; `sea` is no player at all: gulls and the ferry.
 */
export const CHAIRS = ['lute', 'reed', 'bass', 'pad', 'drum', 'jingle', 'hands', 'voices', 'box', 'mandolin', 'tuba', 'sea', 'comb', 'uke', 'felt', 'speck', 'brass', 'kanun', 'extra', 'bell'] as const;
export type Chair = (typeof CHAIRS)[number];
/** Act III: `comb` (music box), `uke` (a doll's lute) and `felt` (its drum) play in the belly, `speck` in the bus in there. All others in the street. */
/** Act IV: the brass, the zither, and whatever the district beats time with, on something without a note (`extra`) and on something with one (`bell`). They only come for a song with `colours`. */
export const CITY_CHAIRS: ReadonlySet<Chair> = new Set<Chair>(['brass', 'kanun', 'extra', 'bell']);
export const levelOf = (who: Chair): 0 | 1 | 2 => (who === 'speck' ? 2 : who === 'comb' || who === 'uke' || who === 'felt' ? 1 : 0);
/** Who can have the tune. */
export type Leader = 'lute' | 'reed' | 'box' | 'mandolin' | 'tuba';

/**
 * What a district does to the song (Act IV): the page stays the same, but somebody else has the tune, and the neighbours join in. A colour takes over the pages that belong to
 * the accordion; the others belong to whoever is written there.
 */
export interface Colour {
  lead: Leader | 'kanun' | 'brass';
  /** Octaves, for a leader who lives on another floor. */
  oct?: number;
  /** Everybody else plays this much softer, 0..1, but for the long beat: a campus is asleep. */
  hush?: number;
  /** Takes the notes short, slides into them, or leans on them with a turn. */
  manner?: 'short' | 'slide' | 'turn';
  /** Drums of the neighbours: a groove, and what each of its letters is here. It comes on top of the band's own. */
  layer: string;
  kit: Partial<Record<string, KitName>>;
  /** Notes of the chord of the moment on something that rings: [eighth, which note, counted upwards]. Or the tune itself, an octave up. */
  bell?: { take: BellName | 'comb'; figure: readonly (readonly [number, number])[] | 'tune' };
}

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
  /** Act III: what the music box makes of the tune. Without it, it finds something itself. Written an octave lower than it sounds. */
  comb?: string;
  chords: string;
  /** Drums of its own instead of those that go with the crowd, once there is one. */
  groove?: string;
  /** Bars with accordion, such as '00001111'. Default: all. */
  pad?: string;
  /** A colour of its own, wherever the bus is. */
  colour?: string;
  /** Nobody else plays on this page, however full the bus. */
  only?: readonly Chair[];
  /** When the form comes round again, lute and reed may change places. */
  swap?: boolean;
}

/** Drums, eight bars or a number that divides eight. */
export interface GrooveText {
  drum: string;
  jingle?: string;
  hands?: string;
}

/** The band in the belly (Act III). Its drums are grooves like others, by how full and how strained the small bus is. */
export interface ToysText {
  grooves: readonly (readonly [number, string])[];
  strain: readonly (readonly [number, string])[];
  /** From this strain on the music box stammers. */
  from: number;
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
  /** Act IV: by district, see `Mood.district`. */
  colours?: Record<string, Colour>;
  /** Act IV: share of the city that is aboard, from which on a chair stays empty; whoever plays the tune of the district stays nearly to the end. */
  leaves?: Partial<Record<Chair, number>>;
  /** Act IV: from this share on there is only this page. */
  lone?: { from: number; form: readonly string[] };
  /** Is played through once, by its own clock and not by anybody's breath, and is over then: `Music.over`. */
  ends?: boolean;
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
  toys?: ToysText;
  /** Who trembles while everybody screams. Default: the lute. */
  trembles?: 'lute' | 'mandolin';
  /** The note they tremble on; it should want to go home. */
  scream: string;
  /** After a burst: the band finds its places again. */
  restart: string;
  /** The quick ending when the bus pulls away. Starts on any eighth, so it is counted from there. */
  cadence: { lute: string; reed: string; bass: string; drum: string; jingle: string; chords: string; box?: string; mandolin?: string; tuba?: string; comb?: string; felt?: string };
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
  comb: Line;
  sea: string;
  chords: readonly Harmony[];
  /** For every bar the voicing of both chords, in cents above the tonic: each voice goes to the nearest note. */
  voicing: readonly { in: readonly number[]; out: readonly number[] }[];
  /** Root and fifth of both chords, low, for strums. */
  open: readonly { in: readonly number[]; out: readonly number[] }[];
  groove: string | null;
  pad: string;
  swap: boolean;
  colour: string | null;
  only: ReadonlySet<Chair> | null;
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
  cadence: { lute: Line; reed: Line; bass: Line; box: Line; mandolin: Line; tuba: Line; comb: Line; drum: readonly Hit[]; jingle: readonly Hit[]; felt: readonly Hit[]; chords: Harmony };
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

/**
 * What a music box does with a tune that nobody has pinned for it: every note of it that lies on an eighth, the others are too quick for its
 * comb, and in between it turns on the notes of the chord, up and over, because it cannot hold anything.
 */
function wind(mode: Mode, tune: Line, voicing: readonly { in: Notes; out: Notes }[]): Line {
  // No comb has teeth that low; what the tuba plays it plays where it can.
  const up = (n: Note): number => {
    let step = n.step;
    while (cents(mode, step, n.acc) < -500) step += mode.steps.length;
    return step;
  };
  return tune.map((bar, b) => {
    const out: Note[] = [], v = voicing[b]!;
    for (let at = 0; at < EIGHTHS; at++) {
      const n = bar.find((x) => Math.abs(x.at - at) < 1e-6 && !x.strum), held = bar.find((x) => x.at < at && x.at + x.len > at + 1e-6);
      const plain = { at, len: 1, strum: 0, slide: false, fall: false, trill: false, mordent: false, accent: false, short: false } as const;
      if (n) out.push({ ...n, ...plain, step: up(n), len: at === LONG ? 3 : 1, mordent: n.mordent });
      // The long beat belongs to the tune; one note after it, high up, is all.
      else if (at < LONG ? at % 2 === 1 : at === 8) {
        const all = (at < LONG ? v.in : v.out).map((c) => ((c % 1200) + 1200) % 1200).sort((x, y) => x - y);
        out.push({ ...plain, step: 0, acc: 0, cents: all[(b + (at >> 1)) % all.length]! + (at === 8 || held ? 1200 : at === 3 ? 1200 : 0) });
      }
    }
    return out;
  });
}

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
    const parts = { lute: line(s.lute), reed: line(s.reed), bass: line(s.bass), box: rest(s.box), mandolin: rest(s.mandolin), tuba: rest(s.tuba), ...(text.toys && s.comb && { comb: line(s.comb) }) };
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
      name, mode: m, lead: s.lead, ...parts, comb: parts.comb ?? (text.toys ? wind(m, parts[s.lead], voicing) : rest()), chords, voicing, open: chords.map((h) => ({ in: open(notes(m, h.in)), out: open(notes(m, h.out)) })),
      groove: s.groove ?? null, pad: s.pad ?? '1'.repeat(chords.length), swap: s.swap ?? false, colour: s.colour ?? null, only: s.only ? new Set(s.only) : null, sea: s.sea ?? '', bars: chords.length,
    };
  }
  const grooves: Record<string, Groove> = {};
  const beats = (s?: string): (readonly Hit[])[] => (s ? s.split('|').map(beat) : [[]]);
  for (const [name, g] of Object.entries(text.grooves)) grooves[name] = { drum: beats(g.drum), jingle: beats(g.jingle), hands: beats(g.hands) };

  const known = (what: string, all: object, names: readonly string[]): void => {
    for (const n of names) if (!(n in all)) throw new ScoreError(`${text.id}: no ${what} "${n}"`);
  };
  known('section', sections, [...Object.values(text.scenes).flatMap((s) => s.form), text.restart, ...(text.arrive ?? []), ...(text.lone?.form ?? [])]);
  known('colour', text.colours ?? {}, Object.values(text.sections).flatMap((s) => (s.colour ? [s.colour] : [])));
  known('groove', grooves, [
    ...Object.values(text.scenes).flatMap((s) => s.grooves.map((g) => g[1])), ...text.strain.grooves.map((g) => g[1]), ...Object.values(text.colours ?? {}).map((c) => c.layer),
    ...Object.values(text.sections).flatMap((s) => (s.groove ? [s.groove] : [])), ...[...(text.toys?.grooves ?? []), ...(text.toys?.strain ?? [])].map((g) => g[1]),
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
    cadence: { lute: line(c.lute), reed: line(c.reed), bass: line(c.bass), box: line(c.box ?? NOTHING), mandolin: line(c.mandolin ?? NOTHING), tuba: line(c.tuba ?? NOTHING), comb: line(c.comb ?? NOTHING), felt: c.felt ? beat(c.felt) : [], drum: beat(c.drum), jingle: beat(c.jingle), chords: end }, close,
  };
}
