/**
 * What the cast asks of the place it plays in. There are two: the shop itself (`live.ts`), and one
 * without a picture, for tests (`tests/cast/bare.ts`). Whatever isn't here is `null`, and whoever wanted
 * something with it does without.
 */
import type { Matrix4, Vector3 } from 'three';
import type { PersonId } from '../../../sim/index.ts';
import type { Seat } from '../../people/puppet-moves.ts';
import type { Ways } from '../../people/walk.ts';

/** A car as somebody on foot sees it. */
export interface Wheels {
  readonly id: string;
  /** From the metres of the car to those of the world, as it stands or rolls now. */
  readonly at: Matrix4;
  /** It is on its way: whoever sits in it goes along, and nobody gets out. */
  readonly rolls: boolean;
  /** Whether it stands between the posts. */
  readonly bay: boolean;
}

export interface Room {
  /** The same as this one sees it: "the car" is the one they have come with. */
  for(who: PersonId): Room;
  readonly ways: Ways;
  /** The eyes of whoever plays, and the way they look, flat. */
  readonly you: Vector3;
  readonly ahead: Vector3;
  /** Where you want to go just now, metres a second, whether somebody is in the way or not. */
  readonly stride: Vector3;
  /** Something that stands or hangs here, by its name. */
  where(name: string): Vector3 | null;
  seat(name: string): Seat | null;
  /** Theirs if it is here, or else the one in the bay. */
  car(who: PersonId): Wheels | null;
  /** Whether a car drives over that place on its next so many metres, or is about to. Whose own it is knows when it will. */
  crossed(who: PersonId, place: Vector3, soon?: number): boolean;
  /** Whether one that is driving does. */
  rolls(who: PersonId, place: Vector3, soon: number): boolean;
  /** Where every car is that is on its way just now, whoever it belongs to. */
  rolling(): readonly Matrix4[];
  /** Whether you could see somebody who stands there. */
  sees(place: Vector3): boolean;
  /** Somebody has done something to the world: opened a door, knocked on tin. */
  tell(who: PersonId, what: string, much: number, at: Vector3): void;
}
