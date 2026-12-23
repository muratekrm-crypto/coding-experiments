/** Reads scores. How they are written is explained in `content/music/README.md`. */
import { MAKAMS } from './tuning.ts';
import type { MakamId, Written } from './tuning.ts';
import { BAND_OUTPUTS } from './take.ts';
import type { PartId } from './take.ts';

export interface Note {
  /** Eighths from the beginning of the bar, and how many it lasts. */
  at: number;
  length: number;
  /** More than one is a chord. Empty is a rest. */
  pitches: readonly Written[];
  /** Letters for strokes, in the parts that have no pitch. */
  stroke: string;
  /** `~` `^` `*` `=` before it, `!` `.` `:` `+` `?` after it. */
  marks: string;
  /** 0 to 1. */
  loud: number;
}

export interface Section {
  name: string;
  makam: MakamId;
  /** Speed against the piece's own, at its beginning and at its end. */
  pace: readonly [number, number];
  bars: number;
  parts: ReadonlyMap<PartId, readonly (readonly Note[])[]>;
}

export interface Score {
  title: string;
  /** Lengths of the beats in a bar, in eighths. */
  meter: readonly number[];
  /** Eighths per minute. */
  tempo: number;
  /** Pitch of *la* in Hz. */
  la: number;
  /** How much longer a beat of three is than one of two. */
  limp: number;
  /** Cents each part is off. */
  tune: Readonly<Partial<Record<PartId, number>>>;
  mix: Readonly<Partial<Record<PartId, number>>>;
  /** How often the player adds something of his own, 0 to 1. */
  fancy: number;
  /** In the order they are played. */
  form: readonly Section[];
}

const LOUD: Readonly<Record<string, number>> = { pp: 0.24, p: 0.36, mp: 0.48, mf: 0.6, f: 0.74, ff: 0.9 };
const NOTE = /^([~^*=]*)(?:([a-gz])([#&n]?)([',]*)|\[([^\]]+)\])(\d*)([!.:+?]*)$/;
const PITCH = /^([a-g])([#&n]?)([',]*)$/;
const PITCHED: ReadonlySet<string> = new Set(['saz', 'reed', 'bass', 'organ']);

const octaves = (ticks: string): number => [...ticks].reduce((sum, tick) => sum + (tick === "'" ? 1 : -1), 0);

function numbers(text: string): Partial<Record<PartId, number>> {
  return Object.fromEntries(text.split(/\s+/).map((pair) => {
    const [part, value] = pair.split('=');
    if (!(BAND_OUTPUTS as readonly string[]).includes(part!) || !Number.isFinite(Number(value))) throw new Error(`"${pair}" should be like saz=1.2`);
    return [part, Number(value)];
  }));
}

function makamOf(name: string): MakamId {
  if (!(name in MAKAMS)) throw new Error(`There is no makam "${name}", only ${Object.keys(MAKAMS).join(', ')}`);
  return name as MakamId;
}

function melody(bar: string, loud: { now: number; ramp: Note[] | null }): Note[] {
  const notes: Note[] = [];
  let at = 0;
  for (const word of bar.match(/\[[^\]]*\]\S*|[^\s[]+(?:\[[^\]]*\]\S*)?/g) ?? []) {
    if (word === '@<') {
      loud.ramp = [];
      continue;
    }
    if (word.startsWith('@')) {
      const goal = LOUD[word.slice(1)];
      if (goal === undefined) throw new Error(`"${word}" is no loudness`);
      // A swell leads evenly from what was to what comes.
      loud.ramp?.forEach((note, i, all) => { note.loud = loud.now + ((goal - loud.now) * (i + 1)) / (all.length + 1); });
      loud.ramp = null;
      loud.now = goal;
      continue;
    }
    const found = NOTE.exec(word);
    if (!found) throw new Error(`can't read "${word}"`);
    const [, before, letter, sign, ticks, chord, digits, after] = found;
    const length = digits ? Number(digits) : 1;
    const pitches: Written[] = chord !== undefined ? chord.trim().split(/\s+/).map((name) => {
      const tone = PITCH.exec(name);
      if (!tone) throw new Error(`can't read "${name}" in "${word}"`);
      return { letter: tone[1]!, sign: tone[2]!, octave: octaves(tone[3]!) };
    }) : letter === 'z' ? [] : [{ letter: letter!, sign: sign!, octave: octaves(ticks!) }];
    const note: Note = { at, length, pitches, stroke: '', marks: before! + after!, loud: loud.now };
    loud.ramp?.push(note);
    notes.push(note);
    at += length;
  }
  return notes;
}

function strokes(bar: string, loud: { now: number }): Note[] {
  const notes: Note[] = [];
  let at = 0;
  for (const [cell] of bar.replace(/\s+/g, '').matchAll(/@[a-z]+;|\([^)]*\)|[^()]/g)) {
    if (cell.startsWith('@')) {
      loud.now = LOUD[cell.slice(1, -1)] ?? loud.now;
      continue;
    }
    const inside = cell.startsWith('(') ? cell.slice(1, -1) : cell;
    [...inside].forEach((stroke, i) => {
      const length = 1 / inside.length;
      if (stroke !== '.') notes.push({ at: at + i * length, length, pitches: [], stroke, marks: '', loud: loud.now });
    });
    at++;
  }
  // The end of the bar, so that its length can be checked like any other.
  notes.push({ at, length: 0, pitches: [], stroke: '', marks: '', loud: 0 });
  return notes;
}

export function readScore(text: string): Score {
  const head = new Map<string, string>();
  const sections = new Map<string, { options: Map<string, string>; parts: Map<PartId, string[]> }>();
  let section: { options: Map<string, string>; parts: Map<PartId, string[]> } | null = null;
  for (const line of text.split('\n')) {
    const words = line.replace(/%%.*/, '').trim();
    if (words === '') continue;
    const opens = /^\[(\S+)\]\s*(.*)$/.exec(words);
    if (opens && !words.includes('|')) {
      section = { options: new Map((opens[2] ?? '').split(/\s+/).filter(Boolean).map((pair) => pair.split('=') as [string, string])), parts: new Map() };
      sections.set(opens[1]!, section);
      continue;
    }
    if (section === null) {
      const at = words.indexOf(':');
      if (at < 0) throw new Error(`"${words}" should be like "tempo: 250"`);
      head.set(words.slice(0, at).trim(), words.slice(at + 1).trim());
      continue;
    }
    const at = words.indexOf('|');
    const part = words.slice(0, at).trim() as PartId;
    if (at < 0 || !BAND_OUTPUTS.includes(part)) throw new Error(`"${words}" should begin with a part and a bar line`);
    const bars = words.slice(at + 1).replace(/\|$/, '').split('|').map((bar) => bar.trim());
    section.parts.set(part, [...section.parts.get(part) ?? [], ...bars]);
  }

  const need = (key: string): string => {
    const value = head.get(key);
    if (value === undefined) throw new Error(`The score has no "${key}"`);
    return value;
  };
  const meter = need('meter').split('+').map(Number);
  const whole = meter.reduce((a, b) => a + b, 0);
  const built = new Map<string, Section>();
  for (const [name, { options, parts }] of sections) {
    const read = new Map<PartId, readonly (readonly Note[])[]>();
    for (const [part, bars] of parts) {
      const loud = { now: LOUD[options.get('loud') ?? 'mf']!, ramp: null };
      let last = '';
      read.set(part, bars.map((bar, i) => {
        // A percent sign plays the last bar again.
        const words = (bar === '%' ? last : bar)
          // `6{...}` is the same six times.
          .replace(/(\d+)\{([^}]*)\}/g, (_, times: string, what: string) => Array(Number(times)).fill(what).join(' '));
        last = words;
        try {
          const notes = PITCHED.has(part) ? melody(words, loud) : strokes(words, loud);
          const length = notes.reduce((end, note) => Math.max(end, note.at + note.length), 0);
          if (Math.abs(length - whole) > 1e-6) throw new Error(`has ${length} eighths instead of ${whole}`);
          return notes.filter((note) => note.length > 0);
        } catch (error) {
          throw new Error(`Section ${name}, ${part}, bar ${i + 1}: ${(error as Error).message}`);
        }
      }));
    }
    const bars = Math.max(0, ...[...read.values()].map((list) => list.length));
    for (const [part, list] of read) if (list.length !== bars) throw new Error(`Section ${name}: ${part} has ${list.length} bars, others ${bars}`);
    const [from, to] = (options.get('pace') ?? '1').split('..').map(Number);
    built.set(name, { name, makam: makamOf(options.get('makam') ?? need('makam')), pace: [from!, to ?? from!], bars, parts: read });
  }
  return {
    title: need('title'),
    meter,
    tempo: Number(need('tempo')),
    la: Number(head.get('la') ?? 246.9),
    limp: Number(head.get('limp') ?? 1.45),
    tune: head.has('tune') ? numbers(need('tune')) : {},
    mix: head.has('mix') ? numbers(need('mix')) : {},
    fancy: Number(head.get('fancy') ?? 0.3),
    form: need('form').split(/\s+/).map((name) => {
      const found = built.get(name);
      if (!found) throw new Error(`The form names a section "${name}" that isn't there`);
      return found;
    }),
  };
}
