/**
 * Eyes, head and shoulders on their way to what somebody looks at. The eyes go first and at once; after a short moment the
 * head follows and the eyes come back to the middle; then, if it is far to the side, the shoulders. No three.js here.
 */
import { turnBetween } from '../../shared/heading';

/** A direction, seen from the eyes: radians, `yaw` like a heading in the room, `pitch` positive upwards. */
export interface Aim {
  yaw: number;
  pitch: number;
}

/** So far eyes turn in the head, and the head on the body, shoulders included. */
const EYES = { yaw: 0.62, up: 0.35, down: 0.5 };
const HEAD = { yaw: 1.2, up: 0.6, down: 0.85 };
/** Beyond this angle to the side one would have to turn round, and looks ahead instead. */
const BEHIND = 2.1;
/** A new aim that is so far from the old one makes the eyes jump; less, and they simply go along. */
const JUMP = 0.16;

interface Spring {
  at: number;
  speed: number;
}

export class Attention {
  /** The head in the room and against the horizon. */
  private readonly yaw: Spring = { at: 0, speed: 0 };
  private readonly pitch: Spring = { at: 0, speed: 0 };
  /** The shoulders, against the body. */
  private readonly turn: Spring = { at: 0, speed: 0 };
  /** What the head goes to. It hears of a new aim later than the eyes. */
  private goalYaw = 0;
  private goalPitch = 0;
  private wait = 0;
  private lastYaw = 0;
  private lastPitch = 0;
  private lastKey = '';
  /** Radians in the head: to its left, and up. */
  eyeYaw = 0;
  eyePitch = 0;
  /** Radians against the body: what head and shoulders do. */
  headYaw = 0;
  headPitch = 0;
  chestYaw = 0;
  /** How far the last jump of the eyes was, for as long as nobody has taken it. */
  jumped = 0;

  reset(heading: number): void {
    this.yaw.at = this.goalYaw = this.lastYaw = heading;
    this.yaw.speed = this.pitch.at = this.pitch.speed = this.turn.at = this.turn.speed = 0;
    this.goalPitch = this.lastPitch = this.wait = this.eyeYaw = this.eyePitch = this.headYaw = this.headPitch = this.chestYaw = this.jumped = 0;
    this.lastKey = '';
  }

  /**
   * One picture further. `heading` is where the body points; `key` names what is looked at: with a new name the eyes jump
   * there. `pause` is the time between eyes and head, `keen` how much of the way the head goes, `haste` 1 for a quick look.
   * `head` is where the face goes if that is not where the eyes are: whoever counts out money still faces the other one.
   */
  update(dt: number, heading: number, aim: Readonly<Aim>, key: string, pause: number, keen: number, haste = 0.6, head: Readonly<Aim> = aim): void {
    let { yaw, pitch } = aim;
    let aside = turnBetween(heading, yaw);
    if (Math.abs(aside) > BEHIND) {
      aside = 0;
      yaw = heading;
      pitch = -0.08;
    }
    const way = Math.abs(turnBetween(this.lastYaw, yaw)) + Math.abs(pitch - this.lastPitch);
    if (key !== this.lastKey && way > JUMP) {
      this.wait = pause;
      this.jumped = way;
    }
    this.lastKey = key;
    this.lastYaw = yaw;
    this.lastPitch = pitch;

    this.wait -= dt;
    if (this.wait <= 0) {
      // The last part is left to the eyes, in small looks nearly all of it.
      const faces = head === aim ? aside : turnBetween(heading, head.yaw);
      const wanted = Math.max(-HEAD.yaw, Math.min(HEAD.yaw, faces));
      const small = Math.min(1, Math.abs(wanted) / 0.25);
      this.goalYaw = heading + wanted * keen * (0.6 + 0.35 * small);
      this.goalPitch = Math.max(-HEAD.down, Math.min(HEAD.up, (head === aim ? pitch : head.pitch) * 0.8));
    }
    // Never further from the body than the neck lets it, however fast that turns.
    const quick = 8 + 5 * haste;
    follow(this.yaw, this.yaw.at + turnBetween(this.yaw.at, this.goalYaw), quick, 0.86, dt);
    follow(this.pitch, this.goalPitch, quick, 0.95, dt);
    const free = turnBetween(heading, this.yaw.at);
    const held = Math.max(-HEAD.yaw, Math.min(HEAD.yaw, free));
    if (held !== free) {
      this.yaw.at = heading + held;
      this.yaw.speed *= 0.5;
    }
    this.headYaw = held;
    this.headPitch = this.pitch.at;

    const past = Math.sign(held) * Math.max(0, Math.abs(held) - 0.18);
    follow(this.turn, past * 0.45, 6, 1, dt);
    this.chestYaw = this.turn.at;

    const eyesYaw = Math.max(-EYES.yaw, Math.min(EYES.yaw, aside - held));
    const eyesPitch = Math.max(-EYES.down, Math.min(EYES.up, pitch - this.pitch.at));
    const much = 1 - Math.exp(-dt / 0.022);
    this.eyeYaw += (eyesYaw - this.eyeYaw) * much;
    this.eyePitch += (eyesPitch - this.eyePitch) * much;
  }
}

/** A spring that goes to `to`: `quick` in radians per second, `firm` 1 without swinging over. */
export function follow(spring: Spring, to: number, quick: number, firm: number, dt: number): void {
  const parts = Math.max(1, Math.ceil(dt / 0.02));
  const each = dt / parts;
  for (let k = 0; k < parts; k++) {
    spring.speed += ((to - spring.at) * quick * quick - spring.speed * 2 * firm * quick) * each;
    spring.at += spring.speed * each;
  }
}
