/**
 * Dot's opera glasses. V brings them to the eyes: held for as long as it is held, tapped until the next tap. Through them
 * one points at any shelf and any shopper, the wheel brings things nearer, and the left button borrows the eyes of a
 * shopper for as long as it is held. What there is to see is drawn by src/render/overlay and src/ui/glasses.
 */
import { Matrix4 } from 'three';
import type { Ctx, Module } from '../../app';
import { groups } from '../../data/index';
import { fieldIn } from '../../shared/field';
import { PAIR, whereTheyLie } from '../../render/overlay/lies';
import { openNeeds } from '../../sim/state/shoppers';
import { areHandsFree } from '../../sim/systems/cartons';
import { createLatch } from '../input/latch';
import type { Verb } from '../interact/verbs';
import { partly } from '../player';
import { outlineOf } from '../things/outline';
import { fieldThrough, KNOWN, LOOKED, RISES, WHO, type Glasses, type Lens, type Sight } from './glasses';

declare module '../../test/api' {
  interface TestApi {
    /** Up or down, as if V had been tapped. */
    glasses(isUp: boolean): void;
    /** Sees with the eyes of a shopper; null gives them back. */
    borrow(body: number | null): boolean;
  }
}

/** Seconds from the eyes down to the chest. */
const FALLS = 0.2;
/** Seconds into somebody else's head, and out again. */
const INTO = 0.36;
const OUT = 0.26;
/** How much larger things are at first, at least and at most, and how much one notch of the wheel does. */
const ZOOM = { first: 1.18, least: 1, most: 4, notch: 1.17 };
/** Per second: how fast the zoom follows the wheel, and the borrowed eyes the head they belong to. */
const ZOOMS = 14;
const FOLLOWS = { place: 16, turn: 9 };
/** Degrees from top to bottom at 16:9: nearly all that somebody has in the corners of their eyes. */
const FIELD = 74;
/** Metres from the axis of the head to the bridge of the nose, and from there to the borrowed eyes: no collar comes that far. */
const NOSE = 0.12;
const BEFORE = 0.05;

const ease = (t: number) => t * t * (3 - 2 * t);
const matrix = new Matrix4();

export function createGlasses(): Module {
  let raised = 0;
  let seconds = 0;
  let wish = ZOOM.first;
  let zoom = ZOOM.first;
  let borrowed: number | null = null;
  let isBorrowing = false;
  let inside = 0;
  let ctx: Ctx;
  const latch = createLatch(() => true, () => ctx.settings.get('toggleHolds'));
  /** Where the borrowed eyes are, a little calmer than the head, and the axis of that head. */
  const eyes: Sight = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, field: FIELD, aspect: 1 };
  const axis = { x: 0, y: 0, z: 0 };
  const way = { x: 0, y: 0, z: 0 };
  let isNew = true;

  const glasses: Glasses = {
    get raised() { return raised; },
    get isUp() { return latch.isOn; },
    get seconds() { return seconds; },
    get zoom() { return 1 + (zoom - 1) * ease(raised); },
    get slot() {
      const target = latch.isOn && !isBorrowing ? ctx.player.aim?.target : null;
      return target?.kind === 'seen_slot' ? target.slot : null;
    },
    get shopper() {
      const target = latch.isOn && !isBorrowing ? ctx.player.aim?.target : null;
      return target?.kind === 'seen_shopper' ? target.body : null;
    },
    get borrowed() { return borrowed; },
    get inside() { return ease(inside); },
    lying: null,
    raise() {
      if (latch.isOn) return;
      latch.press();
      begin();
    },
    lower() {
      if (!latch.isOn) return;
      latch.clear();
      end();
    },
    borrow(id) {
      const body = ctx.sim.state.bodies[id];
      if (!latch.isOn || !isInShop(ctx, id) || !body) return false;
      isNew = borrowed !== id;
      [borrowed, isBorrowing] = [id, true];
      partly(ctx).ui?.cue('glasses.into');
      return true;
    },
    giveBack() {
      if (!isBorrowing) return;
      isBorrowing = false;
      partly(ctx).ui?.cue('glasses.out');
    },
  };

  const lens: Lens = {
    get isUp() { return latch.isOn; },
    get isAway() { return isBorrowing; },
    get zoom() { return glasses.zoom; },
    see(sight) {
      sight.field = fieldThrough(sight.field, glasses.zoom);
      const share = ease(inside);
      if (share <= 0) return;
      eyes.field = fieldIn(FIELD, sight.aspect);
      const mix = (key: 'x' | 'y' | 'z' | 'pitch' | 'field') => void (sight[key] += (eyes[key] - sight[key]) * share);
      mix('x');
      mix('y');
      mix('z');
      mix('pitch');
      mix('field');
      sight.heading += turnBetween(sight.heading, eyes.heading) * share;
    },
  };

  function begin(): void {
    if (raised === 0) {
      seconds = 0;
      [wish, zoom] = [ZOOM.first, ZOOM.first];
    }
    partly(ctx).audio?.glasses(true);
    partly(ctx).ui?.cue('glasses.up');
  }

  function end(): void {
    glasses.giveBack();
    partly(ctx).audio?.glasses(false);
    partly(ctx).ui?.cue('glasses.down');
  }

  function press(): void {
    if (!latch.isOn && !areHandsFree(ctx.sim.state.player.hands)) {
      ctx.player.refuse('The glasses need both hands');
      return;
    }
    const was = latch.isOn;
    latch.press();
    if (latch.isOn && !was) begin();
    else if (!latch.isOn && was) end();
  }

  function release(): void {
    const was = latch.isOn;
    latch.release();
    if (was && !latch.isOn) end();
  }

  /** The eyes in the head of whoever they belong to, as it is drawn; without a picture where the state has them. */
  function followEyes(dt: number): void {
    const body = borrowed === null ? undefined : ctx.sim.state.bodies[borrowed];
    if (!body) return;
    let [x, y, z, heading, pitch] = [body.x, body.eye, body.z, body.heading, -0.12];
    if (partly(ctx).view?.people?.socket(body.id, 'glasses', matrix)) {
      const { elements: m } = matrix;
      [x, y, z] = [m[12] as number, m[13] as number, m[14] as number];
      const [dx, dy, dz] = [m[8] as number, m[9] as number, m[10] as number];
      heading = Math.atan2(dx, dz);
      pitch = Math.asin(Math.min(1, Math.max(-1, dy / Math.max(1e-6, Math.hypot(dx, dy, dz)))));
    }
    const [near, turned] = isNew ? [1, 1] : [1 - Math.exp(-FOLLOWS.place * dt), 1 - Math.exp(-FOLLOWS.turn * dt)];
    isNew = false;
    ahead(heading, pitch, NOSE);
    axis.x += (x - way.x - axis.x) * near;
    axis.y += (y - way.y - axis.y) * near;
    axis.z += (z - way.z - axis.z) * near;
    eyes.pitch += (pitch - eyes.pitch) * turned;
    eyes.heading += turnBetween(eyes.heading, heading) * turned;
    // Before the head as far as it has turned for the borrowed eyes: they go round it, and never through it.
    ahead(eyes.heading, eyes.pitch, NOSE + BEFORE);
    [eyes.x, eyes.y, eyes.z] = [axis.x + way.x, axis.y + way.y, axis.z + way.z];
  }

  /** So many metres in this direction, in `way`. */
  function ahead(heading: number, pitch: number, metres: number): void {
    way.x = Math.sin(heading) * Math.cos(pitch) * metres;
    way.y = Math.sin(pitch) * metres;
    way.z = Math.cos(heading) * Math.cos(pitch) * metres;
  }

  return {
    id: 'glasses',

    init(given) {
      ctx = given;
      const { player, test } = ctx;
      ctx.glasses = glasses;
      player.lens = lens;
      // What one can point at through them is found by aim.ts; here is only what is said about it.
      player.things.add({ kind: 'seen_slot', asked: 'layout', boxes: () => [] });
      player.things.add({
        kind: 'seen_shopper', asked: 'layout', boxes: () => [],
        describe: ({ sim: { state } }, { body }) => {
          const shopper = state.shoppers[body];
          return shopper ? { title: WHO[shopper.kind], detail: wishOf(shopper) } : null;
        },
      });
      // On the counter they are a thing of their own. Whoever serves finds everything else of the counter behind them.
      player.things.add({
        kind: 'glasses', asked: 'layout',
        *boxes({ sim: { state } }) {
          const lying = whereTheyLie(state.shop);
          if (lying) yield { target: { kind: 'glasses', piece: lying.piece }, piece: lying.piece, x: lying.x, y: lying.y + PAIR.halfH, z: lying.z, heading: lying.heading, ...PAIR, margin: 0.035 };
        },
        describe: () => ({ title: 'Dot’s opera glasses' }),
        behind: ({ piece }) => ({ kind: 'furniture', piece }),
        mark: outlineOf<'glasses'>(() => glasses.lying),
      });
      const fromCounter = (by: 'glasses' | 'take'): Verb<'glasses'> => ({
        id: `glasses.from_counter.${by}`, on: 'glasses', by, says: 'Look through them', press, release, hold: () => undefined,
        ...(by === 'take' && { shown: 'never' }),
        when: () => latch.isOn || areHandsFree(ctx.sim.state.player.hands) || 'The glasses need both hands',
      });
      player.verbs.add(fromCounter('glasses'));
      player.verbs.add(fromCounter('take'));
      player.verbs.add({ id: 'glasses.raise', on: 'anywhere', by: 'glasses', says: 'Opera glasses', shown: 'never', when: () => true, press, release });
      player.verbs.add({ id: 'glasses.zoom', on: 'anywhere', by: 'wheel', says: 'Nearer', shown: 'never', when: () => latch.isOn, turn: (_, __, steps) => void (wish = Math.min(ZOOM.most, Math.max(ZOOM.least, wish * ZOOM.notch ** steps))) }, true);
      player.verbs.add({
        id: 'glasses.borrow', on: 'seen_shopper', by: 'take', says: 'Borrow their eyes', when: () => true,
        press: (_, { body }) => void glasses.borrow(body), hold: () => undefined, release: () => glasses.giveBack(),
      });
      if (!test) return;
      test.glasses = (isUp) => (isUp ? glasses.raise() : glasses.lower());
      test.borrow = (body) => {
        if (body !== null) return glasses.borrow(body);
        glasses.giveBack();
        return true;
      };
    },

    event(_, event) {
      if (event.type === 'shopper.noticed' && isBorrowing && event.id === borrowed) partly(ctx).ui?.cue('glasses.notices', { value: event.isWanted ? 1 : 0 });
    },

    reset() {
      latch.clear();
      partly(ctx).audio?.glasses(false);
      [raised, seconds, borrowed, isBorrowing, inside] = [0, 0, null, false, 0];
    },

    frame(_, dt) {
      latch.frame(dt);
      // A page takes both hands.
      if (latch.isOn && partly(ctx).ui?.pointer.taken.peek()) glasses.lower();
      if (borrowed !== null && isBorrowing && !isInShop(ctx, borrowed)) glasses.giveBack();
      const isQuick = ctx.settings.get('lessMotion');
      raised = Math.min(1, Math.max(0, raised + (latch.isOn ? dt / RISES : -dt / FALLS)));
      seconds = raised > 0 ? seconds + dt : 0;
      const known = ctx.settings.get('known');
      if (raised === 1 && seconds >= LOOKED && !known[KNOWN]) ctx.settings.set('known', { ...known, [KNOWN]: 1 });
      zoom += (wish - zoom) * (1 - Math.exp(-ZOOMS * dt));
      // Without the way there: only the blink is left of it.
      inside = Math.min(1, Math.max(0, inside + (isBorrowing ? dt / INTO : -dt / OUT)));
      if (isQuick && (isBorrowing ? inside > 0.5 : inside < 0.5)) inside = isBorrowing ? 1 : 0;
      if (borrowed !== null) followEyes(dt);
      if (inside === 0 && !isBorrowing) borrowed = null;
    },
  };
}

/** What they are still looking for: at most two things by name. */
function wishOf(shopper: Parameters<typeof openNeeds>[0]): string {
  const names = [...new Set(openNeeds(shopper).map(({ group }) => groups.get(group).name.toLowerCase()))];
  if (names.length === 0) return 'has everything';
  return `looks for ${names.slice(0, 2).join(' and ')}${names.length > 2 ? ` and ${names.length - 2} more` : ''}`;
}

function isInShop({ sim: { state } }: Ctx, id: number): boolean {
  const body = state.bodies[id];
  return state.shoppers[id] !== undefined && body !== undefined && body.role === 'shopper';
}

/** The short way round, in radians. */
function turnBetween(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}
