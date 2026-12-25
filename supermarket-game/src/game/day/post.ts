/**
 * The post of the morning: the coupon of a line of goods that can be had for the first time today. It lies on the mat until
 * it is picked up, taken on, or the day is over. Which one it is follows from the state, so that nothing has to be kept.
 */
import { Matrix4 } from 'three';
import type { Ctx } from '../../app';
import { lines, products, walls } from '../../data/index';
import type { LineId } from '../../data/types';
import { secondsTo } from '../../render/hands/timing';
import type { Solid } from '../../render/solids/solids';
import type { WorldState } from '../../sim/types';
import type { AimBox } from '../interact/things';
import { partly } from '../player';

/** What was on offer on the first morning is no news. */
const FROM = 2;

/** Two on one morning lie on each other, the first one on top. */
export function postOf({ clock: { day, phase }, orders: { open, offered } }: Pick<WorldState, 'clock' | 'orders'>): LineId[] {
  if (day < FROM || phase === 'evening') return [];
  return lines.all.filter(({ id, from }) => from === day && offered.includes(id) && !open.includes(id)).map(({ id }) => id);
}

export interface Post {
  /** What lies on the mat now. */
  readonly lying: readonly LineId[];
  /** The uppermost, if there is a picture; for its outline. */
  readonly solid: Solid | null;
  /** All of it together, as one thing to point at. */
  box(): Omit<AimBox, 'target'> | null;
  /** Somebody comes down in the morning: now it falls through the door. */
  arrive(): void;
  /** Into the hand, and from there onto the clipboard. */
  take(): void;
  frame(dt: number): void;
  /** Another world: what was picked up is forgotten with it. */
  reset(): void;
}

/** Metres: the paper as art/post/coupon.py cuts it, the mat it lies on, and how much higher the next one lies. */
const PAPER = { w: 0.25, d: 0.156 };
const MAT = 0.0083;
const THICK = 0.0011;
/** Seconds from the first look down the shop to the flap, how long the flap stands open, and how long the paper falls. */
const FLAP = { waits: 1.1, opens: 0.09, stays: 0.16, shuts: 0.07, wide: -1.05 };
const FALLS = 0.62;
/** Before the eyes: metres from them, and radians below the middle of the picture; and out of the picture, where it goes then. */
const HELD = { far: 0.46, below: 0.05 };
const AWAY = { far: 0.5, below: 1 };
/** Where the fingers take hold: at the corner next to the hand, seen by whoever reads it, so that nothing lies on the name. */
const GRIP = { right: 0.11, below: 0.064 };
/** From the door to the middle of the mat, and to where the paper comes through, and how high that is. */
const [IN, SLIT] = [{ z: 0.4 }, { y: 0.93, z: 0.06 }];
/** Where they come to lie, the first one first: metres beside the middle of the mat, and how far it is turned from being straight before somebody who comes from inside. */
const LIES = [{ x: -0.1, z: 0.02, turn: 0.21 }, { x: 0.02, z: -0.05, turn: -0.16 }] as const;

/** Opening and inner face of the wall. */
const door = walls.all.flatMap((wall) => wall.openings.map((opening) => ({ wall, opening }))).find(({ opening }) => opening.id === 'shop_door');
const middle = door ? { x: (door.opening.from + door.opening.to) / 2, z: door.wall.z[0] } : { x: 0, z: 0 };

const flat = new Matrix4().makeRotationX(-Math.PI / 2);
const turned = new Matrix4();
const standing = new Matrix4();
const smooth = (t: number) => t * t * (3 - 2 * t);

/** So wide a line may be, and how high its letters are: one large line, or two if the name is long. */
const NAME = { most: 0.204, high: 0.036, higher: 0.0305 };
const GOODS = { most: 0.206, high: 0.0058, long: 34 };

/** Two lines of about the same length. */
export function brokenIn(name: string): string[] {
  const middleOf = name.length / 2;
  const spaces = [...name].flatMap((char, i) => (char === ' ' ? [i] : []));
  const at = spaces.toSorted((a, b) => Math.abs(a - middleOf) - Math.abs(b - middleOf))[0];
  return name.length <= 10 || at === undefined ? [name] : [name.slice(0, at), name.slice(at + 1)];
}

/** What is in it, in small type: as many as go into two lines. */
export function goodsOf(line: LineId): string[] {
  const rows = [''];
  for (const { name } of products.all.filter((product) => product.line === line)) {
    const row = rows.at(-1) as string;
    if (row === '') rows[rows.length - 1] = name;
    else if (`${row}, ${name}`.length <= GOODS.long) rows[rows.length - 1] = `${row}, ${name}`;
    else if (rows.length < 2) rows.push(name);
    else return [...rows.slice(0, -1), `${row} …`];
  }
  return rows;
}

/** Prints a coupon, wherever it is needed. */
function print(ctx: Ctx, line: LineId, at: Matrix4): Solid | null {
  const { solids, writing } = ctx.view;
  if (!solids.has('coupon')) return null;
  const solid = solids.add('coupon', at, { inks: solids.shapes.get('coupon').inks, shadow: false });
  const row = (y: number) => new Matrix4().makeTranslation(0, 0.0009, -y).multiply(flat);
  const name = brokenIn(lines.get(line).name);
  name.forEach((text, i) => writing.writeOn(solid, { text, face: 'caprasimo', height: name.length > 1 ? NAME.higher : NAME.high, most: NAME.most }, 'bottle', row(name.length > 1 ? 0.0085 - i * 0.04 : -0.013)));
  goodsOf(line).forEach((text, i) => writing.writeOn(solid, { text, face: 'courier', height: GOODS.high, most: GOODS.most }, 'ink', row(-0.0475 - i * 0.0105)));
  return solid;
}

export function createPost(ctx: Ctx, pickedUp: (first: LineId) => void): Post {
  let shown: { line: LineId; solid: Solid | null; place: Matrix4 }[] = [];
  /** The day of which it is in the pocket already. */
  let taken = 0;
  /** Seconds since somebody has come down; null: it lay there before. */
  let since: number | null = null;
  /** On its way with the hand. `left`: seconds until the clipboard comes. */
  let held: { solids: Solid[]; left: number; line: LineId } | null = null;

  const isDue = () => ctx.sim.state.clock.day !== taken;
  const hasFallen = () => since === null || since >= FLAP.waits + FALLS;

  function placeOf(i: number, share: number, into: Matrix4): Matrix4 {
    const lies = LIES[i % LIES.length] ?? LIES[0];
    const y = MAT + (shown.length - 1 - i) * THICK;
    const [x, z] = [middle.x + lies.x, middle.z - IN.z + lies.z];
    if (share >= 1) return into.makeRotationY(Math.PI + lies.turn).setPosition(x, y, z);
    // Out of the slit it slides on the air, once to one side and once to the other.
    const down = share * share;
    const sway = Math.sin(share * Math.PI * 2) * (1 - share);
    into.makeRotationY(Math.PI + lies.turn * share).multiply(turned.makeRotationX(-1.25 * (1 - smooth(share)) - 0.5 * sway));
    return into.setPosition(middle.x + lies.x * share + 0.05 * sway, SLIT.y + (y - SLIT.y) * down, middle.z - SLIT.z + (z - middle.z + SLIT.z) * smooth(share));
  }

  function moveFlap(): void {
    const { view } = partly(ctx);
    if (since === null || !view) return;
    const t = since - FLAP.waits;
    const closes = t - FLAP.opens - FLAP.stays;
    const open = t <= 0 ? 0 : closes < 0 ? smooth(Math.min(1, t / FLAP.opens)) : Math.max(0, 1 - closes / FLAP.shuts) || Math.max(0, 0.16 * Math.sin(Math.min(1, (closes - FLAP.shuts) / 0.09) * Math.PI));
    view.doors.get('shop_door')?.move('flap', FLAP.wide * open);
  }

  function clear(): void {
    for (const { solid } of shown) solid?.remove();
    shown = [];
  }

  function show(wanted: readonly LineId[]): void {
    clear();
    shown = wanted.map((line) => ({ line, solid: null, place: new Matrix4() }));
    shown.forEach((one, i) => {
      placeOf(i, 1, one.place);
      one.solid = partly(ctx).view ? print(ctx, one.line, one.place) : null;
    });
  }

  function endHold(): void {
    for (const solid of held?.solids ?? []) solid.remove();
    held = null;
  }

  const post: Post = {
    get lying() {
      return isDue() && hasFallen() && !held ? postOf(ctx.sim.state) : [];
    },
    get solid() {
      return post.lying.length > 0 ? (shown[0]?.solid ?? null) : null;
    },
    box() {
      const many = post.lying.length;
      if (many === 0) return null;
      const [{ x, z, turn }] = LIES;
      return { x: middle.x + x, y: MAT + 0.004, z: middle.z - IN.z + z, heading: Math.PI + turn, halfW: PAPER.w / 2, halfH: 0.006, halfD: PAPER.d / 2, margin: 0.05 };
    },
    arrive() {
      since = postOf(ctx.sim.state).length > 0 ? 0 : null;
    },
    take() {
      const [first] = post.lying;
      if (!first) return;
      const { view, audio } = partly(ctx);
      audio?.play('note', { delay: view?.hands ? secondsTo('card', 'grips') : 0 }, 'the coupon from the mat');
      taken = ctx.sim.state.clock.day;
      const solids = shown.flatMap(({ solid }) => (solid ? [solid] : []));
      const [top] = solids;
      shown = [];
      held = { solids, left: 0, line: first };
      if (!view?.hands || !top) return;
      const mine = held;
      const hands = view.hands;
      const grips = new Matrix4().makeTranslation(GRIP.right, 0, GRIP.below);
      const place = top.matrix.clone().multiply(grips);
      const back = place.clone().invert();
      // Two go together, as they lay on each other.
      const beside = solids.map(({ matrix }) => matrix.clone().premultiply(back));
      const thing = {
        place,
        moveTo(next: Matrix4) {
          place.copy(next);
          // What is gone from the world does not follow the hand any more.
          if (held === mine) solids.forEach((solid, i) => solid.moveTo(turned.multiplyMatrices(next, beside[i] as Matrix4)));
        },
      };
      const { eye, pose } = ctx.player;
      const heading = pose.heading + Math.PI;
      const cornerAt = ({ far, below }: typeof HELD) => {
        const down = pose.pitch - below;
        const level = Math.cos(down) * far;
        standing.makeRotationY(heading).setPosition(eye.x + Math.sin(pose.heading) * level, eye.y + Math.sin(down) * far, eye.z + Math.cos(pose.heading) * level);
        const [x = 0, y = 0, z = 0] = standing.multiply(grips).elements.slice(12);
        return { x, y, z, heading };
      };
      const [x = 0, y = 0, z = 0] = place.elements.slice(12);
      const before = cornerAt(HELD);
      const way = [{ x, y, z, heading: Math.PI + LIES[0].turn }, before, before, cornerAt(AWAY)];
      // From the mat before the eyes, a moment there to be read, and down with it before the clipboard comes.
      const go = (leg: number): void => {
        const [target, to] = [way[leg], way[leg + 1]];
        if (held !== mine || !target || !to) return;
        hands.play('card', { target, to, thing, at: (moment) => void (moment === 'lands' && go(leg + 1)) });
      };
      go(0);
      // Whatever else the hands are asked for meanwhile, the clipboard comes.
      held.left = (way.length - 1) * secondsTo('card', 'lands');
    },
    frame(dt) {
      if (since !== null) {
        const before = since;
        since += dt;
        moveFlap();
        // Flap, paper and mat are one sound: art/sound/recipes/post.py has the same times.
        if (before < FLAP.waits && since >= FLAP.waits) partly(ctx).audio?.play('letterbox', { at: { x: middle.x, y: SLIT.y, z: middle.z }, caption: 'Something comes through the letterbox', weight: 1 }, 'the post');
        const share = Math.min(1, Math.max(0, (since - FLAP.waits - FLAP.opens) / FALLS));
        shown.forEach(({ solid, place }, i) => {
          solid?.show(share > 0);
          solid?.moveTo(placeOf(i, share, place));
        });
        if (since > FLAP.waits + FLAP.opens + FALLS + 0.2) since = null;
      }
      const wanted = isDue() && !held ? postOf(ctx.sim.state) : [];
      if (wanted.join() !== shown.map(({ line }) => line).join()) show(wanted);
      if (!held || (held.left -= dt) > 0) return;
      const { line } = held;
      endHold();
      // They are out of the picture, and stay there.
      partly(ctx).view?.hands?.settle();
      pickedUp(line);
    },
    reset() {
      endHold();
      clear();
      [taken, since] = [0, null];
    },
  };
  return post;
}
