/**
 * What the opera glasses show: the house goes dark, and light lies only where somebody looks. Comes after everybody it is
 * about. With the glasses down it only remembers, once per tick, where eyes have been; with them up it writes a handful of
 * flat pieces, four draw calls in all, and tells the finishing pass how far the lights are down.
 */
import { Matrix4, type Material, type Mesh } from 'three';
import type { Ctx, Module } from '../../app';
import { rooms } from '../../data/index';
import { RISES } from '../../game/glasses/glasses';
import { slipOn } from '../../game/glasses/report';
import { dayInTalk, floorUse, inEyesOf } from '../../sim/look/report';
import type { Shelf } from '../../sim/look/shelves';
import { createFloor, type Floor } from './floor';
import { createGaze, type Gaze, type Spot } from './gaze';
import { glass } from './glass';
import { createHeld } from './held';
import { createShelves, type Shelves } from './shelves';
import { createTrails, MARK, secondsOf, THREAD, type Rest } from './trail';

/** How much of their light people in the shop keep. */
const KEPT = 0.42;
/** And as much of that behind borrowed eyes: somebody who looks for sugar does not look at people. */
const KEPT_INSIDE = 0.2;
/** Metres before the bridge of the nose at which a beam begins, and before the goods at which it ends. */
const NOSE = 0.09;
const BEFORE = 0.03;
/** Per second: how fast a beam follows the eye. Eyes jump, they do not glide. */
const JUMPS = 20;
/** Metres: further apart than this, no thread leads from one place to the next. */
const LINKED = 1.7;
/** Seconds between two counts of the day while one looks: in turns that of the shelves and that of the floor, so that no picture has to wait for both. */
const COUNTS = 0.25;
/**
 * Between the shop and the view through the glasses lies a moment of black: seconds from the press until the dark begins to
 * fall, until it is black, and until both circles have opened; on the way back they close faster than they opened.
 */
const DIVES = { after: 0.12, dark: 0.075, open: 0.16, shuts: 0.08 };
/** Nobody has eyes for what is not in their field. How dark that is behind borrowed eyes. */
const UNSEEN = -1.05;
/** Seconds for which it glows where a look has landed, and how many people may do that at once before each gets less of it. */
const LANDS = { from: 0.05, fades: 0.45, most: 9 };
/** Metres: heads nearer than this to borrowed eyes would hide the shop. Gone, and back again. */
const CROWDS = [0.85, 1] as const;

const ease = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.min(1, Math.max(0, t));

/** Of one shopper: where the beam is at this moment, on its way from one thing to the next. */
interface Beam extends Spot {
  strength: number;
  shelf: Shelf;
}

const matrix = new Matrix4();
const from: Spot = { x: 0, y: 0, z: 0 };
const [here, there]: [Spot, Spot] = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];

/** The place on the goods, a little before them. */
function spotOn({ x, y, z, outX, outZ }: Shelf, into: Spot, before = BEFORE): Spot {
  [into.x, into.y, into.z] = [x + outX * before, y, z + outZ * before];
  return into;
}

function createOverlay(): Module {
  const trails = createTrails();
  const held = createHeld();
  let wasUp = false;
  /** −1 in the shop, 0 in the dark, 1 behind the glass. */
  let depth = -1;
  /** Whom one does not see because they stand in the way of borrowed eyes. */
  const aside = new Set<number>();
  const beams = new Map<number, Beam>();
  let layers: { shelves: Shelves; gaze: Gaze; floor: Floor } | null = null;
  /** The furniture the pieces were made for. */
  let built: unknown = null;
  let counted = 0;
  let isFloorNext = false;
  let wasInside = false;
  /** The tick for which it was last worked out what the borrowed eyes see. */
  let seenAt = -1;
  /** What one points at, and the tick for which it was last asked where that would stand better. */
  let pointed: string | null = null;
  let advisedAt = -1;
  let isShown = false;
  /** Every program has been made with the first picture, so that raising them never waits. */
  let isWarm = false;

  function countShelves({ sim, glasses: { borrowed, inside } }: Ctx): void {
    if (!layers) return;
    const shopper = borrowed === null || inside <= 0.4 ? undefined : sim.state.shoppers[borrowed];
    if (shopper) {
      const caught = new Set(trails.marks.filter(({ who }) => who === borrowed).map(({ shelf }) => shelf.place.id));
      const field = inEyesOf(sim, shopper.id);
      const eyed = trails.isLooking(shopper.id) ? trails.rests.get(shopper.id)?.at(-1) : undefined;
      const most = Math.max(1, field[0]?.draw ?? 0);
      // The more something draws them, the less dark it is. What they have noticed stays lit, what they notice now shines.
      const light = new Map(field.map(({ slot, product, draw, isWanted }) => [
        slot, caught.has(slot) ? 1.3 : 0.34 * (draw / most) ** 1.5 + (shopper.seen[product] === undefined ? -0.3 : 0.32) + (isWanted ? 0.3 : 0),
      ]));
      // Where they look at this moment.
      if (eyed) light.set(eyed.shelf.place.id, Math.max(0.9, light.get(eyed.shelf.place.id) ?? 0));
      layers.shelves.light(light, UNSEEN);
    } else layers.shelves.show(sim, dayInTalk(sim).stats.slots);
  }

  function countFloor({ sim }: Ctx): void {
    const ours = Object.keys(sim.state.shop.rooms).map((id) => rooms.get(id as Parameters<typeof rooms.get>[0]));
    const span = (of: 'x' | 'z'): [number, number] => [Math.min(...ours.map((room) => room[of][0])), Math.max(...ours.map((room) => room[of][1]))];
    layers?.floor.show(floorUse(sim), { x: span('x'), z: span('z') });
  }

  function count(ctx: Ctx, dt: number): void {
    const { slots } = ctx.sim.derived;
    const isNew = built !== slots;
    if (isNew) {
      layers?.shelves.build(ctx.sim);
      built = slots;
    }
    if (isNew || !isShown) {
      countShelves(ctx);
      countFloor(ctx);
      counted = COUNTS;
      return;
    }
    counted -= dt;
    const isInside = ctx.glasses.borrowed !== null && ctx.glasses.inside > 0.4;
    // What somebody sees changes with every step they take.
    if (isInside !== wasInside || (isInside && ctx.sim.state.tick !== seenAt)) {
      [wasInside, seenAt] = [isInside, ctx.sim.state.tick];
      countShelves(ctx);
    }
    if (counted > 0) return;
    counted = COUNTS;
    isFloorNext = !isFloorNext;
    if (isFloorNext) countFloor(ctx);
    else if (!isInside) countShelves(ctx);
  }

  /** Where the eyes of somebody are in this picture. */
  function eyesOf(ctx: Ctx, id: number): Spot | null {
    const body = ctx.sim.state.bodies[id];
    if (!body) return null;
    if (ctx.view.people?.socket(id, 'glasses', matrix)) {
      const { elements: m } = matrix;
      [from.x, from.y, from.z] = [(m[12] as number) + (m[8] as number) * NOSE, (m[13] as number) + (m[9] as number) * NOSE, (m[14] as number) + (m[10] as number) * NOSE];
    } else [from.x, from.y, from.z] = [body.x + Math.sin(body.heading) * 0.2, body.eye, body.z + Math.cos(body.heading) * 0.2];
    return from;
  }

  /** Whoever stands cheek by cheek with the one whose eyes one has steps out of the picture, and so does the head these eyes are in. */
  function clearView({ view, sim: { state }, glasses: { borrowed, inside } }: Ctx): void {
    const own = borrowed === null || inside < 0.5 ? undefined : state.bodies[borrowed];
    view.people?.lend(own?.id ?? null);
    if (!own && aside.size === 0) return;
    for (const { id, x, z } of Object.values(state.bodies)) {
      const isNear = own !== undefined && id !== own.id && Math.hypot(x - own.x, z - own.z) < CROWDS[aside.has(id) ? 1 : 0];
      if (isNear === aside.has(id)) continue;
      view.people?.show(id, !isNear);
      if (isNear) aside.add(id);
      else aside.delete(id);
    }
    if (!own) aside.clear();
  }

  function drawGaze(ctx: Ctx, dt: number, up: number, now: number): void {
    const { gaze } = layers as { gaze: Gaze };
    const { borrowed, inside, shopper } = ctx.glasses;
    gaze.begin();
    // In a full shop somebody looks at something new all the time: then it is a glimmer, not a flash.
    const glow = Math.min(1, LANDS.most / Math.max(1, trails.rests.size));
    for (const id of beams.keys()) if (!trails.rests.has(id)) beams.delete(id);
    for (const [id, rests] of trails.rests) {
      const last = rests.at(-1);
      if (!last) continue;
      // Behind somebody's eyes there is only what they see themselves.
      const share = (borrowed === null ? 1 : 1 - inside) * (shopper === null || shopper === id ? 1 : 0.35);
      const isLooking = trails.isLooking(id);
      let beam = beams.get(id);
      if (!beam) beams.set(id, (beam = { ...spotOn(last.shelf, here), strength: 0, shelf: last.shelf }));
      spotOn(last.shelf, here);
      const near = 1 - Math.exp(-JUMPS * dt);
      const isElsewhere = Math.hypot(here.x - beam.x, here.y - beam.y, here.z - beam.z) > LINKED;
      // Across the room it goes out and comes on again.
      if (isElsewhere && beam.strength > 0.08) beam.strength -= Math.min(beam.strength, dt * 7);
      else {
        const step = isElsewhere ? 1 : near;
        beam.x += (here.x - beam.x) * step;
        beam.y += (here.y - beam.y) * step;
        beam.z += (here.z - beam.z) * step;
        beam.shelf = last.shelf;
        beam.strength += ((isLooking ? 1 : 0) - beam.strength) * (1 - Math.exp(-7 * dt));
      }
      const eyes = eyesOf(ctx, id);
      const since = now - last.from - LANDS.from;
      const lands = glow * clamp(1 + since / LANDS.from) * Math.exp(-Math.max(0, since) / LANDS.fades);
      if (eyes && beam.strength > 0.01) {
        gaze.beam(eyes, beam, beam.strength * share);
        gaze.pool(beam, beam.shelf.outX, beam.shelf.outZ, 0.22, beam.strength * (id === borrowed ? 1 : share), lands);
      }
      drawThread(gaze, rests, beam, now, share, lands);
    }
    for (const { who, shelf, at, isWanted } of trails.marks) if (borrowed === null || who === borrowed) gaze.ring(spotOn(shelf, here, 0.05), shelf.outX, shelf.outZ, clamp((now - at) / MARK), isWanted);
    gaze.end(up);
  }

  function drawThread(gaze: Gaze, rests: readonly Rest[], beam: Beam, now: number, share: number, lands: number): void {
    for (let i = 0; i < rests.length - 1; i++) {
      const [one, next] = [rests[i] as Rest, rests[i + 1] as Rest];
      const fresh = clamp(1 - (now - next.from) / THREAD) * share;
      spotOn(one.shelf, here);
      gaze.dot(here, fresh);
      const isLast = i === rests.length - 2;
      const to = isLast ? beam : spotOn(next.shelf, there);
      if (Math.hypot(to.x - here.x, to.y - here.y, to.z - here.z) < LINKED) gaze.thread(here, to, fresh, isLast ? lands : 0);
    }
  }

  function hide({ view }: Ctx): void {
    glass.uGlass.value.set(0, 0, 0, 0);
    glass.uGlint.value.set(0, 0);
    view.materials.uniforms.uKept.value = 0;
    depth = -1;
    isShown = false;
  }

  return {
    id: 'overlay',
    needsView: true,

    init({ view }) {
      const { world, materials: { uniforms: { uEye } }, passes } = view;
      layers = { shelves: createShelves(world, uEye), gaze: createGaze(world, uEye), floor: createFloor(world, uEye) };
      // Polished things do not mirror what one only sees through the glasses.
      const own = world.children.slice(-4);
      passes.add((_, pass) => {
        if (pass !== 'mirror' && pass !== 'eye') return;
        for (const mesh of own) mesh.visible = pass === 'eye' && (isShown || !isWarm);
        if (pass === 'eye') isWarm = true;
        // Behind the glass the hands are beside the temples, and nobody sees his own fingers there.
        const hands = world.getObjectByName('hands') as Mesh | undefined;
        if (hands) (hands.material as Material).visible = depth <= 0;
      });
    },

    reset(ctx) {
      trails.forget();
      beams.clear();
      aside.clear();
      built = null;
      hide(ctx);
      trails.tick(ctx.sim);
      wasUp = false;
      held.reset(ctx);
    },

    event(ctx, event) {
      if (event.type === 'shopper.noticed') trails.caught(ctx.sim, event.id, event.slot, event.isWanted);
    },

    tick(ctx) {
      trails.tick(ctx.sim);
    },

    frame(ctx, dt, alpha) {
      const { glasses, view } = ctx;
      if (!layers) return;
      const { raised, seconds, inside, borrowed, isUp } = glasses;
      if (isUp !== wasUp) view.hands?.play(isUp ? 'lift' : 'lower');
      wasUp = isUp;
      const isQuick = ctx.settings.get('lessMotion');
      if (isQuick) depth = raised > 0.5 ? 1 : -1;
      else if (!isUp) depth = Math.max(-1, depth - dt / (depth > 0 ? DIVES.shuts : DIVES.dark));
      else if (raised * RISES >= DIVES.after || depth > -1) depth = Math.min(1, depth + dt / (depth < 0 ? DIVES.dark : DIVES.open));
      held.frame(ctx, raised > 0, depth > 0);
      glasses.lying = held.lying;
      clearView(ctx);
      if (raised === 0) {
        if (isShown) hide(ctx);
        return;
      }
      count(ctx, dt);
      isShown = true;
      const isNewTick = ctx.sim.state.tick !== advisedAt;
      advisedAt = ctx.sim.state.tick;
      const up = ease(raised);
      if (glasses.slot !== pointed || (glasses.slot !== null && isNewTick)) {
        pointed = glasses.slot;
        layers.shelves.point(pointed, pointed === null ? null : (slipOn(ctx.sim, pointed)?.better ?? null));
      }
      layers.shelves.frame(dt, up, seconds, borrowed === null ? 1 : 1 - inside);
      layers.floor.frame(up * (borrowed === null ? 1 : 1 - inside), seconds);
      drawGaze(ctx, dt, up, secondsOf(ctx.sim) + alpha * 0.1);
      view.materials.uniforms.uKept.value = KEPT * up * (borrowed === null ? 1 : 1 - inside * (1 - KEPT_INSIDE));
      const blink = borrowed === null ? 0 : 0.92 * Math.max(0, 1 - Math.abs(inside - 0.5) * 2.4);
      const falls = isQuick || depth > 0 ? 0 : ease(1 + depth);
      const opening = isQuick ? 1 : 1 - (1 - clamp(depth)) ** 3;
      glass.uGlass.value.set(up, opening, inside, Math.max(blink, falls));
      glass.uGlint.value.y = isQuick ? clamp((raised - 0.5) * 2) : depth > 0 ? 1 : 0;
      const { heading, pitch } = ctx.player.pose;
      glass.uGlint.value.x = Math.sin(heading * 1.7) * 0.5 + pitch * 0.8;
    },
  };
}

export const overlay = createOverlay();
