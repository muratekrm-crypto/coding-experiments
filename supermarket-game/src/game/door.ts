/**
 * The shop door and the player: it opens by itself in front of whoever walks up to it, in time, so that nobody has to
 * wait for it or walks through its leaf. The leaf that is seen, the bell and what is heard all follow one angle here.
 * Other people open the same door in the simulation; the wider of the two counts.
 */
import type { Ctx } from '../app';
import { doorSounds } from '../audio/map/doors';
import type { Point } from '../shared/grid';
import { partly } from './player';

const DOOR = 'shop_door';
const MIDDLE = { x: 6.5, z: 0.25 };
/** Half the width in which one walks up to it, and metres before it from inside and outside. The leaf swings inwards. */
const WIDE = 0.95;
const BEFORE = { inside: 2.3, outside: 1.7 };
/** It stays open as long as one stands in its way. */
const IN_THE_WAY = 1.15;
/**
 * Seconds of walking before one reaches it. Whoever looks at the sign may want to turn that, and it must not swing away from
 * their hand: then the door waits longer, and hurries if they want to go out after all.
 */
const SOON = 0.95;
const AT_SIGN = { soon: 0.5, opens: 0.26, inTheWay: 0.8 } as const;
/** Seconds to open, until it begins to close, and to close. */
const OPENS = 0.42;
const WAITS = 0.45;
const CLOSES = 0.8;
/** Radians. */
const OPEN = 1.52;
/** At this part of its way the leaf meets the bell. */
const RINGS = 0.18;

export interface ShopDoor {
  reset(): void;
  frame(ctx: Ctx, dt: number, alpha: number, at: Point, speed: { x: number; z: number }): void;
  /** After every tick. */
  tick(ctx: Ctx): void;
  /** 0 to 1. */
  readonly open: number;
  /** Radians the leaf stands open. */
  readonly angle: number;
}

const angleOf = (open: number) => OPEN * open * open * (3 - 2 * open);

export function createShopDoor(): ShopDoor {
  /** For the player alone. */
  let mine = 0;
  let left = 0;
  let isOpening = false;
  let hasRung = false;
  /** For the others: at the last tick and the one before. */
  let [before, now] = [0, 0];
  let shown = -1;
  /** How far it swings, and the seconds on its clock. */
  let bell = 0;
  let swing = 0;

  const othersOpen = ({ sim }: Ctx) => sim.state.walking.doors[DOOR]?.open ?? 0;

  function wants({ x, z }: Point, speed: { x: number; z: number }, isAtSign: boolean): boolean {
    const [aside, far] = [Math.abs(x - MIDDLE.x), z - MIDDLE.z];
    if (aside > WIDE || far > BEFORE.outside || far < -BEFORE.inside) return false;
    if (Math.abs(far) < (far >= 0 ? 0.5 : isAtSign && mine === 0 ? AT_SIGN.inTheWay : IN_THE_WAY)) return mine > 0 || Math.abs(far) < 0.75;
    const towards = -Math.sign(far) * speed.z;
    return towards > 0.4 && Math.abs(far) / towards < (isAtSign && far < 0 ? AT_SIGN.soon : SOON);
  }

  return {
    get open() {
      return Math.max(0, shown);
    },
    get angle() {
      return angleOf(Math.max(0, shown));
    },
    reset() {
      [mine, left, isOpening, hasRung, before, now, shown, bell] = [0, 0, false, false, 0, 0, -1, 0];
    },
    tick(ctx) {
      [before, now] = [now, othersOpen(ctx)];
    },
    frame(ctx, dt, alpha, at, speed) {
      const { view, audio } = partly(ctx);
      const isAtSign = ctx.player.aim?.target.kind === 'sign';
      const isWanted = wants(at, speed, isAtSign);
      const others = before + (now - before) * alpha;
      const say = (what: 'opens' | 'rings' | 'shuts') => {
        for (const { sound, ...options } of doorSounds(DOOR, what, at.z > MIDDLE.z ? 'in' : 'out')) audio?.play(sound, options, 'the player at the door');
      };
      if (isWanted && !isOpening) {
        isOpening = true;
        if (mine === 0 && others === 0) say('opens');
        audio?.door(DOOR, true);
      }
      if (isWanted) left = WAITS;
      else left = Math.max(0, left - dt);
      if (isOpening && !isWanted && left === 0) isOpening = false;
      const from = mine;
      mine = isOpening ? Math.min(1, mine + dt / (isAtSign ? AT_SIGN.opens : OPENS)) : Math.max(0, mine - dt / CLOSES);
      if (mine >= RINGS && !hasRung && isOpening) {
        hasRung = true;
        if (others === 0) say('rings');
        bell = 1;
      }
      if (mine === 0 && from > 0) {
        hasRung = false;
        if (others === 0) say('shuts');
        audio?.door(DOOR, others > 0.3);
      }
      if (others > RINGS && before < RINGS) bell = Math.max(bell, 0.9);

      const open = Math.max(mine, others);
      if (open === shown && bell === 0) return;
      shown = open;
      const solid = view?.doors.get(DOOR);
      solid?.move('door', angleOf(open));
      bell = bell < 0.02 ? 0 : bell * Math.exp(-2.4 * dt);
      swing += dt;
      solid?.move('bell', bell === 0 ? 0 : 0.24 * bell * Math.sin(swing * 21));
    },
  };
}
