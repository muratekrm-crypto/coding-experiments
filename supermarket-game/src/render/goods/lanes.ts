/**
 * How the units of a slot get from where they stood to where they stand. A lane is everything that stands one behind the
 * other at the same height. What is poured comes in at the front and pushes its lane back, what is faced up slides forward
 * in it, and nobody ever has to pass through anybody. Units are alike, so it does not matter which of them is which:
 * in the end the places are those of the state.
 */
import type { Packing } from '../../shared/packing';
import { glide, arrive } from './ease';
import { PUSH, SLIDE, WAVE } from './pace';
import { cellOf } from './sight';
import type { Wave } from './types';

/** Part of a way that is still to go: beside its place by so much before `start`, not at all after `start + time`. */
export interface Slide {
  x: number;
  y: number;
  z: number;
  start: number;
  time: number;
}

/** One unit in a slot, by its place there. */
export interface Stand {
  place: number;
  slides: Slide[];
  /** On its way to the slot: when it sets off, when it touches the board, and where it comes from. */
  flight: Flight | null;
}

export interface Flight {
  leaves: number;
  lands: number;
  /** Known to whoever has sent it: a place in a carton, a hand. */
  source: number;
}

export interface Arrival extends Flight {
  place: number;
}

export interface Change {
  packing: Packing;
  before: readonly Stand[];
  /** Places taken now. */
  after: readonly number[];
  arrivals: readonly Arrival[];
  /** Places, as they were numbered before, whose units have left the slot. */
  gone: readonly number[];
  wave?: Wave | null;
  now: number;
}

interface Lane {
  column: number;
  before: { stand: Stand; row: number }[];
  after: { place: number; row: number }[];
  arrivals: Arrival[];
}

export function rearrange({ packing, before, after, arrivals, gone, wave = null, now }: Change): Stand[] {
  const { places: all, columns, layers, rows } = packing;
  const lanes: Lane[] = Array.from({ length: columns * layers }, (_, i) => ({ column: Math.floor(i / layers), before: [], after: [], arrivals: [] }));
  const laneOf = (place: number) => {
    const { row, column, layer } = cellOf(packing, place);
    return { lane: lanes[column * layers + layer] as Lane, row };
  };
  const step = rows > 1 ? (all[0]?.z ?? 0) - (all[columns * layers]?.z ?? 0) : 0;
  /** When a column begins to slide forward. */
  const slidesAt = (column: number) => now + (wave
    ? wave.delay + Math.abs((all[column * layers]?.x ?? 0) - wave.x) / wave.speed
    : (WAVE * column) / Math.max(1, columns - 1));
  const left = new Set(gone);
  for (const stand of before) {
    if (left.has(stand.place) || stand.place >= all.length) continue;
    const { lane, row } = laneOf(stand.place);
    lane.before.push({ stand, row });
  }
  for (const place of after) {
    const { lane, row } = laneOf(place);
    lane.after.push({ place, row });
  }
  const isTaken = new Set(after);
  for (const arrival of arrivals) if (isTaken.has(arrival.place)) laneOf(arrival.place).lane.arrivals.push(arrival);

  const result: Stand[] = [];
  /** Units whose lane has no room for them any more, and places in lanes with nobody to follow. */
  const spare: Stand[] = [];
  const lonely: Stand[] = [];
  for (const { column, before: old, after: next, arrivals: coming } of lanes) {
    old.sort((a, b) => a.row - b.row);
    next.sort((a, b) => a.row - b.row);
    coming.sort((a, b) => a.lands - b.lands);
    const count = Math.min(coming.length, next.length);
    const places = next.slice(count);
    let staying = old;
    if (old.length > places.length) {
      // Some have left without saying which. Then it was those whose going leaves the least to do for the others.
      const way = (from: number) => places.reduce((sum, { row }, i) => sum + Math.abs(row - (old[from + i]?.row ?? 0)), 0);
      const from = way(old.length - places.length) < way(0) ? old.length - places.length : 0;
      staying = old.slice(from, from + places.length);
      if (from === 0) spare.push(...old.slice(places.length).map(({ stand }) => stand));
    }

    const back = staying[0] ? (places[0] as { row: number }).row - staying[0].row : count;
    const pushes = Math.min(count, Math.max(0, back));
    /** Everybody who stands there already gives way when one of the last `pushes` arrives. */
    const pushed = (first: number): Slide[] =>
      coming.slice(Math.max(first, count - pushes), count).map(({ lands }) => ({ x: 0, y: 0, z: step, start: lands - PUSH, time: PUSH }));

    let along: Slide[] = [];
    places.forEach(({ place, row }, i) => {
      const from = staying[i];
      if (from) {
        const rest = row - from.row - pushes;
        along = [...from.stand.slides.filter(({ start, time }) => start + time > now), ...pushed(0)];
        if (rest !== 0) along.push({ x: 0, y: 0, z: rest * step, start: slidesAt(column), time: SLIDE });
        result.push({ place, slides: along, flight: from.stand.flight });
      } else {
        // It was in another lane. If somebody stands before it, it simply is there, in the dark behind the others.
        const stand: Stand = { place, slides: [...along], flight: null };
        if (i === 0) lonely.push(stand);
        result.push(stand);
      }
    });
    for (let k = 0; k < count; k++) {
      const { place } = next[count - 1 - k] as { place: number };
      const { leaves, lands, source } = coming[k] as Arrival;
      result.push({ place, slides: pushed(k + 1), flight: { leaves, lands, source } });
    }
  }
  // What remains of a row goes to its other end.
  for (const stand of lonely) {
    const from = spare.shift();
    const [a, b] = [from && all[from.place], all[stand.place]];
    if (a && b) stand.slides.push({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z, start: now, time: SLIDE + WAVE });
  }
  return result.toSorted((a, b) => a.place - b.place);
}

/** How far beside its place a unit is at this time. Pushing begins with a knock, sliding softly. */
export function offsetOf({ slides }: Stand, time: number, target: { x: number; y: number; z: number }): void {
  target.x = 0;
  target.y = 0;
  target.z = 0;
  for (const slide of slides) {
    const t = (time - slide.start) / slide.time;
    const rest = 1 - (slide.time === PUSH ? arrive(t) : glide(t));
    target.x += slide.x * rest;
    target.y += slide.y * rest;
    target.z += slide.z * rest;
  }
}

/** When the last of them stands still. */
export function endOf(stands: readonly Stand[]): number {
  let end = 0;
  for (const { slides, flight } of stands) {
    if (flight) end = Math.max(end, flight.lands);
    for (const { start, time } of slides) end = Math.max(end, start + time);
  }
  return end;
}
