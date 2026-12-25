/**
 * The shop door and the player: it opens by itself in front of whoever walks up to it, in time, so that nobody has to
 * wait for it or walks through its leaf. The leaf that is seen, the bell and what is heard all follow one angle here.
 * Other people open the same door in the simulation; the wider of the two counts.
 *
 * On a morning with cartons on the pavement whoever goes through it pushes a wedge under it, and it stays open until
 * everything is in, the sign is turned or the evening comes. The simulation knows nothing of that.
 */
import type { Ctx } from '../app';
import { doorSounds } from '../audio/map/doors';
import type { Point } from '../shared/grid';
import type { Solid, Solids } from '../render/solids/solids';
import type { View } from '../render/view';
import { secondsTo } from '../render/hands/timing';
import { partly, type Partly } from './player';
import { HANGS } from './things/sign';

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

/** Seconds in which it is shut by hand, for the sign: softer than it falls. The hand is at the sign when the leaf comes to rest. */
const PUSHED = 0.55;
const GRIPS = secondsTo('flip', 'grips');
/** Metres from the door at which its leaf would brush whoever stands there, or shut them out. They step back so far. */
const ROOM = { inside: 1.05, outside: 0.75 };

/**
 * Under the open leaf near its free edge, just behind the mat, its thin end where the gap below the leaf becomes too low for
 * it; and beside the frame on the other side, so that it never goes through the leaf. Seconds from one to the other.
 */
const WEDGE = { under: { x: 6.117, z: -0.74, heading: 0 }, away: { x: 7.21, z: -0.055, heading: -0.5 }, slides: 0.28 } as const;

export interface ShopDoor {
  /** The leaf is shut first, softly, and then this is done: at once if it is shut already, or somebody else is in the door. */
  shutFor(ctx: Ctx, then: () => void): void;
  /** `then` is being done right now. */
  readonly isTurning: boolean;
  /** The wedge is under it. */
  readonly isWedged: boolean;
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

  let isWedged = false;
  /** Cartons of a delivery stand outside. */
  let isAwaited = false;
  let wedge: Solid | null = null;
  /** 0 to 1: how far it is under the leaf. Less than 0: not put anywhere yet. */
  let under = -1;
  /** What is done once the leaf is shut. */
  let after: (() => void) | null = null;
  /** It was shut by hand: it opens again for whoever walks up to it, and not for whoever only stands there. */
  let isKept = false;
  let isTurning = false;

  const isDelivery = ({ clock, shop }: Ctx['sim']['state']) => clock.phase === 'morning' && Object.values(shop.cartons).some(({ at }) => at.where === 'pavement');

  const othersOpen = ({ sim }: Ctx) => sim.state.walking.doors[DOOR]?.open ?? 0;

  function wants({ x, z }: Point, speed: { x: number; z: number }, isAtSign: boolean): boolean {
    const [aside, far] = [Math.abs(x - MIDDLE.x), z - MIDDLE.z];
    if (aside > WIDE || far > BEFORE.outside || far < -BEFORE.inside) return false;
    if (!isKept && Math.abs(far) < (far >= 0 ? 0.5 : isAtSign && mine === 0 ? AT_SIGN.inTheWay : IN_THE_WAY)) return mine > 0 || Math.abs(far) < 0.75;
    const towards = -Math.sign(far) * speed.z;
    return towards > 0.4 && Math.abs(far) / towards < (isAtSign && far < 0 ? AT_SIGN.soon : SOON);
  }

  /** Where the wedge lies: kicked across the mat, it slows down only under the leaf. */
  function showWedge(view: Partly['view'], dt: number): void {
    const goal = isWedged ? 1 : 0;
    const solids = (view as Partial<View> | undefined)?.solids as Partial<Solids> | undefined;
    if (under === goal || !view || !solids?.has?.('door_wedge')) return;
    wedge ??= view.solids.add('door_wedge', { ...WEDGE.away });
    if (under < 0) under = 0;
    else under = goal > under ? Math.min(1, under + dt / WEDGE.slides) : Math.max(0, under - dt / WEDGE.slides);
    const { under: to, away: from } = WEDGE;
    const way = isWedged ? 1 - (1 - under) ** 2 : under * under;
    wedge.moveTo({ x: from.x + (to.x - from.x) * way, y: 0.03 * Math.sin(Math.PI * way), z: from.z + (to.z - from.z) * way, heading: from.heading + (to.heading - from.heading) * way });
  }

  return {
    shutFor(ctx, then) {
      if (after) return;
      if (mine === 0 || before > 0 || now > 0) return then();
      const { player } = ctx;
      const { x, z: from } = player.pose;
      const isInWay = Math.abs(x - MIDDLE.x) < WIDE && from > MIDDLE.z - ROOM.inside && from < MIDDLE.z + ROOM.outside;
      const z = isInWay ? MIDDLE.z + (from > MIDDLE.z ? ROOM.outside : -ROOM.inside) : from;
      if (isInWay) player.glideTo({ x, z }, PUSHED - GRIPS);
      // The sign goes along with the leaf, and the eyes with the sign.
      player.lookTo(Math.atan2(HANGS.x - x, HANGS.z - z), Math.atan2(HANGS.y - player.eye.y, Math.hypot(HANGS.x - x, HANGS.z - z)), PUSHED - GRIPS);
      after = then;
    },
    get isTurning() {
      return isTurning;
    },
    get isWedged() {
      return isWedged;
    },
    get open() {
      return Math.max(0, shown);
    },
    get angle() {
      return angleOf(Math.max(0, shown));
    },
    reset() {
      [mine, left, isOpening, hasRung, before, now, shown, bell] = [0, 0, false, false, 0, 0, -1, 0];
      [isWedged, isAwaited, under, after, isKept, isTurning] = [false, false, -1, null, false, false];
    },
    tick(ctx) {
      [before, now] = [now, othersOpen(ctx)];
      isAwaited = isDelivery(ctx.sim.state);
      // Nobody in the simulation holds this door open, and one hears the street through it all the same.
      if (isWedged) partly(ctx).audio?.door(DOOR, true);
    },
    frame(ctx, dt, alpha, at, speed) {
      const { view, audio } = partly(ctx);
      const isAtSign = ctx.player.aim?.target.kind === 'sign';
      const comes = wants(at, speed, isAtSign);
      const far = at.z - MIDDLE.z;
      if (comes || Math.abs(far) > IN_THE_WAY || Math.abs(at.x - MIDDLE.x) > WIDE) isKept = false;
      const others = before + (now - before) * alpha;
      const say = (what: 'opens' | 'rings' | 'shuts' | 'wedged' | 'freed') => {
        for (const { sound, ...options } of doorSounds(DOOR, what, far > 0 ? 'in' : 'out')) audio?.play(sound, options, 'the player at the door');
      };
      // The foot that steps over the sill pushes it under the leaf, and away again when all of it is in.
      if (!isWedged && isAwaited && mine === 1 && Math.abs(far) < 0.45 && Math.abs(at.x - MIDDLE.x) < WIDE) {
        isWedged = true;
        say('wedged');
      } else if (isWedged && (after || !isAwaited) && (after || (far < 0 && !comes) || ctx.sim.state.clock.phase !== 'morning')) {
        isWedged = false;
        say('freed');
      }
      const isWanted = !after && (comes || isWedged);
      if (isWanted && !isOpening) {
        isOpening = true;
        if (mine === 0 && others === 0) say('opens');
        audio?.door(DOOR, true);
      }
      if (after) left = 0;
      else if (isWanted) left = WAITS;
      else left = Math.max(0, left - dt);
      if (isOpening && !isWanted && left === 0) isOpening = false;
      const from = mine;
      mine = isOpening ? Math.min(1, mine + dt / (isAtSign ? AT_SIGN.opens : OPENS)) : Math.max(0, mine - dt / (after || isKept ? PUSHED : CLOSES));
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
      if (after && (mine * PUSHED <= GRIPS || others > 0)) {
        const then = after;
        // The leaf goes the rest of its way under the hand that is on its way to the sign.
        [after, isKept, isTurning] = [null, true, true];
        then();
        isTurning = false;
      }
      showWedge(view, dt);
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
