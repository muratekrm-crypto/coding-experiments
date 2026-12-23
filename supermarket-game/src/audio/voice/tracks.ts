/**
 * What a mouth does over time, as a set of numbers for every five milliseconds. Whoever wants a voice to do something
 * writes them (phrase.ts for words, wordless.ts for everything else), synth.ts turns them into sound.
 */

/** Frames in a second. */
export const FRAMES = 200;

/** What is written down for every frame. Frequencies in Hz, amounts from 0 to 1 and a little more. */
export const FIELDS = [
  /** Height of the voice. */
  'pitch',
  /** How strongly the cords swing, and how slackly: see glottis.ts. */
  'voice', 'slack',
  /** Air that rushes through the throat: h, sighs, whispers, the breath in a voice. */
  'breath',
  /** Air that hisses at teeth and lips, and where in the spectrum it does: s, f, the burst of a t. */
  'hiss', 'hissAt', 'hissWide',
  /** A tone from pursed lips, as high as `pitch`. */
  'whistle',
  /** The hollows of mouth and throat. */
  'f1', 'f2', 'f3', 'f4',
  /** 1 while the mouth is shut and all of it comes through the nose. */
  'nose',
  /** How far the mouth is open, for whoever looks at it. */
  'open',
] as const;
export type Field = (typeof FIELDS)[number];
export type Tracks = Record<Field, Float32Array>;

export const framesOf = (seconds: number): number => Math.max(1, Math.round(seconds * FRAMES));

/** A mouth at rest, for so many seconds. */
export function createTracks(seconds: number, rest: Partial<Record<Field, number>> = {}): Tracks {
  const usual: Partial<Record<Field, number>> = { pitch: 120, slack: 1.2, hissAt: 4000, hissWide: 2000, f1: 500, f2: 1500, f3: 2500, f4: 3500, ...rest };
  return Object.fromEntries(FIELDS.map((field) => [field, new Float32Array(framesOf(seconds)).fill(usual[field] ?? 0)])) as Tracks;
}

/** Straight lines through points [seconds, value]; before the first and after the last one it stays as it is. */
export function draw(track: Float32Array, points: readonly (readonly [number, number])[]): void {
  let next = 0;
  for (let i = 0; i < track.length; i++) {
    const t = i / FRAMES;
    while (next < points.length && (points[next] as readonly [number, number])[0] <= t) next++;
    const [before, after] = [points[next - 1] ?? points[0], points[next] ?? points.at(-1)];
    if (!before || !after) return;
    const way = after[0] - before[0];
    track[i] = way <= 0 ? after[1] : before[1] + (after[1] - before[1]) * Math.max(0, Math.min(1, (t - before[0]) / way));
  }
}

/** Fills everything from one moment to another. */
export function fill(track: Float32Array, from: number, to: number, value: number): void {
  track.fill(value, Math.max(0, Math.round(from * FRAMES)), Math.max(0, Math.round(to * FRAMES)));
}

/**
 * Rounds every step within so many seconds, half before it and half after it. That is what tongue and lips do: they set
 * out early, and what is too short for them they never quite reach.
 */
export function soften(track: Float32Array, seconds: number): void {
  const reach = Math.round((seconds * FRAMES) / 2);
  if (reach < 1) return;
  const weights = Array.from({ length: 2 * reach + 1 }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 1)) / (2 * reach + 2)));
  const total = weights.reduce((sum, w) => sum + w, 0);
  const before = Float32Array.from(track);
  const last = track.length - 1;
  for (let i = 0; i <= last; i++) {
    let sum = 0;
    for (let k = -reach; k <= reach; k++) sum += (weights[k + reach] as number) * (before[Math.max(0, Math.min(last, i + k))] as number);
    track[i] = sum / total;
  }
}
