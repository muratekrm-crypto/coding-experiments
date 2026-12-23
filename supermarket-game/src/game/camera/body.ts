/**
 * The body under the camera: eyes at the height of a head, knees that bend, steps one hardly sees, and a dip when
 * something heavy leaves the hands. Never a shake, and nothing that turns the view: only its place moves.
 */
import type { Point } from '../../shared/grid';
import { street } from '../../data/index';
import { EYE_CROUCHED, EYE_STANDING } from '../../sim/systems/player';
import { SPEED } from '../move/walk';
import type { Steps } from '../move/steps';
import { follow, part, type Spring } from './spring';

/** Metres up and down, and to each side, at a walk. */
const RISE = 0.011;
const SWAY = 0.007;
/** How quickly the knees bend, and one gets used to walking and standing; per second. */
const KNEES = 19;
const KERBS = 24;
const SETTLES = 9;
/** Of the dip: the speed at its begin for something heavy, in metres per second, and its spring. */
const DIP = 0.42;
const DIP_RATE = 13;
/** The road lies lower than the pavement. */
const KERB = 0.12;

export interface CameraBody {
  /** Metres above the floor of what stands under the feet. */
  readonly height: number;
  /** Where the eyes are beside and above the feet. `right` is to the right of the view. */
  readonly offset: { right: number; up: number };
  /** `isSwaying` is false for those who have switched the movement of the head off. */
  frame(dt: number, at: Point, speed: number, steps: Steps, isCrouched: boolean, isSwaying: boolean): void;
  /** Something of this weight was put down: 1 is a full carton of tins. */
  dip(weight: number): void;
  /** At another place, without any movement. */
  jump(at: Point, isCrouched: boolean): void;
  /** True once nothing is seen of the steps. */
  readonly isStill: boolean;
}

export function createBody(): CameraBody {
  const eyes: Spring = { at: EYE_STANDING, speed: 0 };
  const ground: Spring = { at: 0, speed: 0 };
  const dip: Spring = { at: 0, speed: 0 };
  const offset = { right: 0, up: 0 };
  let sway = 0;

  return {
    get height() {
      return eyes.at + ground.at;
    },
    offset,
    get isStill() {
      return sway < 0.02;
    },
    frame(dt, at, speed, { share, count }, isCrouched, isSwaying) {
      follow(eyes, isCrouched ? EYE_CROUCHED : EYE_STANDING, KNEES, dt);
      follow(ground, groundUnder(at), KERBS, dt);
      follow(dip, 0, DIP_RATE, dt);
      sway += (Math.min(1.5, speed / SPEED.walk) - sway) * part(SETTLES, dt);
      if (!isSwaying) {
        [offset.right, offset.up] = [0, 0];
        return;
      }
      // Lowest when a foot comes down, and over the foot one stands on in between.
      offset.up = dip.at - RISE * sway * Math.cos(share * Math.PI * 2);
      offset.right = SWAY * sway * Math.sin(share * Math.PI) * (count % 2 === 0 ? -1 : 1);
    },
    dip(weight) {
      dip.speed -= DIP * Math.min(1.2, weight);
    },
    jump(at, isCrouched) {
      [eyes.at, eyes.speed] = [isCrouched ? EYE_CROUCHED : EYE_STANDING, 0];
      [ground.at, ground.speed] = [groundUnder(at), 0];
      [dip.at, dip.speed, sway, offset.right, offset.up] = [0, 0, 0, 0, 0];
    },
  };
}

function groundUnder({ x, z }: Point): number {
  const { cobbles, sideStreet } = street;
  const isInSideStreet = x > sideStreet[0] && x < sideStreet[1] && z < cobbles[0];
  return isInSideStreet || (z > cobbles[0] && z < cobbles[1]) ? -KERB : 0;
}
