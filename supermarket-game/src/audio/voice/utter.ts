/** From a wish to samples of the right loudness, with what the mouth on the screen needs to go along. */
import type { Feeling } from '../../data/text/remarks';
import { throatOf, type Voice } from './bases';
import { loudest } from './loudness';
import { speak } from './phrase';
import { render, VOICE_RATE } from './synth';
import { FRAMES, type Tracks } from './tracks';
import { play, type Note, type SoundName } from './wordless';

export interface Utterance {
  /** At VOICE_RATE. */
  samples: Float32Array;
  /** How far the mouth is open, FRAMES times a second. */
  level: Float32Array;
  /** Seconds at which each syllable begins to sound. */
  beats: readonly number[];
}

/** LUFS of a spoken line at arm's length: docs/style.md 4.2. */
export const SPOKEN = -22;
/** No sample goes beyond this. */
const CEILING = 10 ** (-3 / 20);

/** Brings it to a loudness, bends what sticks out, and takes the edge off: we stand a few steps away and not at a microphone. */
export function finish(samples: Float32Array, lufs: number): Float32Array {
  let slow = 0;
  let deep = 0;
  // A tone below the voice is only pressure.
  const [soft, low] = [1 - Math.exp((-2 * Math.PI * 5200) / VOICE_RATE), 1 - Math.exp((-2 * Math.PI * 60) / VOICE_RATE)];
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i] as number;
    slow += (x - slow) * soft;
    const mixed = slow * 0.4 + x * 0.6;
    deep += (mixed - deep) * low;
    samples[i] = mixed - deep;
  }
  const gain = 10 ** ((lufs - loudest(samples)) / 20);
  const knee = CEILING * 0.6;
  const fade = Math.round(0.006 * VOICE_RATE);
  for (let i = 0; i < samples.length; i++) {
    const x = (samples[i] as number) * gain * Math.min(1, i / fade, (samples.length - 1 - i) / fade);
    const over = Math.abs(x) - knee;
    samples[i] = over <= 0 ? x : Math.sign(x) * (knee + (CEILING - knee) * Math.tanh(over / (CEILING - knee)));
  }
  return samples;
}

const heard = (tracks: Tracks, voice: Voice, seed: number, lufs: number, beats: readonly number[]): Utterance => ({
  samples: finish(render(tracks, throatOf(voice), seed), lufs), level: tracks.open, beats,
});

export function utterText(text: string, voice: Voice, feeling: Feeling, seed: number): Utterance {
  const { tracks, beats } = speak(text, voice, feeling, seed);
  return heard(tracks, voice, seed, SPOKEN + (feeling === 'murmurs' ? -4 : feeling === 'tired' ? -2 : 0), beats);
}

export function utterSound(name: SoundName, voice: Voice, seed: number, notes?: readonly Note[]): Utterance {
  const { tracks, lufs } = play(name, voice, seed, notes);
  return heard(tracks, voice, seed, lufs, []);
}

/** How open the mouth is so many seconds after the beginning. */
export function levelAt({ level }: Pick<Utterance, 'level'>, seconds: number): number {
  const at = seconds * FRAMES;
  const i = Math.floor(at);
  if (i < 0 || i >= level.length - 1) return 0;
  return (level[i] as number) + ((level[i + 1] as number) - (level[i] as number)) * (at - i);
}
