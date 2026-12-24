/**
 * Where the head of the player is while they serve: a little back from the counter, so that belt, glass, tray and customer
 * are in the picture together, and over towards the drawer for as long as one looks at that. When there is change to be
 * counted the look goes there by itself, unless the mouse is on its way somewhere else: whoever moves it always has it.
 * From somebody tall one stands back a little, or their face would be over the edge of the picture.
 */
import type { Ctx } from '../../app';
import { headingOfTurn, turnBetween } from '../../shared/heading';
import type { Piece } from '../../sim/state/shop';
import { standAt } from '../../sim/state/tills';

/** `keys`: a price is typed. */
export type Work = 'goods' | 'scale' | 'keys' | 'money';

export interface Seat {
  /** The height of the eyes of everybody who stands opposite. */
  face(eyes: readonly number[]): void;
  /** Up to the counter and into place. */
  sit(counter: Piece): void;
  /** The work is over there now. */
  turnTo(work: Work): void;
  /** Once per picture; without a counter the head goes back over the feet. */
  frame(dt: number, counter: Piece | null): void;
}

/** Seconds: from E until everything is in its place, and a turn between two kinds of work. */
const SITS = 0.33;
const TURNS = 0.3;
/** How far the feet may be from their post for the head to lean, and where that ends. */
const NEAR = { from: 0.25, to: 0.6 };
/** Metres the head goes to the left, back from the counter and up: as a rule, over to the drawer, and over to the scale. */
const LEANS = { usual: { left: 0, back: 0.17, up: 0.06 }, drawer: { left: 0.36, back: 0.02, up: -0.03 }, scale: { left: -0.2, back: 0.22, up: 0.08 } };
/** The same on top of that, and radians less far down, before somebody as tall as can be; and the heights of eyes between which that begins and is all there. */
const BEFORE_TALL = { usual: { left: 0, back: 0.06, up: 0.03 }, drawer: { left: 0, back: 0.2, up: 0.09 }, scale: { left: 0, back: 0.04, up: 0.02 }, down: 0.05 };
const TALL = { from: 1.5, to: 1.74 };
/** Radians to the left between which one leans over to the drawer. */
const OVER = { from: 0.1, to: 0.28 };
/** Radians to the left of straight ahead, and below the horizon: always with the face opposite, and with everything one needs for it. */
const VIEWS: Readonly<Record<Work, { left: number; down: number }>> = {
  goods: { left: 0.02, down: 0.46 }, scale: { left: -0.06, down: 0.48 }, keys: { left: 0.18, down: 0.4 }, money: { left: 0.28, down: 0.43 },
};
/** Seconds without the mouse until the head may turn by itself, and how far down one looks who is at work and not in a talk. */
const RESTS = 0.2;
const AT_WORK = -0.2;
/** Radians from where the head was put within which nobody has moved it. */
const SAME = 0.02;

type Spot = Readonly<Record<'left' | 'back' | 'up', number>>;
const soft = (part: number) => part * part * (3 - 2 * part);
const within = (value: number, from: number, to: number) => Math.min(1, Math.max(0, (value - from) / (to - from)));

export function createSeat(ctx: Ctx): Seat {
  /** Radians: where the front of the counter looks, towards the customers. */
  const headingOf = ({ rot }: Piece) => headingOfTurn(rot);
  let now: Piece | null = null;
  let work: Work = 'goods';
  /** Seconds for which the head still turns to the work by itself. The body goes along from the first of them. */
  let turning = 0;
  /** 0 to 1, each on its way: leaning at all, over to the drawer, over to the scale. */
  let share = 0;
  let over = 0;
  let across = 0;
  let upwards = 0;
  /** 0 to 1: how tall whoever is opposite is. */
  let tall = 0;
  /** Where the head was put last. */
  const put = { heading: 0, pitch: 0 };

  function look(counter: Piece, at: Work, seconds: number): void {
    const { left, down } = VIEWS[at];
    Object.assign(put, { heading: headingOf(counter) + left, pitch: tall * BEFORE_TALL.down - down });
    ctx.player.lookTo(put.heading, put.pitch, ctx.settings.get('lessMotion') ? 0 : seconds);
  }

  return {
    face(eyes) {
      const before = tall;
      if (eyes.length > 0) tall = within(Math.max(...eyes), TALL.from, TALL.to);
      const { heading, pitch } = ctx.player.pose;
      if (now && tall !== before && Math.abs(turnBetween(put.heading, heading)) + Math.abs(pitch - put.pitch) < SAME) look(now, work, TURNS);
    },
    sit(counter) {
      now = counter;
      work = 'goods';
      ctx.player.glideTo(standAt(counter, 'operator'), SITS);
      look(counter, 'goods', SITS);
    },
    turnTo(next) {
      const { pose, stillFor } = ctx.player;
      work = next;
      if (!now || stillFor < RESTS || pose.pitch > AT_WORK || Math.abs(turnBetween(headingOf(now), pose.heading)) > 1.1) return;
      look(now, next, TURNS);
      turning = TURNS;
    },
    frame(dt, counter) {
      if (counter) now = counter;
      if (!now || (!counter && share <= 0)) return;
      const post = standAt(now, 'operator');
      const { pose, isDown } = ctx.player;
      const isWalking = isDown('walk_ahead') || isDown('walk_back') || isDown('walk_left') || isDown('walk_right');
      const wanted = !counter || isWalking || pose.crouched ? 0 : 1 - within(Math.hypot(pose.x - post.x, pose.z - post.z), NEAR.from, NEAR.to);
      const front = headingOf(now);
      const seen = pose.pitch < AT_WORK ? within(turnBetween(front, pose.heading), OVER.from, OVER.to) : 0;
      const drawn = (turning -= dt) > 0 ? Number(work === 'money') : seen;
      const step = ctx.settings.get('lessMotion') ? 1 : dt / SITS;
      const nearer = (from: number, to: number) => from + Math.min(step, Math.max(-step, to - from));
      share = nearer(share, wanted);
      over = nearer(over, drawn);
      across = nearer(across, work === 'scale' && counter ? 1 - drawn : 0);
      upwards = nearer(upwards, tall);
      const [part, toDrawer, toScale] = [soft(share), soft(over), soft(across)];
      const sum = ({ usual, drawer, scale }: Record<'usual' | 'drawer' | 'scale', Spot>, way: keyof Spot) =>
        usual[way] + (drawer[way] - usual[way]) * toDrawer + (scale[way] - usual[way]) * toScale;
      const lean = (way: keyof Spot) => (sum(LEANS, way) + sum(BEFORE_TALL, way) * upwards) * part;
      const [left, back] = [lean('left'), lean('back')];
      ctx.player.lean({ x: -Math.sin(front) * back + Math.cos(front) * left, y: lean('up'), z: -Math.cos(front) * back - Math.sin(front) * left });
    },
  };
}
