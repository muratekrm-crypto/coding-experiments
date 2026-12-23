/**
 * The five notes of the title song, for the small moments of the game. They come in the key that suits the chord which
 * sounds just then, on its beat, and never two at a time. When they are played: `moments` in src/audio/music.ts.
 */
import { decibels, type Mixer } from './mixer';
import { HOME, type Harmony } from './notes';
import { lastBefore, type SongPlace, type SongTrack } from './song';

/** From small to large; the larger one goes first when two come together. */
export const stingKinds = ['stamp', 'lamp', 'pairing', 'chapter'] as const;
export type StingKind = (typeof stingKinds)[number];

/** One file of public/audio/music/stings.json. */
export interface StingFile {
  kind: StingKind;
  key: string;
  file: string;
  /** Seconds. */
  duration: number;
  /** Its five notes in their order, 0 is C. */
  tones: readonly number[];
}

/** Decibels, as each of them is made: a stamp is an everyday thing, a chapter is not. */
const LEVELS: Readonly<Record<StingKind, number>> = { stamp: -7, lamp: -5, pairing: -4, chapter: -2 };
/** Seconds one waits for the beat; if it is further away, the moment would be over. */
const NEAR = 0.35;
/** Seconds a larger one waits for a smaller one to end. */
const PATIENCE = 2.5;

/** How well the five notes go with a chord: those of the chord are at home, those beside one of its notes rub. */
function suits(tones: readonly number[], chord: Harmony): number {
  const beside = (tone: number) => chord.tones.some((other) => [1, 11].includes((tone - other + 12) % 12));
  return tones.reduce((sum, tone) => sum + (chord.tones.includes(tone) ? 2 : chord.scale.includes(tone) ? 1 : beside(tone) ? -3 : -1), 0);
}

/** The key for a moment of a song: the chords that sound while the sting does are asked, each for its share of the time. */
export function pickSting<F extends StingFile>(files: readonly F[], kind: StingKind, track: SongTrack | null, from: number): F | null {
  const all = files.filter((file) => file.kind === kind);
  const scoreOf = ({ tones, duration }: F) => {
    const chords = track?.chords.filter(({ t, end }) => end > from && t < from + duration) ?? [];
    if (chords.length === 0) return suits(tones, HOME);
    return chords.reduce((sum, chord) => sum + suits(tones, chord) * (Math.min(chord.end, from + duration) - Math.max(chord.t, from)), 0);
  };
  return all.reduce<F | null>((best, file) => (best === null || scoreOf(file) > scoreOf(best) ? file : best), null);
}

/** Seconds until the next beat, or 0 if it is not near. */
export function untilBeat({ beats }: Pick<SongTrack, 'beats'>, time: number): number {
  const next = beats[lastBefore(beats, time) + 1];
  return next !== undefined && next - time < NEAR ? next - time : 0;
}

export interface Told {
  kind: StingKind;
  key: string;
  /** Seconds until it begins, and how long it takes. */
  wait: number;
  duration: number;
}

export interface Stings {
  /** Plays it, or keeps it for when the one before is over. null: not now, or not at all. */
  play(kind: StingKind, now: number, track: SongTrack | null, place: SongPlace | null): Told | null;
  /** Once per frame: what has waited begins. */
  frame(now: number, track: SongTrack | null, place: SongPlace | null): Told | null;
  /** Another world. */
  clear(): void;
  readonly files: readonly StingFile[];
}

export function createStings(files: readonly StingFile[], fetchFile: (file: string) => Promise<ArrayBuffer>, desk: () => Mixer | null, complain: (error: unknown) => void): Stings {
  const ready = new Map<string, AudioBuffer>();
  let loading = false;
  let busyUntil = -Infinity;
  let sounding: StingKind | null = null;
  let waiting: { kind: StingKind; asked: number } | null = null;

  /** One after the other, so that nothing else has to wait for them. */
  async function load({ context }: Mixer): Promise<void> {
    loading = true;
    for (const { file } of files) {
      try {
        ready.set(file, await context.decodeAudioData(await fetchFile(file)));
      } catch (error) {
        complain(error);
      }
    }
  }

  function begin(kind: StingKind, now: number, track: SongTrack | null, place: SongPlace | null): Told | null {
    const wait = track && place ? untilBeat(track, place.time) : 0;
    const sting = pickSting(files, kind, place && track, (place?.time ?? 0) + wait);
    if (!sting) return null;
    busyUntil = now + wait + sting.duration;
    sounding = kind;
    const mixer = desk();
    const buffer = ready.get(sting.file);
    if (mixer && buffer) {
      const { context, buses } = mixer;
      const gain = new GainNode(context, { gain: decibels(LEVELS[kind]) });
      const source = new AudioBufferSourceNode(context, { buffer });
      source.connect(gain).connect(buses.interface);
      source.addEventListener('ended', () => gain.disconnect());
      source.start(context.currentTime + wait);
    }
    return { kind, key: sting.key, wait, duration: sting.duration };
  }

  return {
    files,
    play(kind, now, track, place) {
      if (now >= busyUntil) return begin(kind, now, track, place);
      const rank = stingKinds.indexOf(kind);
      // Two in the same moment say the same thing. Only what is larger than both may still come.
      if (rank > stingKinds.indexOf(sounding ?? 'stamp') && rank > (waiting ? stingKinds.indexOf(waiting.kind) : -1)) waiting = { kind, asked: now };
      return null;
    },
    frame(now, track, place) {
      const mixer = desk();
      if (mixer && !loading) void load(mixer);
      if (!waiting || now < busyUntil) return null;
      const { kind, asked } = waiting;
      waiting = null;
      return now - asked <= PATIENCE ? begin(kind, now, track, place) : null;
    },
    clear() {
      waiting = null;
    },
  };
}
