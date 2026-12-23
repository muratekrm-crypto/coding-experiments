/**
 * The rules of the game, and the only file of this folder that anybody outside needs. A game is a list
 * of modules; whoever builds one adds it to `MODULES` and to the types below, and touches nothing
 * else in here.
 */
import { cars } from './car/module.ts';
import type { CarCommand, CarEvent, CarsState } from './car/module.ts';
import type { CarContent } from './car/types.ts';
import { clock } from './clock.ts';
import type { ClockCommand, ClockEvent, ClockState } from './clock.ts';
import { resume, start } from './game.ts';
import type { AnyModule, Base, Game as AnyGame } from './game.ts';

/** They tick and hear in this order. */
const MODULES: readonly AnyModule[] = [clock, cars];

export interface GameState extends Base, ClockState, CarsState {}
export type Command = ClockCommand | CarCommand;
export type GameEvent = ClockEvent | CarEvent;
export type Content = CarContent;
export type Game = AnyGame<GameState, Command, GameEvent, Content>;

export const createGame = (content: Content, seed: number): Game => start(MODULES, content, seed);

/** Goes on exactly where `save` stopped, down to the angle of a running engine. */
export const loadGame = (content: Content, json: string): Game => resume(MODULES, content, json);

export { STEP, VERSION } from './game.ts';
export { ageCar } from './car/age.ts';
export type { Mishap, Reaction, Trouble } from './car/age.ts';
export { build } from './car/build.ts';
export type { NewCar } from './car/build.ts';
export type { Act } from './car/module.ts';
export type { Outcome, Why } from './car/acts.ts';
export { signals, step as stepCar, wait as waitCar } from './car/machine/index.ts';
export { drive } from './car/driver.ts';
export { fork, runFor } from './car/run.ts';
export type { CarRun, Incident } from './car/run.ts';
export { describeCar, observe } from './car/observe/index.ts';
export type { Beat, Cranking, Dash, Heard, Mood, Named, Observation, Smells, Smoke, Spot, Stain, Test } from './car/observe/index.ts';
export type { Noise, NoiseKind, Signals, Sync } from './car/signals.ts';
export type * from './car/types.ts';
