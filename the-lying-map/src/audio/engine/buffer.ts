import { RATE, type Wave } from './dsp.ts';

/** Tracks in the form the browser plays. Needs no context, so all of it can be made while the game loads and before any press. */
export function bufferOf(...tracks: Wave[]): AudioBuffer {
  const buffer = new AudioBuffer({ length: tracks[0].length, numberOfChannels: tracks.length, sampleRate: RATE });
  tracks.forEach((x, i) => buffer.copyToChannel(x, i));
  return buffer;
}

/** False in Node and in browsers that know no sound at all. */
export const canBuffer = typeof AudioBuffer !== 'undefined';
