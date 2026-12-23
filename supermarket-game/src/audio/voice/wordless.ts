/** What people let out without saying anything. */
import { createRng, int, range } from '../../shared/rng';
import type { Voice } from './bases';
import { fourthOf, hollowsOf, lengthOf, type Vowel } from './mouth';
import { createTracks, draw, fill, soften, type Tracks } from './tracks';

export const soundNames = ['hm', 'mhm', 'ooh', 'tut', 'sigh', 'chuckle', 'sniff', 'cough', 'whistle'] as const;
export type SoundName = (typeof soundNames)[number];

/** A note of a tune: MIDI number, and how many seconds until it begins and until it ends. */
export interface Note {
  note: number;
  from: number;
  to: number;
}

interface Made {
  tracks: Tracks;
  /** How loud, see finish() in utter.ts. */
  lufs: number;
}

type Points = readonly (readonly [number, number])[];

/** Lets a throat do something for so many seconds: heights in semitones above its own. */
function start(voice: Voice, seconds: number, vowel: Vowel, melody: Points): Tracks {
  const [f1, f2, f3] = hollowsOf(vowel, voice.size);
  const tracks = createTracks(seconds, { f1, f2, f3, f4: fourthOf(voice.size), slack: voice.slack });
  draw(tracks.pitch, melody);
  soften(tracks.pitch, 0.07);
  for (let i = 0; i < tracks.pitch.length; i++) tracks.pitch[i] = voice.pitch * 2 ** ((tracks.pitch[i] as number) / 12);
  return tracks;
}

/** With the lips closed, as when humming. */
function shut(tracks: Tracks, voice: Voice, from = 0, to = 9): void {
  const length = lengthOf(voice.size);
  fill(tracks.nose, from, to, 1);
  fill(tracks.f1, from, to, 260 * length);
  fill(tracks.f2, from, to, 1080 * length);
  fill(tracks.f3, from, to, 2200 * length);
}

const SOUNDS: Record<SoundName, (voice: Voice, seed: number, notes: readonly Note[]) => Made> = {
  hm(voice, seed) {
    const rng = createRng(seed, 'hm');
    const seconds = range(rng, 0.3, 0.42);
    const top = range(rng, 1.5, 3);
    const tracks = start(voice, seconds, 'uh', [[0, 0], [seconds * 0.35, top], [seconds, -3.5]]);
    shut(tracks, voice);
    draw(tracks.voice, [[0, 0], [0.05, 0.8], [seconds * 0.6, 0.7], [seconds, 0]]);
    draw(tracks.breath, [[0, 0.5], [0.05, 0.1], [seconds, 0.1]]);
    return { tracks, lufs: -27 };
  },
  mhm(voice, seed) {
    const rng = createRng(seed, 'mhm');
    const high = range(rng, 3, 4.5);
    const tracks = start(voice, 0.5, 'uh', [[0, 0.5], [0.12, -0.5], [0.2, 0.5], [0.33, high], [0.5, high - 1.5]]);
    shut(tracks, voice);
    draw(tracks.voice, [[0, 0], [0.04, 0.7], [0.13, 0.6], [0.18, 0.12], [0.23, 0.85], [0.36, 0.7], [0.49, 0]]);
    draw(tracks.breath, [[0, 0.1], [0.14, 0.1], [0.18, 0.5], [0.23, 0.1]]);
    return { tracks, lufs: -26 };
  },
  ooh(voice, seed) {
    const rng = createRng(seed, 'ooh');
    const [seconds, high] = [range(rng, 0.42, 0.58), range(rng, 5, 7.5) * Math.min(1.2, voice.lively)];
    const tracks = start(voice, seconds, 'oo', [[0, 1], [seconds * 0.3, high], [seconds * 0.55, high - 1], [seconds, -1]]);
    draw(tracks.voice, [[0, 0], [0.06, 0.8], [seconds * 0.4, 1], [seconds, 0]]);
    draw(tracks.breath, [[0, 0.3], [0.08, 0.12], [seconds, 0.35]]);
    draw(tracks.open, [[0, 0.1], [0.08, 0.45], [seconds * 0.6, 0.45], [seconds, 0]]);
    return { tracks, lufs: -24 };
  },
  tut(voice, seed) {
    const rng = createRng(seed, 'tut');
    const beats = [0.03, 0.03 + range(rng, 0.24, 0.3)];
    const tracks = createTracks(0.48, { hissAt: 1900 * lengthOf(voice.size), hissWide: 700 });
    for (const beat of beats) {
      draw(tracks.open, [[0, 0]]);
      fill(tracks.hiss, beat, beat + 0.006, 1);
      fill(tracks.hiss, beat + 0.006, beat + 0.02, 0.18);
    }
    for (const beat of beats) fill(tracks.open, beat, beat + 0.07, 0.25);
    return { tracks, lufs: -29 };
  },
  sigh(voice, seed) {
    const rng = createRng(seed, 'sigh');
    const out = range(rng, 0.42, 0.5);
    const end = out + range(rng, 0.75, 0.95);
    const tracks = start(voice, end, 'uh', [[0, 2], [out, 3], [out + 0.12, 3.5], [end, -6]]);
    // In through the nose, out through the mouth.
    draw(tracks.breath, [[0, 0], [out * 0.6, 0.55], [out - 0.1, 0.1], [out, 0.1], [out + 0.1, 1.3], [out + 0.35, 0.9], [end, 0]]);
    draw(tracks.voice, [[out, 0], [out + 0.1, 0.42], [out + 0.3, 0.3], [end - 0.25, 0.04], [end, 0]]);
    draw(tracks.open, [[0, 0.08], [out, 0.1], [out + 0.12, 0.55], [end, 0.05]]);
    tracks.slack.fill(2.5);
    const [f1, f2] = hollowsOf('u', voice.size);
    draw(tracks.f1, [[0, f1 * 0.7], [out, f1], [end, f1 * 0.7]]);
    draw(tracks.f2, [[0, f2 * 1.35], [out - 0.05, f2 * 1.3], [out + 0.1, f2 * 1.05], [end, f2 * 0.95]]);
    return { tracks, lufs: -28 };
  },
  chuckle(voice, seed) {
    const rng = createRng(seed, 'chuckle');
    const count = int(rng, 3, 4);
    const step = range(rng, 0.145, 0.175);
    const seconds = 0.05 + count * step + 0.08;
    const tracks = start(voice, seconds, 'uh', Array.from({ length: count }, (_, i) => [[0.05 + i * step, 4.5 - i * 1.6], [0.05 + (i + 0.5) * step, 3 - i * 1.6]] as const).flat());
    const beats = Array.from({ length: count }, (_, i) => 0.05 + i * step);
    const force = (i: number) => 0.9 - i * 0.17;
    draw(tracks.voice, [[0, 0], ...beats.flatMap((t, i): [number, number][] => [[t, 0.02], [t + 0.025, force(i)], [t + 0.06, force(i) * 0.6], [t + 0.1, 0.02]]), [seconds, 0]]);
    draw(tracks.breath, [[0, 0.3], ...beats.flatMap((t, i): [number, number][] => [[t, 0.8 * force(i)], [t + 0.035, 0.2], [t + 0.09, 0.45 * force(i)]]), [seconds, 0]]);
    draw(tracks.open, [[0, 0], ...beats.flatMap((t, i): [number, number][] => [[t, 0.2], [t + 0.04, 0.6 * force(i)]]), [seconds, 0]]);
    return { tracks, lufs: -26 };
  },
  sniff(voice, seed) {
    const rng = createRng(seed, 'sniff');
    const twice = int(rng, 0, 1) === 1;
    const seconds = twice ? 0.55 : 0.34;
    const length = lengthOf(voice.size);
    const tracks = createTracks(seconds, { hissWide: 900 * length });
    const one = (t: number, long: number, force: number): [number, number][] => [[t, 0], [t + long * 0.25, force * 0.6], [t + long * 0.8, force], [t + long, 0]];
    draw(tracks.hiss, twice ? [...one(0.02, 0.17, 0.35), ...one(0.26, 0.24, 0.5)] : one(0.02, 0.28, 0.5));
    draw(tracks.hissAt, [[0, 1500 * length], [seconds, 2300 * length]]);
    return { tracks, lufs: -31 };
  },
  cough(voice, seed) {
    const rng = createRng(seed, 'cough');
    const second = range(rng, 0.3, 0.36);
    const tracks = start(voice, 0.68, 'u', [[0, 3], [0.1, -1], [second, 2], [second + 0.15, -4]]);
    const beats = [[0.04, 1], [second, 0.75]] as const;
    draw(tracks.breath, [[0, 0], ...beats.flatMap(([t, force]): [number, number][] => [[t - 0.005, 0], [t, 2.6 * force], [t + 0.05, 1.4 * force], [t + 0.15, 0.25 * force], [t + 0.2, 0]])]);
    draw(tracks.voice, [[0, 0], ...beats.flatMap(([t, force]): [number, number][] => [[t + 0.02, 0], [t + 0.05, 0.4 * force], [t + 0.11, 0.25 * force], [t + 0.16, 0]])]);
    // The hand is in front of it.
    draw(tracks.open, [[0, 0], ...beats.flatMap(([t, force]): [number, number][] => [[t, 0.1], [t + 0.03, 0.5 * force], [t + 0.16, 0.1]]), [0.68, 0]]);
    tracks.slack.fill(1.9);
    return { tracks, lufs: -27 };
  },
  whistle(voice, seed, notes) {
    const seconds = Math.max(0.3, (notes.at(-1)?.to ?? 0) + 0.12);
    const tracks = createTracks(seconds);
    if (notes.length === 0) return { tracks, lufs: -30 };
    // Whistled two octaves above where it is sung, wherever that is comfortable.
    const mean = notes.reduce((sum, { note }) => sum + note, 0) / notes.length;
    const lift = 12 * Math.round((86 - mean) / 12);
    const rng = createRng(seed, 'whistle');
    const pitches: [number, number][] = [];
    const force: [number, number][] = [[0, 0]];
    for (const { note, from, to } of notes) {
      const aim = note + lift + range(rng, -0.18, 0.18);
      pitches.push([from, aim - 0.35], [from + 0.05, aim], [to, aim]);
      force.push([from, 0.12], [from + 0.05, 0.9], [Math.max(from + 0.06, to - 0.07), 0.6], [to, 0.12]);
    }
    force.push([seconds - 0.03, 0]);
    draw(tracks.pitch, pitches);
    soften(tracks.pitch, 0.045);
    const phase = range(rng, 0, 6);
    for (let i = 0; i < tracks.pitch.length; i++) {
      const t = i / 200;
      const wave = 0.16 * Math.sin(2 * Math.PI * 5.4 * t + phase) + voice.trembles * 0.4 * Math.sin(2 * Math.PI * 4.7 * t);
      tracks.pitch[i] = 440 * 2 ** (((tracks.pitch[i] as number) + wave - 69) / 12);
    }
    draw(tracks.whistle, force);
    tracks.open.fill(0.12);
    return { tracks, lufs: -30 };
  },
};

export function play(name: SoundName, voice: Voice, seed: number, notes: readonly Note[] = []): Made {
  return SOUNDS[name](voice, seed, notes);
}
