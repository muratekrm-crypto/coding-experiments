/**
 * What follows from the hour of the day: where the sun stands, sky, exposure, the lit windows across the street, and the
 * light in the rooms as long as nobody works it out better.
 */
import { Vector3 } from 'three';
import { CEILING, rooms } from '../data/index';
import type { RoomId } from '../data/types';
import type { House } from './building/house';
import type { Engine } from './engine';
import type { Box } from './environment';
import type { Lamp } from './lamps';
import { createHours, emptyHour, type HourNow } from './look/hours';
import type { Look } from './look/look';
import { createPlainLight, outsideLight, roomAt, type PlainLight } from './plainlight';
import type { ShownVolume } from './volume';

export interface Daylight {
  /** This moment. */
  readonly now: HourNow;
  /** Any other hour of the day in the present look. */
  at(hour: number, target: HourNow): HourNow;
  setLook(look: Look): void;
  /** Other rooms, or other walls: the light begins anew. */
  enter(house: House): void;
  /** Once per picture, when the camera stands. `isOther` says that lamps are not as they were. */
  follow(hour: number, lamps: readonly Lamp[], isOther: boolean, dt: number): void;
  /** Another world. */
  reset(): void;
}

/** Share of the default light that is worked out anew in every picture while the clock runs. */
const SHARE = 0.03;
/** Hours. After a longer way everything is worked out at once. */
const JUMP = 0.15;
/** Hours after which polished things look around once more. */
const GLANCE = 0.12;
const STREET: Box = { min: [-12, -0.12, 0.5], max: [30, 9, 12] };
/** A white surface usually shows this much after the exposure of the hour. */
const USUAL = [0.6, 0.95] as const;
/** Seconds in which eyes get used to a room, and metres after which they are somewhere else and need not wait. */
const MOMENT = 0.5;
const LEAP = 1.5;

/**
 * Eyes get used to a room, and so does the picture: where a white surface would show `white`, everything is multiplied
 * with this. A bright room is toned down by most of the difference, a dim one is lifted a little but stays dim.
 */
export function usedTo(white: number): number {
  const [least, most] = USUAL;
  if (white > most) return (most / white) ** 0.75;
  return white < least ? (least / Math.max(0.05, white)) ** 0.35 : 1;
}

export function createDaylight(engine: Engine, volume: ShownVolume, look: Look): Daylight {
  const now = emptyHour();
  const { eye, environment, sun, sky, finish, materials: { uniforms } } = engine;
  let hours = createHours(look.hours);
  let house: House | null = null;
  let plain: PlainLight | null = null;
  let litAt = -1;
  let mirroredAt = -1;
  /** Where the eye is: a room of ours, or the street. */
  let place: RoomId | 'street' | null = null;
  let used = 1;
  const usedAt = new Vector3(Infinity, 0, 0);
  const ahead = new Vector3();

  /** How the eye takes the light where it is and a step ahead of it. */
  function getUsedTo(indoors: number, dt: number): number {
    const { x, y, z } = eye.position;
    eye.getWorldDirection(ahead).multiplyScalar(LEAP);
    const next = usedTo(indoors * Math.sqrt(volume.luminanceAt(x, y, z) * volume.luminanceAt(x + ahead.x, y, z + ahead.z)));
    const isElsewhere = dt === 0 || usedAt.distanceTo(eye.position) > LEAP;
    usedAt.copy(eye.position);
    used = isElsewhere ? next : used + (next - used) * (1 - Math.exp(-dt / MOMENT));
    return used;
  }

  function light(hour: number, lamps: readonly Lamp[], isOther: boolean): void {
    if (!volume.isPlain || !plain || (!isOther && hour === litAt)) return;
    const isJump = isOther || Math.abs(hour - litAt) > JUMP;
    plain.solve(now, lamps, isJump ? 1 : SHARE);
    volume.touch();
    litAt = hour;
  }

  /** Polished things mirror the room the player is in, or the street. */
  function lookAround(ours: House['rooms']): void {
    const { x, z } = eye.position;
    const here = roomAt(ours, x, z) ?? (z > 0.5 ? 'street' : place);
    if (here === place || !here) return;
    place = here;
    if (here === 'street') {
      environment.enter({ ...STREET }, [Math.min(24, Math.max(-6, x)), 1.7, 4]);
      return;
    }
    const spec = rooms.get(here);
    // Above all shelves, or one that stands in the middle would hide the room.
    const middle = [(spec.x[0] + spec.x[1]) / 2, 2.4, (spec.z[0] + spec.z[1]) / 2] as const;
    environment.enter({ min: [spec.x[0], 0, spec.z[0]], max: [spec.x[1], CEILING, spec.z[1]] }, middle);
  }

  return {
    now,
    at: (hour, target) => hours(hour, target),
    setLook(next) {
      hours = createHours(next.hours);
      litAt = -1;
    },
    enter(next) {
      house = next;
      place = null;
      litAt = -1;
      if (!volume.isPlain) return;
      plain = createPlainLight(house);
      volume.show(plain.volume);
    },
    follow(hour, lamps, isOther, dt) {
      hours(hour, now);
      sun.aim(now.sunward);
      uniforms.uSunColour.value.copy(now.sun);
      uniforms.uZenith.value.copy(now.zenith);
      uniforms.uHorizon.value.copy(now.horizon);
      outsideLight(now, uniforms.uOutside.value);
      sky.stars.value = now.stars;
      light(hour, lamps, isOther);
      if (isOther || Math.abs(hour - mirroredAt) > GLANCE) {
        mirroredAt = hour;
        environment.touch();
      }
      if (house) lookAround(house.rooms);
      const outdoors = Math.min(1, Math.max(0, (eye.position.z + 0.4) / 1.4));
      finish.uniforms.uExposure.value = now.indoors * getUsedTo(now.indoors, dt) * (1 - outdoors) + now.outdoors * outdoors;
      finish.uniforms.uTime.value = uniforms.uTime.value;
    },
    reset() {
      litAt = -1;
      mirroredAt = -1;
    },
  };
}
