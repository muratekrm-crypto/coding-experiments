/** Reads the clips of the cat: between two keys a channel runs smoothly and never past them (after Fritsch and Carlson). */
import type { CatMeta, CatPack, ClipName, Note } from './pack';
import type { Layout, Row } from './stand';

interface Track {
  /** Where its channel begins in a row, and how many numbers it has. */
  at: number;
  wide: number;
  times: Float32Array;
  values: Float32Array;
  slopes: Float32Array;
}

export interface Clip {
  readonly name: ClipName;
  readonly seconds: number;
  /** Goes over the pose that is already in the row. */
  readonly isOver: boolean;
  readonly notes: readonly (readonly [seconds: number, note: Note])[];
  /** Writes all it has to say at this moment into the row, or adds it, `share` of it. */
  write(row: Row, seconds: number, share?: number): void;
}

export function createClips({ blocks, meta }: CatPack, layout: Layout): Record<ClipName, Clip> {
  const { keys } = blocks as { keys: Float32Array };
  return Object.fromEntries(Object.entries(meta.clips).map(([name, clip]) => [name, createClip(name as ClipName, clip, keys, meta, layout)])) as Record<ClipName, Clip>;
}

function createClip(name: ClipName, { seconds, isOver, notes, tracks: list }: CatMeta['clips'][ClipName], keys: Float32Array, { channels }: CatMeta, layout: Layout): Clip {
  const tracks = list.map(([channel, first, count]): Track => {
    const [key, wide] = channels[channel] as CatMeta['channels'][number];
    const times = keys.subarray(first, first + count);
    const values = keys.subarray(first + count, first + count * (1 + wide));
    return { at: layout.at[key], wide, times, values, slopes: slopesOf(times, values, wide) };
  });
  return {
    name, seconds, isOver, notes,
    write(row, now, share = 1) {
      for (const { at, wide, times, values, slopes } of tracks) {
        const last = times.length - 1;
        const time = Math.min(Math.max(now, times[0] as number), times[last] as number);
        let i = 0;
        while (i < last - 1 && time >= (times[i + 1] as number)) i++;
        const h = last > 0 ? (times[i + 1] as number) - (times[i] as number) : 1;
        const u = last > 0 ? (time - (times[i] as number)) / h : 0;
        const [a, b, c, d] = [(1 + 2 * u) * (1 - u) ** 2, u * u * (3 - 2 * u), h * u * (1 - u) ** 2, h * u * u * (u - 1)];
        for (let k = 0; k < wide; k++) {
          const from = i * wide + k;
          const to = last > 0 ? from + wide : from;
          const value = a * (values[from] as number) + b * (values[to] as number) + c * (slopes[from] as number) + d * (slopes[to] as number);
          const old = row[at + k] as number;
          row[at + k] = isOver ? old + value * share : old + (value - old) * share;
        }
      }
    },
  };
}

/** How steep each channel is at its keys: flat wherever it turns round. */
function slopesOf(times: Float32Array, values: Float32Array, wide: number): Float32Array {
  const count = times.length;
  const slopes = new Float32Array(values.length);
  if (count < 2) return slopes;
  const gap = (i: number): number => (times[i + 1] as number) - (times[i] as number);
  for (let k = 0; k < wide; k++) {
    const steep = (i: number): number => ((values[(i + 1) * wide + k] as number) - (values[i * wide + k] as number)) / gap(i);
    for (let i = 1; i < count - 1; i++) {
      const [a, b] = [steep(i - 1), steep(i)];
      if (a * b <= 0) continue;
      const [x, y] = [2 * gap(i) + gap(i - 1), gap(i) + 2 * gap(i - 1)];
      slopes[i * wide + k] = (x + y) / (x / a + y / b);
    }
    slopes[k] = count > 2 ? atEnd(gap(0), gap(1), steep(0), steep(1)) : steep(0);
    slopes[(count - 1) * wide + k] = count > 2 ? atEnd(gap(count - 2), gap(count - 3), steep(count - 2), steep(count - 3)) : steep(0);
  }
  return slopes;
}

/** The first and the last key, from the two pieces beside it. */
function atEnd(near: number, next: number, a: number, b: number): number {
  const slope = ((2 * near + next) * a - near * b) / (near + next);
  if (slope * a <= 0) return 0;
  return a * b <= 0 && Math.abs(slope) > 3 * Math.abs(a) ? 3 * a : slope;
}
