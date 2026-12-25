/** Turns what hands have done into something one sees. The same work, the same age: the same mesh, on any day. */
import type { BufferGeometry, Vector3 } from 'three';
import type { Age } from './age.ts';
import { wind } from './bands.ts';
import type { Lies } from './bands.ts';
import type { Beds } from './beds.ts';
import { Clay } from './clay.ts';
import { pinches, tie } from './cords.ts';
import { smear, stain } from './dabs.ts';
import { turnsOf } from './handwork.ts';
import type { Handwork } from './handwork.ts';
import type { Relief } from './relief.ts';
import { looped, STILL, strand } from './strands.ts';
import type { Runs, Wheel } from './strands.ts';
import { tap } from './tins.ts';
import { stuff } from './wads.ts';

export interface Where extends Beds {
  /** Both ends, where something ties two of them together. */
  readonly ends: readonly [Vector3, Vector3] | null;
  /** The pulleys, where it runs round some. */
  readonly wheels: readonly Wheel[] | null;
  readonly down: Vector3;
}

export interface Seen {
  readonly age: Age;
  /** How old what holds it down is. */
  readonly over?: Age | undefined;
  readonly runs?: Runs | undefined;
}

export function shapeOf(work: Handwork, { bed, hurt, ends, wheels, down }: Where, { age, over = age, runs = STILL }: Seen, again: BufferGeometry | null = null): BufferGeometry {
  const clay = new Clay();
  if (wheels !== null && work.place === 'link') looped(clay, work, wheels, age, runs, down);
  else if (ends !== null && work.place === 'link') strand(clay, work, { a: ends[0], b: ends[1], down, age });
  else put(clay, work, { bed, hurt, age }, over);
  return clay.done(again);
}

function put(clay: Clay, work: Handwork, lies: Lies, over: Age): void {
  const held = work.over === undefined ? [] : pinches(work.over, over);
  let relief: Relief | null = null;
  if (work.way === 'wrap') ({ relief } = wind(clay, work, turnsOf(work), { ...lies, pinched: held }));
  else if (work.way === 'tie') tie(clay, work, lies);
  else if (work.way === 'smear') smear(clay, work, lies);
  else if (work.way === 'tap') tap(clay, work, lies);
  else stuff(clay, work, lies);
  if (work.over !== undefined) tie(clay, work.over, { ...lies, age: over, under: relief });
}

/** What stays where something was. */
export function restOf(work: Handwork, { bed, hurt }: Where, age: Age): BufferGeometry {
  const clay = new Clay();
  stain(clay, work, { bed, hurt, age });
  return clay.done();
}
