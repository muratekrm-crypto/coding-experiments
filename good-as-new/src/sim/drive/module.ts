/**
 * Once round the estate as a module of the game. The car drives on the machine it always runs on
 * (`car/machine/road.ts`); here is who sits in it, and what there is to tell about the way.
 */
import type { CarCommand, CarEvent, CarsState } from '../car/module.ts';
import { placeAt, room } from '../car/lane.ts';
import type { CarContent, CarId, Hold, OnTheRoad, PlaceId, Who } from '../car/types.ts';
import type { ClockState } from '../clock.ts';
import type { Happening, Inside, Module } from '../game.ts';

export interface Drive {
  car: CarId;
  by: Who;
  /** Who else sits in it. */
  with: Who[];
  seconds: number;
  /** The named place it is at, and whether it stands in the grass. */
  place: PlaceId | null;
  astray: boolean;
  /** How often it has come past where it set out. */
  rounds: number;
  /** Where it was a step ago. */
  last: Pick<OnTheRoad, 'along' | 'way' | 'red' | 'driven'>;
  /** What was in the car before anybody got in, in kg. */
  cargo: number;
}

export interface DriveState {
  /** One at a time: there is one road and one of you. */
  drive: Drive | null;
}

export type DriveCommand =
  | { type: 'drive.begin'; car: CarId; by: Who; with?: readonly Who[] }
  /** What hands and feet ask for from now on. Whatever is left out stays as it was. */
  | ({ type: 'drive.hold'; lights?: boolean } & Partial<Hold>)
  /** Turn round, wherever that may be. */
  | { type: 'drive.back' }
  | { type: 'drive.end' };

export type DriveEvent = { car: CarId; minutes?: number } & (
  | { type: 'drive.began'; by: Who }
  /** It has got to a named place. */
  | { type: 'drive.passed'; place: PlaceId }
  | { type: 'drive.light'; red: boolean }
  /** All of it in the grass, or back on the road. Nobody is hurt. */
  | { type: 'drive.strayed' | 'drive.returned' }
  | { type: 'drive.turned' }
  | { type: 'drive.ended'; by: Who; metres: number; rounds: number }
);

export interface DriveShape {
  state: DriveState & CarsState & ClockState;
  command: DriveCommand | CarCommand;
  event: DriveEvent | CarEvent;
  content: CarContent;
}

type Here = Inside<DriveShape>;

/** Metres. The lane begins at the kerb: whoever drops back by more than this has come past it. */
const HOME = 500;
/** kg of somebody with what they have in their pockets. */
const SOMEBODY = 75;

function current(game: Here): Drive {
  const { drive } = game.state;
  if (drive === null) throw new Error('Nobody is out driving');
  return drive;
}

/** What has changed on the way since the last look. */
function look(game: Here, drive: Drive, now: OnTheRoad): void {
  const { car, last: was } = drive;
  const lane = game.content.loop.lanes[now.way === 1 ? 0 : 1];
  if (now.way !== was.way) game.emit({ type: 'drive.turned', car });
  else if (now.driven > HOME && was.along - now.along > HOME) drive.rounds++;
  if (now.red > 0 !== was.red > 0) game.emit({ type: 'drive.light', car, red: now.red > 0 });
  const place = placeAt(lane, now.along);
  if (place !== drive.place && place !== null) game.emit({ type: 'drive.passed', car, place });
  drive.place = place;
  const astray = room(lane, now) < 0;
  if (astray !== drive.astray) game.emit({ type: astray ? 'drive.strayed' : 'drive.returned', car });
  drive.astray = astray;
  drive.last = { along: now.along, way: now.way, red: now.red, driven: now.driven };
}

/** Everybody gets out. */
function end(game: Here, drive: Drive): void {
  const { car, by, seconds, rounds, cargo, last: { driven: metres } } = drive;
  const { live } = game.state.cars[car]!;
  // The clock moves while the car is still out. It has lived through these minutes already.
  game.emit({ type: 'drive.ended', car, by, metres, rounds, minutes: Math.max(1, Math.round(seconds / 60)) });
  if (live.road !== null) game.send({ type: 'car.road', car, by, go: 'in' });
  game.send({ type: 'car.world', car, cargo });
  game.state.drive = null;
}

export const drive: Module<DriveShape, DriveState> = {
  name: 'drive',
  init: () => ({ drive: null }),

  commands: {
    'drive.begin': (game, { car, by, with: others = [] }) => {
      if (game.state.drive !== null) throw new Error(`${game.state.drive.by} is out driving already`);
      const live = game.state.cars[car]?.live;
      if (live === undefined) throw new Error(`There is no car '${car}'`);
      const { cargo } = live.world;
      game.send({ type: 'car.wake', car, awake: true });
      game.send({ type: 'car.world', car, cargo: cargo + SOMEBODY * (1 + others.length) });
      game.send({ type: 'car.road', car, by, go: 'out' });
      const { along, way, red, driven } = live.road!;
      game.state.drive = {
        car, by, with: [...others], seconds: 0, place: 'home', astray: false, rounds: 0, last: { along, way, red, driven }, cargo,
      };
      game.emit({ type: 'drive.began', car, by });
    },
    'drive.hold': (game, { type: _, lights, ...hold }) => {
      const { car, by } = current(game);
      game.send({ type: 'car.hold', car, hold });
      if (lights !== undefined) game.send({ type: 'car.controls', car, by, set: { lights } });
    },
    'drive.back': (game) => {
      const { car, by } = current(game);
      game.send({ type: 'car.road', car, by, go: 'back' });
    },
    'drive.end': (game) => end(game, current(game)),
  },

  /** Ticks after the cars, and tells what this step has brought. */
  tick(game, dt) {
    const { drive } = game.state;
    if (drive === null) return;
    const road = game.state.cars[drive.car]?.live.road;
    drive.seconds += dt;
    if (road == null) return;
    look(game, drive, road);
  },

  hear(game, event: Happening) {
    const { drive } = game.state;
    if (drive === null || (event as { car?: CarId }).car !== drive.car) return;
    const there = game.state.cars[drive.car];
    // Sold from under them, or somewhere else altogether: a night in the shop, a week with its owner.
    if (there === undefined) game.state.drive = null;
    else if (there.live.road === null && event.type !== 'drive.ended') end(game, drive);
  },
};
