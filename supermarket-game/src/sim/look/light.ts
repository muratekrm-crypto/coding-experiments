/**
 * How light it is: a simple rule from lamps, windows and the hour, the same for shoppers and for the player's tools.
 * 0 is pitch dark, 1 the light right below an ordinary lamp.
 */
import { lightSources, lightSteps } from '../../data/attention';
import { furniture } from '../../data/index';
import { HOUR, SEASONS, seasonOf } from '../../shared/calendar';
import * as exact from '../../shared/exact';
import { footprint, type Point, type Rect } from '../../shared/grid';
import { keep } from '../nav/floor';
import type { WorldState } from '../types';
import { fixedHeights, lowestInSight, type World } from './heights';
import { shelvesOf, type Shelf } from './shelves';
import { atWindow, ourWindows } from './windows';

/** What reaches one place: from which lamps how much if they are on, and what part of the daylight. */
interface Reaching {
  lamps: { piece: number; light: number }[];
  window: number;
}

/** Metres between two places on the floor whose light is worked out by itself. */
const SPACING = 0.5;
/** Height at which one notices how light it is where one stands. */
const CHEST = 1.2;
/** Parts of a window its light is thought to come from, and the height of their middle. */
const PANES = [1 / 6, 1 / 2, 5 / 6];
const PANE_HEIGHT = 1.5;
/** A window as wide as this counts 1. */
const WINDOW_WIDTH = 4.2;

/** 0 at night, 1 in the middle of the day. It moves on from minute to minute. */
export function daylight({ clock: { day, time } }: Pick<WorldState, 'clock'>): number {
  const [rises, sets] = lightSources.sun[SEASONS.indexOf(seasonOf(day))] as [number, number];
  const hour = Math.floor(time / 60) / (HOUR / 60);
  const { dusk } = lightSources;
  return Math.min(1, Math.max(0, (hour - rises) / dusk)) * Math.min(1, Math.max(0, (sets - hour) / dusk));
}

/** `front`: which way the goods face, and the ground of the furniture they stand on, which is not in its own light. */
function reaching(world: World, { x, z }: Point, y: number, front: { out: Point; own: Rect } | null): Reaching {
  const heights = fixedHeights(world);
  const facing = (fromX: number, fromZ: number) =>
    front && (fromX - x) * front.out.x + (fromZ - z) * front.out.z < -lightSources.over ? lightSources.behind : 1;
  const found: Reaching = { lamps: [], window: 0 };
  for (const { id, kind, x: lampX, z: lampZ } of Object.values(world.state.shop.furniture)) {
    const { lamp } = furniture.get(kind);
    if (!lamp) continue;
    const square = (exact.square(lampX - x) + exact.square(lampZ - z)) / exact.square(lamp.reach);
    if (square >= 1 || lowestInSight(heights, lampX, Math.max(lamp.y, lightSources.shadowsFrom), lampZ, x, z, front?.own) > y) continue;
    found.lamps.push({ piece: id, light: lamp.strength * exact.square(1 - square) * facing(lampX, lampZ) });
  }
  for (const window of ourWindows(world.state)) {
    for (const part of PANES) {
      const pane = atWindow(window, part, -0.01);
      if (lowestInSight(heights, pane.x, PANE_HEIGHT, pane.z, x, z, front?.own) > y) continue;
      const square = (exact.square(pane.x - x) + exact.square(pane.z - z)) / exact.square(lightSources.windowHalf);
      found.window += ((lightSources.window * window.width) / WINDOW_WIDTH / PANES.length / (1 + square)) * facing(pane.x, pane.z);
    }
  }
  return found;
}

function reachingShelf(world: World, { x, y, z, outX, outZ, place }: Shelf): Reaching {
  const piece = world.state.shop.furniture[place.piece];
  if (!piece) return { lamps: [], window: 0 };
  return reaching(world, { x, z }, y, { out: { x: outX, z: outZ }, own: footprint(furniture.get(piece.kind), piece) });
}

function sum(state: WorldState, sun: number, { lamps, window }: Reaching): number {
  let light = lightSources.everywhere + window * sun;
  for (const { piece, light: lamp } of lamps) if (state.shop.furniture[piece]?.on) light += lamp;
  return light;
}

/* ------------------------------------------------------------------ on the shelves */

interface Table {
  /** For which light it was made: how much daylight there was, and which lamps were on. */
  sun: number;
  on: boolean[];
  /** By position of the slot; −1 is not worked out yet. */
  levels: Float64Array;
  /** What that does to attention. */
  factors: Float64Array;
}

/** The light on the goods of every slot at this moment. Ask once for a look round, then once for each slot. */
export function lightsNow(world: World): (shelf: Shelf) => number {
  const { levels, fill } = tableNow(world);
  return (shelf) => {
    if ((levels[shelf.n] as number) < 0) fill(shelf);
    return levels[shelf.n] as number;
  };
}

/** The same as a factor of attention. */
export function lightFactorsNow(world: World): (shelf: Shelf) => number {
  const { levels, factors, fill } = tableNow(world);
  return (shelf) => {
    if ((levels[shelf.n] as number) < 0) fill(shelf);
    return factors[shelf.n] as number;
  };
}

function tableNow(world: World): Table & { fill: (shelf: Shelf) => void } {
  const { state, derived } = world;
  const lamps = keep(derived.walkGrid, 'lamps', () => Object.values(state.shop.furniture).filter(({ kind }) => furniture.get(kind).lamp).map(({ id }) => id));
  const fixed = keep(derived.walkGrid, 'light on shelves', () => [] as Reaching[]);
  const table = keep(derived.walkGrid, 'light table', (): Table => {
    const many = shelvesOf(world).all.length;
    return { sun: -1, on: [], levels: new Float64Array(many), factors: new Float64Array(many) };
  });
  const sun = daylight(state);
  let isSame = table.sun === sun;
  for (let i = 0; i < lamps.length; i++) {
    const isOn = state.shop.furniture[lamps[i] as number]?.on === true;
    if (table.on[i] === isOn) continue;
    table.on[i] = isOn;
    isSame = false;
  }
  if (!isSame) {
    table.sun = sun;
    table.levels.fill(-1);
  }
  const fill = (shelf: Shelf) => {
    const level = sum(state, sun, (fixed[shelf.n] ??= reachingShelf(world, shelf)));
    table.levels[shelf.n] = level;
    table.factors[shelf.n] = lightFactor(level);
  };
  return { ...table, fill };
}

/* ------------------------------------------------------------------ on the floor */

/** The light somebody stands in. */
export function lightAt(world: World, { x, z }: Point): number {
  const known = keep(world.derived.walkGrid, 'light on the floor', () => new Map<number, Reaching>());
  const [i, j] = [Math.floor(x / SPACING), Math.floor(z / SPACING)];
  const key = j * 1000 + i;
  let light = known.get(key);
  if (!light) {
    light = reaching(world, { x: (i + 0.5) * SPACING, z: (j + 0.5) * SPACING }, CHEST, null);
    known.set(key, light);
  }
  return sum(world.state, daylight(world.state), light);
}

/** What the level of light does to attention. */
function lightFactor(level: number): number {
  let [below, low] = lightSteps[0] as [number, number];
  for (const [above, high] of lightSteps) {
    if (level < above) return low + ((high - low) * (level - below)) / (above - below);
    [below, low] = [above, high];
  }
  return low;
}
