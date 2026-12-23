/** Says a sentence: from its words and a mood to everything the mouth does, never longer than a breath. */
import type { Feeling } from '../../data/text/remarks';
import { createRng, range } from '../../shared/rng';
import type { Voice } from './bases';
import { consonantOf, fourthOf, hollowsOf, lengthOf, type Consonant, type ConsonantId, type Vowel } from './mouth';
import { readText, shorten, type Part, type Syllable } from './syllables';
import { createTracks, draw, fill, FRAMES, soften, type Tracks } from './tracks';

interface Manner {
  /** Semitones above the usual height. */
  up: number;
  lively: number;
  pace: number;
  slack: number;
  breath: number;
  /** Semitones at the very end. */
  end: number;
  /** Lips drawn back by a smile make everything sound a little brighter. */
  smile: number;
}

const MANNERS: Readonly<Record<Feeling, Manner>> = {
  says: { up: 0, lively: 1, pace: 1, slack: 0, breath: 0, end: -4, smile: 1 },
  asks: { up: 0.8, lively: 0.9, pace: 1, slack: 0, breath: 0, end: 7, smile: 1.01 },
  glad: { up: 2.6, lively: 1.6, pace: 1.06, slack: -0.1, breath: 0.03, end: -2, smile: 1.045 },
  cross: { up: 0.4, lively: 1.15, pace: 1.08, slack: -0.3, breath: 0, end: -6, smile: 0.985 },
  tired: { up: -1.2, lively: 0.6, pace: 0.86, slack: 0.5, breath: 0.12, end: -5, smile: 0.99 },
  murmurs: { up: -1.6, lively: 0.55, pace: 1.02, slack: 0.45, breath: 0.08, end: -3, smile: 1 },
};

/** Never longer than this, in seconds, however much there is to say. */
export const LONGEST = 1.55;
const [WEAK, STRONG, MAIN] = [0.058, 0.112, 0.138];
/** The last syllable before a pause takes its time. */
const LAST = 0.075;
const PAUSE = 0.1;

export interface Spoken {
  tracks: Tracks;
  seconds: number;
  /** Seconds at which the vowels begin, for whoever wants to count them. */
  beats: number[];
}

interface Phone {
  from: number;
  to: number;
  consonant?: Consonant;
  vowel?: Vowel;
  weight: number;
}

/** What is said in one breath. */
interface Span {
  from: number;
  to: number;
  /** Its first and its last phone. */
  first: number;
  last: number;
  asks: boolean;
}

/** How long everything takes, laid out in a row. */
function layOut(parts: readonly Part[], pace: number, loose: () => number): { phones: Phone[]; spans: Span[]; seconds: number } {
  const phones: Phone[] = [];
  const spans: Span[] = [];
  let t = 0.015;
  const put = (seconds: number, rest: Omit<Phone, 'from' | 'to'>) => {
    phones.push({ from: t, to: t + seconds, ...rest });
    t += seconds;
  };
  for (const { syllables, asks } of parts) {
    if (spans.length > 0) t += PAUSE / pace;
    const [from, first] = [t, phones.length];
    syllables.forEach(({ onset, vowel, coda, weight }: Syllable, i) => {
      const isLast = i === syllables.length - 1;
      const say = (id: ConsonantId, share: number) => {
        const consonant = consonantOf(id);
        // Nobody hears how long lips were closed before the first word.
        const lasts = consonant.bang && phones.length === 0 ? 0.012 : consonant.lasts;
        put((lasts * share * loose()) / pace, { consonant, weight });
        if (consonant.after) put(consonant.after / pace, { consonant: { ...consonant, ...HELD, breath: 0.5 }, weight });
      };
      if (onset) say(onset, weight > 0 ? 1.1 : 0.85);
      put((([WEAK, STRONG, MAIN][weight] as number) * loose() + (isLast ? LAST : 0)) / pace, { vowel, weight });
      if (coda && weight + (isLast ? 1 : 0) > 0) say(coda, isLast ? 1.1 : 0.75);
    });
    spans.push({ from, to: t, first, last: phones.length - 1, asks });
  }
  return { phones, spans, seconds: t };
}

/** After a t the mouth is on its way to the vowel already, and only breath comes. */
const HELD = { voice: 0, hiss: 0, bang: 0, near: 0.85, f1: 480 } as const;

export function speak(text: string, voice: Voice, feeling: Feeling, seed: number): Spoken {
  const rng = createRng(seed, 'phrase');
  const manner = MANNERS[feeling];
  const loose = () => range(rng, 0.92, 1.08);
  const pace = voice.pace * manner.pace;
  let parts = readText(text);
  if (parts.length === 0) return { tracks: createTracks(0.1), seconds: 0.1, beats: [] };
  let laid = layOut(parts, pace, () => 1);
  for (let most = 14; laid.seconds > LONGEST - 0.1 && most > 2; most--) {
    parts = shorten(parts, most);
    laid = layOut(parts, pace, () => 1);
  }
  laid = layOut(parts, pace, loose);
  const { phones, spans, seconds: end } = laid;
  const seconds = end + 0.09;
  const tracks = createTracks(seconds);
  shapeMouth(tracks, phones, spans, voice, manner);
  sing(tracks, phones, spans, voice, manner, seed);
  return { tracks, seconds, beats: phones.filter(({ vowel }) => vowel).map(({ from }) => from) };
}

/* ------------------------------------------------------------------ mouth */

function shapeMouth(tracks: Tracks, phones: readonly Phone[], spans: readonly Span[], voice: Voice, manner: Manner): void {
  const { size } = voice;
  const length = lengthOf(size) * manner.smile;
  const middle = hollowsOf('uh', size);
  const vowelAt = (phone: Phone): [number, number, number] => {
    const full = hollowsOf(phone.vowel as Vowel, size);
    // What is said without weight stays near the middle.
    const lazy = phone.weight === 0 ? 0.4 : 0.06;
    return full.map((f, i) => (f + ((middle[i] as number) - f) * lazy) * manner.smile) as [number, number, number];
  };
  const last = tracks.pitch.length / FRAMES;
  phones.forEach((phone, i) => {
    const { consonant, weight } = phone;
    const [from, to] = [i === 0 ? 0 : phone.from, i === phones.length - 1 ? last : (phones[i + 1] as Phone).from];
    if (!consonant) {
      const [f1, f2, f3] = vowelAt(phone);
      fill(tracks.f1, from, to, f1);
      fill(tracks.f2, from, to, f2);
      fill(tracks.f3, from, to, f3);
      fill(tracks.voice, phone.from, phone.to, [0.72, 0.95, 1][weight] as number);
      // Long vowels close a little towards their end.
      const glide = phone.vowel === 'ay' ? 'ee' : phone.vowel === 'o' ? 'oo' : null;
      if (glide && phone.to - phone.from > 0.09) {
        const goal = hollowsOf(glide, size);
        const half = phone.from + (phone.to - phone.from) * 0.55;
        [tracks.f1, tracks.f2, tracks.f3].forEach((track, k) => fill(track, half, to, ([f1, f2, f3][k] as number) * 0.45 + (goal[k] as number) * 0.55));
      }
      return;
    }
    const { f1, f2, f3, near } = consonant;
    // It leans on the vowel that follows, and in the end on the one before.
    const beside = phones.slice(i + 1).find(({ vowel }) => vowel) ?? phones.slice(0, i).findLast(({ vowel }) => vowel);
    const [v1, v2, v3] = beside ? vowelAt(beside) : middle;
    const lean = (locus: number, vowel: number, share: number) => locus * length * (1 - share) + vowel * share;
    fill(tracks.f1, from, to, lean(f1, v1, near > 0.8 ? near : 0));
    fill(tracks.f2, from, to, lean(f2, v2, near));
    fill(tracks.f3, from, to, lean(f3, v3, near * 0.6));
    fill(tracks.voice, phone.from, phone.to, consonant.voice);
    fill(tracks.breath, phone.from, phone.to, consonant.breath ?? 0);
    fill(tracks.nose, phone.from, phone.to, consonant.nose ?? 0);
    if (consonant.hissAt) {
      // The place is there before the sound, so that it does not slide in.
      const scale = Math.sqrt(length);
      fill(tracks.hissAt, phone.from - 0.03, phone.to + 0.03, consonant.hissAt * scale);
      fill(tracks.hissWide, phone.from - 0.03, phone.to + 0.03, (consonant.hissWide ?? 2000) * scale);
    }
    if (consonant.hiss) fill(tracks.hiss, phone.from, phone.to, consonant.hiss);
  });
  tracks.f4.fill(fourthOf(size) * manner.smile);
  for (const f of [tracks.f1, tracks.f2, tracks.f3]) soften(f, 0.062);
  soften(tracks.voice, 0.024);
  soften(tracks.breath, 0.034);
  soften(tracks.hiss, 0.03);
  soften(tracks.nose, 0.02);
  for (const { consonant, to } of phones) if (consonant?.bang) fill(tracks.hiss, to - 0.004, to + 0.007, consonant.bang);
  // In at the beginning and out at the end, without an edge.
  for (const { from, to, asks } of spans) {
    // A question ends on its highest tone and so may not fade before it.
    const fades = asks ? 0.06 : 0.11;
    for (let i = Math.max(0, Math.floor(from * FRAMES)); i < tracks.voice.length && i / FRAMES < to + 0.06; i++) {
      const t = i / FRAMES;
      const share = Math.min(1, (t - from) / 0.03 + 0.25, Math.max(0, (to + 0.02 - t) / fades));
      tracks.voice[i] = (tracks.voice[i] as number) * Math.max(0, share);
      // The last bit of air has no tone any more.
      if (t > to - 0.09) tracks.breath[i] = Math.max(tracks.breath[i] as number, 0.2 * Math.max(0, 1 - Math.abs(t - to + 0.01) / 0.08));
    }
  }
  for (let i = 0; i < tracks.open.length; i++) {
    const wide = Math.max(0, Math.min(1, ((tracks.f1[i] as number) / length - 300) / 420));
    tracks.open[i] = Math.min(1, (tracks.voice[i] as number) * (0.3 + 0.7 * wide)) * (1 - (tracks.nose[i] as number));
  }
}

/* ------------------------------------------------------------------ melody */

function sing(
  tracks: Tracks, phones: readonly Phone[], spans: readonly Span[], voice: Voice, manner: Manner, seed: number,
): void {
  const rng = createRng(seed, 'melody');
  const lively = voice.lively * manner.lively;
  const points: [number, number][] = [];
  spans.forEach((span, p) => {
    const rises = span.asks;
    const isEnd = p === spans.length - 1;
    const vowels = phones.slice(span.first, span.last + 1).filter(({ vowel }) => vowel);
    const long = Math.max(0.2, span.to - span.from);
    /** Everybody sinks while the air runs out. */
    const line = (t: number) => (1.3 - 2.8 * ((t - span.from) / long)) * Math.min(1, lively);
    points.push([span.from, line(span.from) + 0.5]);
    vowels.forEach(({ from, to, weight }, i) => {
      const at = (share: number) => from + (to - from) * share;
      const isLast = i === vowels.length - 1;
      if (weight === 0) {
        if (!isLast) points.push([at(0.5), line(at(0.5)) + range(rng, -0.6, 0.6)]);
        return;
      }
      const high = (weight === 2 ? 4.6 : 3.1) * lively * range(rng, 0.85, 1.15);
      if (rises && weight === 2) {
        // A question ducks before it goes up.
        points.push([at(0), line(from) - 0.6], [at(0.4), line(at(0.4)) - 1.2]);
        return;
      }
      points.push([at(0), line(from) + high * 0.45], [at(isLast ? 0.35 : 0.6), line(at(0.6)) + high]);
      if (!isLast) points.push([to + 0.05, line(to) + high * 0.25]);
    });
    const finish = rises ? MANNERS.asks.end * Math.sqrt(voice.lively) : isEnd ? manner.end : 1.5;
    points.push([rises ? span.to - 0.035 : span.to, finish]);
  });
  draw(tracks.pitch, points.toSorted((a, b) => a[0] - b[0]));
  soften(tracks.pitch, 0.085);

  const main = phones.filter(({ weight, vowel }) => vowel && weight === 2);
  const phase = range(rng, 0, 6);
  for (let i = 0; i < tracks.pitch.length; i++) {
    const t = i / FRAMES;
    const semitones = tracks.pitch[i] as number;
    // Higher is louder, and firmer; towards the end of the breath the cords let go.
    const over = spans.reduce((most, { from, to }) => (t >= from ? Math.max(0, Math.min(1, (t - from) / Math.max(0.2, to - from))) : most), 0);
    const isMain = main.some(({ from, to }) => t >= from && t <= to);
    tracks.voice[i] = (tracks.voice[i] as number) * 10 ** ((0.45 * Math.max(-6, Math.min(6, semitones)) - 2 * over) / 20);
    tracks.slack[i] = Math.max(0.5, voice.slack + manner.slack + 0.45 * over ** 2 - (isMain ? 0.15 : 0));
    tracks.breath[i] = (tracks.breath[i] as number) + manner.breath * Math.min(1, (tracks.voice[i] as number) * 2);
    const tremble = voice.trembles * Math.sin(2 * Math.PI * 5.2 * t + phase);
    tracks.pitch[i] = voice.pitch * 2 ** ((semitones - 1.2 + manner.up + tremble) / 12);
  }
  soften(tracks.slack, 0.05);
}
