/**
 * Offers `ctx.view.cat`. Puts together where the cat is (street/cat.ts), what it wants (mind.ts), how it does that (body.ts) and
 * the mesh one sees (draw.ts). Nothing of it is known to the simulation: no rule asks, no saved shop remembers, and whoever
 * strokes it gets nothing but a cat that has been stroked.
 */
import { Frustum, Matrix4, Sphere, type PerspectiveCamera } from 'three';
import type { Ctx, Module } from '../../app';
import { furniture } from '../../data/index';
import { partly } from '../../game/player';
import { HOUR } from '../../shared/calendar';
import { footprint } from '../../shared/grid';
import { createRng, range, type Rng } from '../../shared/rng';
import type { SimEvent } from '../../sim/types';
import { wasLastGuest } from '../../sim/systems/arrivals';
import type { Foot } from '../feet';
import { loadPack } from '../pack';
import type { Solid } from '../solids/solids';
import { BOARD, createCatPlace, limitsAtBoard, limitsOn, type CatPlace, type Spot } from '../street/cat';
import { createBody, type Body } from './body';
import { createDrawn, type Drawn } from './draw';
import { heardIn } from './ears';
import { createMind, type Mind, type Sight } from './mind';
import type { CatMeta, CatPack, ClipName, Note, PoseName } from './pack';
import type { Pressure } from './skin';
import { createSkeleton, type Skeleton } from './stand';
import type { V3 } from './turns';

export interface CatNow {
  x: number;
  /** What it sits on. */
  y: number;
  z: number;
  /** Radians, 0 looks along +z. */
  heading: number;
  on: Spot['on'];
  pose: PoseName;
  isAsleep: boolean;
  /** On its way: it jumps, turns round or lies down. */
  isBusy: boolean;
}

export interface Cat {
  /** Where it is and how it sits, in this picture. */
  readonly now: Readonly<CatNow>;
  /**
   * Has it somewhere else than where it goes by itself, in this pose, until it is told null: on a blanket inside the window, in a
   * basket, on a sill that is ours. It is there as soon as neither place is seen. `isWide`: it may turn round and lie down there.
   */
  settle(spot: { x: number; y: number; z: number; heading: number; pose: PoseName; isWide?: boolean } | null): void;
  /** What one points at to mean the cat: half its size around a middle above `now`. */
  readonly size: { halfW: number; halfH: number; halfD: number };
  /** The outline. */
  highlight(isMarked: boolean): void;
  /** A place on its fur between brow (0) and tail (1), and the way out of it. For the hand of the player, in the world. */
  back(along: number): { at: V3; out: V3 };
  /** A hand lies on its back at this place, or no more: null. */
  stroke(along: number | null): void;
  /** A finger on the glass before it. */
  tap(at: V3): void;
  /** 0 to 1. */
  readonly purr: number;
  /** It has had enough of hands. */
  readonly isFull: boolean;
  /** What it looks at or does: for tests. */
  readonly focus: string | null;
}

declare module '../view' {
  interface View {
    /** Once the module `cat` is there, which comes after `people`. */
    cat?: Cat;
  }
}

declare module '../../test/api' {
  interface TestApi {
    /** For pictures: puts it anywhere at once, has it do something now, or stops it wanting anything. */
    cat: { put(spot: Omit<Spot, 'on'> & { on?: Spot['on'] }, pose: PoseName): void; play(name: ClipName): boolean; still(isStill: boolean): void; body(): Body };
  }
}

/** Metres, as an eye of sixty degrees sees them: from here on the outline is enough. */
const FAR = { from: 8.4, back: 7.8 } as const;
/** Metres within which it takes note of whoever walks by, and of the bag and the gulls. */
const SEES = { people: 4.2, inside: 3.4, bag: 9, gull: 38 } as const;
/** Half its size in each pose: across, up, along. */
const SIZES: Record<PoseName, Cat['size']> = {
  stand: { halfW: 0.09, halfH: 0.17, halfD: 0.2 }, sit: { halfW: 0.09, halfH: 0.18, halfD: 0.14 }, loaf: { halfW: 0.09, halfH: 0.135, halfD: 0.15 },
  curl: { halfW: 0.16, halfH: 0.07, halfD: 0.16 }, crouch: { halfW: 0.09, halfH: 0.12, halfD: 0.17 },
};
/** What keeps the light from the boards under it: width, depth, how dark, how round. */
const SHADE: Record<PoseName, readonly [number, number, number, number]> = {
  stand: [0.13, 0.26, 0.5, 1], sit: [0.18, 0.26, 1.15, 1], loaf: [0.19, 0.3, 1.15, 1], curl: [0.3, 0.3, 1.15, 1], crouch: [0.16, 0.3, 0.9, 1],
};
/** Clips in which it stays sitting. */
const SITS: ReadonlySet<ClipName> = new Set(['wash', 'scratch', 'yawn', 'smack']);
/** What one hears of a movement. */
const HEARD: Record<Note, { sound: 'cat_paw' | 'cat_land' | 'cat_tongue' | 'cat_scratch' | 'cat_shake'; db: number; why: string } | null> = {
  paw: { sound: 'cat_paw', db: 0, why: 'a paw' }, paws: { sound: 'cat_paw', db: 2, why: 'its paws' }, land: { sound: 'cat_land', db: 0, why: 'it lands' }, leap: null,
  lick: { sound: 'cat_tongue', db: 0, why: 'its tongue' }, wipe: null, scratch: { sound: 'cat_scratch', db: 0, why: 'it scratches' }, shake: { sound: 'cat_shake', db: 0, why: 'it shakes its head' }, yawn: null,
};
/** Metres up to which its small noises are as loud as anything else, the decibels they lose beyond that per metre, and where nobody hears them. Its landing and its voice carry further. */
const FAINT = { from: 1.2, falls: 4, ends: 4 } as const;

const DEGREE = Math.PI / 180;

export function createCat(): Module {
  let pack: CatPack;
  let skeleton: Skeleton;
  let drawn: Drawn | null = null;
  let body: Body;
  let mind: Mind;
  let place: CatPlace = createCatPlace();
  let rng: Rng;
  let foot: Foot;
  let board: Solid | null = null;
  let boardAt: number | null = null;
  let isNear = true;
  let isMarked = false;
  let isFresh = true;
  let hand: number | null = null;
  let press: Pressure | null = null;
  let pupils = 0;
  /** As in SHADE, on its way there. */
  let shade: number[] = [...SHADE.sit];
  let isStill = false;
  let layout = -1;
  let taken = (_x: number): boolean => false;
  const now: CatNow = { x: 0, y: -9, z: 0, heading: 0, on: 'street', pose: 'sit', isAsleep: false, isBusy: false };
  const seen = new Frustum();
  const both = new Matrix4();
  const around = new Sphere();
  const limits = new Map<string, ReturnType<typeof limitsOn>>();

  /** From the world into its own space, where x is to its left and z ahead. */
  function toOwn({ x, y, z }: { x: number; y: number; z: number }): V3 {
    const { spot } = place;
    const [c, s, dx, dz] = [Math.cos(spot.heading), Math.sin(spot.heading), x - spot.x, z - spot.z];
    return [c * dx - s * dz, y - spot.y, s * dx + c * dz];
  }

  /** It never sees behind itself, and what is far off has to be large or fast. */
  function sightsNow(ctx: Ctx, isInside: boolean): Sight[] {
    const list: Sight[] = [];
    const add = (id: string, at: V3, worth: number): void => {
      if (at[2] > -0.6 * Math.abs(at[0])) list.push({ id, at, worth });
    };
    for (const { id, x, z, eye, speed } of Object.values(ctx.sim.state.bodies)) {
      const far = Math.hypot(x - now.x, z - now.z);
      const reach = z < 0 === isInside ? SEES.people : SEES.inside;
      if (far < reach && speed > 0.1) add(`body ${id}`, toOwn({ x, y: Math.min(eye, 0.6 + far * 0.5), z }), 0.38 + 0.3 * (1 - far / reach));
    }
    for (const { id, at } of ctx.view.street.movers) {
      const reach = id === 'bag' ? SEES.bag : SEES.gull;
      const far = Math.hypot(at.x - now.x, at.y - now.y, at.z - now.z);
      if (far < reach) add(id, toOwn(at), id === 'bag' ? 0.66 : 0.5);
    }
    return list;
  }

  /** What stands under the window, as far as it would cut the board. */
  function look(ctx: Ctx): void {
    const { state: { shop }, derived } = ctx.sim;
    if (derived.layout === layout) return;
    layout = derived.layout;
    const [long, deep] = BOARD.half;
    const near = Object.values(shop.furniture).map((piece) => footprint(furniture.get(piece.kind), piece)).filter(({ z }) => z[1] > 0.5 && z[0] < BOARD.z + deep);
    taken = (x) => near.some((area) => area.x[1] > x - long && area.x[0] < x + long);
  }

  function nail(ctx: Ctx): void {
    const { solids, house } = ctx.view;
    if (boardAt !== place.board) {
      boardAt = place.board;
      board?.remove();
      board = boardAt === null ? null : solids.add('cat_board', { x: boardAt, y: BOARD.top - 0.202, z: BOARD.z, heading: 0 }, { inks: [house.front.ink], shadow: false });
    }
    board?.paint([house.front.ink]);
  }

  /** Where the hand lies, and how deep. */
  function feel(): void {
    if (hand === null) return void (press = null);
    const { at } = backAt(hand);
    press = { at, deep: 0.006, around: 0.062 };
  }

  function backAt(share: number): { at: V3; out: V3 } {
    const { points, normals } = drawn as Drawn;
    const line = pack.meta.back;
    const t = Math.min(0.999, Math.max(0, share)) * (line.length - 1);
    const i = Math.floor(t);
    const index = (k: number): number => line[Math.min(line.length - 1, Math.max(0, k))] as number;
    const point = (k: number): V3 => three((n) => points[index(k) * 3 + n] as number);
    /** Out of the fur at one of these points and at its neighbours, so that a hand on it turns evenly. */
    const outAt = (k: number): V3 => unit(three((n) => [-1, 0, 0, 1].reduce((sum, by) => sum + (normals[index(k + by) * 4 + n] as number), 0)));
    const between = (a: V3, b: V3): V3 => three((n) => (a[n] as number) + ((b[n] as number) - (a[n] as number)) * (t - i));
    return { at: between(point(i), point(i + 1)), out: unit(between(outAt(i), outAt(i + 1))) };
  }

  function voice(ctx: Ctx, sound: 'cat_mrrp' | 'cat_meow', why: string): void {
    const { from } = body.gaze;
    partly(ctx).audio?.play(sound, { at: toWorld(from), pitch: range(rng, -0.8, 0.8), caption: sound === 'cat_meow' ? 'The cat: meow' : 'The cat says something', weight: 0 }, why);
  }

  function toWorld([x, y, z]: V3): { x: number; y: number; z: number } {
    const { spot } = place;
    const [c, s] = [Math.cos(spot.heading), Math.sin(spot.heading)];
    return { x: spot.x + c * x + s * z, y: spot.y + y, z: spot.z + c * z - s * x };
  }

  function hearIt(ctx: Ctx, notes: readonly Note[]): void {
    const { position: ear } = ctx.view.eye;
    const away = Math.hypot(ear.x - now.x, ear.y - now.y - 0.2, ear.z - now.z);
    for (const note of notes) {
      const heard = HEARD[note];
      if (!heard || (note !== 'land' && away > FAINT.ends)) continue;
      const lost = note === 'land' ? 0 : FAINT.falls * Math.max(0, away - FAINT.from);
      partly(ctx).audio?.play(heard.sound, { at: toWorld([0, note === 'lick' || note === 'shake' ? 0.25 : 0.01, 0.06]), db: heard.db - lost, pitch: range(rng, -1, 1), gap: 0 }, `cat: ${heard.why}`);
    }
  }

  function limitsNow(): ReturnType<typeof limitsOn> {
    const { spot } = place;
    const isBoard = spot.on === 'board';
    const key = isBoard ? `board ${spot.x}` : `floor ${spot.y}`;
    const found = limits.get(key) ?? (isBoard ? limitsAtBoard(spot.x) : limitsOn(spot.y));
    limits.set(key, found);
    return found;
  }

  function draw(ctx: Ctx, eye: PerspectiveCamera): void {
    if (!drawn) return;
    const { spot } = place;
    const shape = [...pack.meta.shapes.keys()].map((k) => body.row[body.skeleton.layout.at.shape + k] as number);
    // A pair of opera glasses brings it near.
    const far = eye.position.distanceTo(around.center.set(spot.x, spot.y + 0.16, spot.z)) * Math.tan((eye.fov * DEGREE) / 2) * Math.sqrt(3);
    isNear = far < (isNear ? FAR.from : FAR.back);
    around.radius = 1.1;
    const isSeen = seen.setFromProjectionMatrix(both.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)).intersectsSphere(around);
    drawn.show(spot.y > -5);
    if (isSeen || isFresh) drawn.draw({ place: spot, shape, swell: body.breath, limits: limitsNow(), press, isNear, pupils, lids: body.lids, away: far });
    isFresh = false;
  }

  /** Slits at noon, round when the lamps burn or in a room, and a little wider over anything that interests it. */
  function dilate(dt: number, hour: number): void {
    const away = Math.abs(hour - 12.6);
    const t = Math.min(1, Math.max(0, (away - 2.6) / 5));
    const isKeen = mind.focus?.startsWith('gull') || mind.focus === 'bag';
    const goal = Math.min(1, Math.max(t * t * (3 - 2 * t), now.z < 0 ? 0.62 : 0) + (isKeen ? 0.22 : 0));
    pupils += (goal - pupils) * Math.min(1, dt * 1.6);
  }

  /** The shade under it comes and goes with it: none in the air, a thin one under four legs, all of it where it lies. */
  function darken(dt: number): void {
    const { clip, pose } = body;
    const { spot } = place;
    const goal = SHADE[clip && !SITS.has(clip.name) ? 'stand' : pose];
    const isUp = clip !== null && ((clip.name === 'jump_up' && clip.at < noteAt('jump_up', 'land')) || (clip.name === 'jump_down' && clip.at > noteAt('jump_down', 'leap')));
    if (isUp) shade[2] = 0;
    const share = Math.min(1, dt * 3.5);
    goal.forEach((value, k) => (shade[k] = (shade[k] as number) + ((isUp && k === 2 ? 0 : value) - (shade[k] as number)) * share));
    const [width, depth, strength, round] = shade as [number, number, number, number];
    foot.set(spot.x, spot.z, width, depth, spot.heading, strength, spot.y, round);
  }

  const noteAt = (name: ClipName, note: Note): number => pack.meta.clips[name].notes.find(([, what]) => what === note)?.[0] ?? 0;

  const cat: Cat = {
    now,
    settle: (spot) => place.invite(spot && { ...spot, isWide: spot.isWide ?? true }),
    get size() {
      return SIZES[body.pose];
    },
    highlight(on) {
      isMarked = on;
      drawn?.highlight(on);
    },
    back: backAt,
    stroke(along) {
      hand = along;
      mind.stroke(along === null ? null : { along, firm: 1 }, along === null ? undefined : toOwn(vector(backAt(along).at)));
    },
    tap: (at) => mind.tap(toOwn(vector(at))),
    get purr() {
      return mind.purr;
    },
    get isFull() {
      return mind.isFull;
    },
    get focus() {
      return mind.focus;
    },
  };

  function begin(ctx: Ctx): void {
    rng = createRng(ctx.sim.state.seed, 'cat');
    place = createCatPlace();
    body = createBody(pack, skeleton, rng);
    mind = createMind(body, rng);
    [hand, press, isFresh, layout] = [null, null, true, -1];
  }

  return {
    id: 'cat',
    needsView: true,

    async init(ctx) {
      pack = await loadPack<CatMeta>('packs/cat.wasm');
      skeleton = createSkeleton(pack.meta);
      begin(ctx);
      drawn = createDrawn(pack, skeleton, ctx.view.materials, ctx.view.world);
      foot = ctx.view.feet.add();
      ctx.view.cat = cat;
      if (ctx.test) {
        ctx.test.cat = {
          put(spot, pose) {
            place.put({ on: 'guest', ...spot });
            body.stay(pose);
          },
          play: (name) => body.play(name),
          still: (on) => void (isStill = on),
          body: () => body,
        };
      }
    },

    reset(ctx) {
      begin(ctx);
    },

    event(ctx, event: SimEvent) {
      const heard = heardIn(ctx, event);
      if (heard) mind.hear(toOwn(heard.at), heard.loud);
    },

    frame(ctx, dt) {
      const { view, sim, settings, player } = ctx;
      const { eye } = view;
      const isCalm = settings.get('lessMotion');
      const hour = view.moment.hour ?? sim.state.clock.time / HOUR;
      look(ctx);
      const wasGoing = body.clip?.name === 'jump_down';
      const coming = place.follow({ hour, eye, isQuiet: wasLastGuest(sim.state), isBusy: wasGoing || body.clip?.name === 'jump_up' || hand !== null, isCalm, dt, isTaken: taken });
      nail(ctx);
      if (coming) {
        if (coming.how === 'there') {
          body.stay(coming.pose);
          shade = [...SHADE[coming.pose]];
        } else body.play(coming.how === 'up' ? 'jump_up' : 'jump_down');
        mind.arrive();
        isFresh = true;
      }
      const { spot } = place;
      Object.assign(now, { x: spot.x, y: spot.y, z: spot.z, heading: spot.heading, on: spot.on });
      const isInside = eye.position.z < 0;
      const away = Math.hypot(eye.position.x - now.x, eye.position.z - now.z);
      const watcher = away < 5 ? { eye: toOwn(eye.position), way: wayOf(eye), holds: player?.carry?.held ? toOwn({ x: eye.position.x + 0.45 * Math.sin(player.pose.heading), y: eye.position.y - 0.45, z: eye.position.z + 0.45 * Math.cos(player.pose.heading) }) : null } : null;
      const cries = isStill ? [] : mind.step(dt, { player: watcher, sights: sightsNow(ctx, isInside), dark: view.hour.lamps > 0.3 || hour > 20 || hour < 5.5 ? 1 : 0, isCalm, isWide: spot.isWide });
      const notes = body.step(dt);
      hearIt(ctx, notes);
      for (const cry of cries) voice(ctx, cry === 'meow' ? 'cat_meow' : 'cat_mrrp', 'cat: it greets');
      if (notes.includes('land') && wasLanding(body)) voice(ctx, 'cat_mrrp', 'cat: here it is');
      if (wasGoing && !body.clip) {
        const [x, y, z, turn] = pack.meta.clips.jump_down.leads as [number, number, number, number];
        place.land({ ...toWorld([x, y, z]), heading: spot.heading + turn * DEGREE });
      }
      Object.assign(now, { pose: body.pose, isAsleep: body.pose === 'curl' && body.lids < 0.05, isBusy: body.clip !== null && body.clip.name !== 'wash' });
      dilate(dt, hour);
      feel();
      if (isMarked) view.marks.add(cat);
      else view.marks.delete(cat);
      draw(ctx, eye);
      darken(dt);
    },
  };

  function wayOf(eye: PerspectiveCamera): V3 {
    const { elements: e } = eye.matrixWorld;
    const [c, s] = [Math.cos(place.spot.heading), Math.sin(place.spot.heading)];
    const [x, y, z] = [-(e[8] as number), -(e[9] as number), -(e[10] as number)];
    return [c * x - s * z, y, s * x + c * z];
  }
}

const three = (of: (n: number) => number): V3 => [of(0), of(1), of(2)];
const unit = ([x, y, z]: V3): V3 => {
  const size = Math.hypot(x, y, z) || 1;
  return [x / size, y / size, z / size];
};
const vector = ([x, y, z]: V3): { x: number; y: number; z: number } => ({ x, y, z });
const wasLanding = ({ clip }: Body): boolean => clip?.name === 'jump_up';
