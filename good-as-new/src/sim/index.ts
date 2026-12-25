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
import { days } from './day/module.ts';
import type { DayCommand, DayContent, DayEvent, DaysState } from './day/types.ts';
import { drive as driving } from './drive/module.ts';
import type { DriveCommand, DriveEvent, DriveState } from './drive/module.ts';
import { resume, start } from './game.ts';
import type { AnyModule, Base, Game as AnyGame } from './game.ts';
import type { JobCommand, JobEvent, JobState } from './job/inside.ts';
import { job } from './job/module.ts';
import type { Prices } from './job/types.ts';
import { people } from './people/module.ts';
import type { PeopleCommand, PeopleEvent } from './people/module.ts';
import type { PeopleContent, PeopleState } from './people/types.ts';
import { trade } from './trade/module.ts';
import type { TradeCommand, TradeContent, TradeEvent, TradeState } from './trade/types.ts';

/** They tick and hear in this order. */
const MODULES: readonly AnyModule[] = [clock, cars, job, people, driving, days, trade];

export interface GameState extends Base, ClockState, CarsState, JobState, PeopleState, DriveState, DaysState, TradeState {}
export type Command = ClockCommand | CarCommand | JobCommand | PeopleCommand | DriveCommand | DayCommand | TradeCommand;
export type GameEvent = ClockEvent | CarEvent | JobEvent | PeopleEvent | DriveEvent | DayEvent | TradeEvent;
/** Without people it is a game about cars alone, which is all that most tests and benches need. Without a plan nobody begins a day, and without a trade every part is simply there. */
export type Content = CarContent & Partial<PeopleContent & { prices: Prices } & DayContent & TradeContent>;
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
export { poseOf } from './car/lane.ts';
export type { Pose } from './car/lane.ts';
export { fork, runFor, stays } from './car/run.ts';
export type { CarRun, Incident } from './car/run.ts';
export { describeCar, observe } from './car/observe/index.ts';
export type { Beat, Cranking, Dash, Heard, Lying, Mood, Named, Observation, Smells, Smoke, Spot, Stain, Test } from './car/observe/index.ts';
export type { Stop, Stopped } from './car/observe/stops.ts';
export type { Noise, NoiseKind, Signals, Sync } from './car/signals.ts';
export type * from './car/types.ts';
export { dateOf, nextOf, skyOf, today } from './day/calendar.ts';
export type * from './day/types.ts';
export type { Drive } from './drive/module.ts';
export { drivePace } from './drive/pace.ts';
export { ask as askOf, setOut } from './drive/trip.ts';
export { notFound } from './job/hand.ts';
export type { Amends, Hands, JobEvent } from './job/inside.ts';
export { round } from './job/shake.ts';
export type { Move, Shake } from './job/shake.ts';
export type { Claim, Due, Finding, Gap, Job as Visit, Outcome as Ending, PartPrice, Prices, Via } from './job/types.ts';
export { fairPrice } from './job/worth.ts';
export { LINES } from './people/lines.ts';
export type { Action, Facts, How, Impression, LineId, Said, Sentence } from './people/lines.ts';
export { lasts, needFor, needOf } from './people/needs.ts';
export type { Needed } from './people/needs.ts';
export { notes } from './people/notes.ts';
export type { Row } from './people/notes.ts';
export type { Rhythm, Sign as Notice, SignKind, Smell, When } from './people/notice.ts';
export { comes, regard, street, trust } from './people/opinion.ts';
export type { Signs, Trust } from './people/opinion.ts';
export type * from './people/types.ts';
export { finds as findsOn, HOWS, judged, speaks, storyOf, tryOn, waysTo } from './trade/feel.ts';
export type { How as Trying } from './trade/types.ts';
export type * from './trade/types.ts';
