import type { Plane, Ray, Vector2, Vector3 } from 'three';
import type { Pointer, PointerMode } from '../pointer.ts';

/** One place the pointer went through. `t` is game time in seconds, `at` CSS pixels on the canvas. */
export interface Sample {
  readonly t: number;
  readonly at: Vector2;
  readonly ray: Ray;
}

/** Where and when the button went down. */
export interface Press extends Sample {
  readonly mode: PointerMode;
}

/** What every report has. */
export interface Report {
  readonly press: Press;
  /** Seconds since the press. */
  readonly t: number;
  /** Where the pointer is now, in CSS pixels, and its ray. */
  readonly at: Vector2;
  readonly ray: Ray;
  /** How fast the pointer moves, in pixels per second, over the last 60 ms. */
  readonly speed: number;
}

// ---- What to recognise, and what comes back ----------------------------------------------------

export interface ClickSpec {
  /** Pixels the hand may tremble. */
  slop?: number;
  /** Longest time between press and release, in seconds. */
  within?: number;
}

export interface HoldSpec {
  /** Seconds until it's done. Never more than one: nothing in this game is held for long. */
  seconds: number;
  slop?: number;
}
export interface HoldReport extends Report {
  /** 0 to 1. It ends by itself at 1. */
  readonly progress: number;
}

export interface PullSpec {
  /** The point that was grabbed. With it, the report also says where that point is in the world. */
  at?: Vector3;
  /** Which plane the grabbed point moves in. Default: through `at`, facing the eye. */
  plane?: Plane;
  /** A direction the thing can only move along, such as a plug out of its hole. Fills `along`. */
  axis?: Vector3;
  /** Only this way of the picture, y down, give or take half a quarter turn. Whoever goes another way means something else. */
  towards?: Vector2;
}
export interface PullReport extends Report {
  /** From the press to now, in pixels, y down. */
  readonly offset: Vector2;
  readonly distance: number;
  /** The direction as an angle: 0 to the right, a quarter turn is up. */
  readonly angle: number;
  /** Pixels per second, y down. This is what a flick at the end is judged by. */
  readonly velocity: Vector2;
  /** How far the grabbed point has moved in the world, in metres. Null without `at`. */
  readonly moved: Vector3 | null;
  /** Metres along `axis`, so that the grabbed point stays under the cursor. 0 without `axis`. */
  readonly along: number;
}

export interface TurnSpec {
  /** A point on the axis, and the axis itself. Where the axis points at you, positive is anticlockwise. */
  centre: Vector3;
  axis: Vector3;
  /** This close to the centre, in pixels, the angle means nothing and stands still. */
  dead?: number;
}
export interface TurnReport extends Report {
  /** Radians since the press, going on past a full turn. */
  readonly angle: number;
  /** Radians since the last report, and per second over the last 60 ms. */
  readonly delta: number;
  readonly rate: number;
  /** Metres between the hand and the axis: the length of the lever. */
  readonly radius: number;
}

export interface SweepSpec<T = unknown> {
  /** What is under a ray, or null. It's asked every few pixels, so a fast hand skips nothing. */
  pick(ray: Ray): T | null;
}
export interface SweepReport<T = unknown> extends Report {
  /** Everything so far, in the order it was first touched. */
  readonly over: readonly T[];
  /** What was first touched since the last report. */
  readonly entered: readonly T[];
  readonly current: T | null;
}

export interface RubSpec {
  /** Radius of what rubs, in pixels. */
  radius?: number;
}
export interface RubReport extends Report {
  /** Changes of direction. Round and round counts as well, twice for each round. */
  readonly strokes: number;
  /** Pixels rubbed in all, and since the last report. */
  readonly travel: number;
  readonly delta: number;
  /** Pixels² that were touched at least once. */
  readonly area: number;
  /** Everything the pointer went through since the last report, for painting. Starts where that ended. */
  readonly path: readonly Sample[];
}

export interface WrapSpec {
  /** Rounds after which it's done, if there's an end to it. */
  rounds?: number;
}
export interface WrapReport extends Report {
  /** Rounds, positive anticlockwise. They don't have to be around anything exact. */
  readonly rounds: number;
  readonly delta: number;
  /** Rounds per second over the last 60 ms. */
  readonly rate: number;
  /** Radius of the circles drawn, in pixels. */
  readonly radius: number;
}

export interface GestureTypes<T = unknown> {
  click: { spec: ClickSpec; report: Report };
  hold: { spec: HoldSpec; report: HoldReport };
  pull: { spec: PullSpec; report: PullReport };
  turn: { spec: TurnSpec; report: TurnReport };
  sweep: { spec: SweepSpec<T>; report: SweepReport<T> };
  rub: { spec: RubSpec; report: RubReport };
  wrap: { spec: WrapSpec; report: WrapReport };
}
export type GestureKind = keyof GestureTypes;

/** Follows one press. It never decides what others do; `Gestures` asks and compares. */
export interface Recogniser<R extends Report = Report> {
  /** Takes the next place. `false` means that this can't become the gesture any more. */
  add(sample: Sample): boolean;
  /** Called once a frame, also when nothing moves. `false` as above. */
  wait?(t: number): boolean;
  /** Whether there is something to show already, if nobody else wants the press. */
  readonly begun: boolean;
  /** Whether it can only be this. */
  readonly sure: boolean;
  /** Whether letting go now completes it. */
  readonly complete: boolean;
  /** Whether it is over even if the button stays down. */
  readonly over: boolean;
  /** Makes the report and starts a new "since the last report". */
  report(base: Report): R;
}

export type MakeRecogniser<K extends GestureKind> =
  (spec: GestureTypes[K]['spec'], press: Press, pointer: Pointer) => Recogniser<GestureTypes[K]['report']>;
