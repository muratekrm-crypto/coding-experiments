/**
 * Everybody on the screen: one batch for all bodies, a row of joints for each of them, and a plan of who is moved in
 * which picture. People far away move less often, but place and pose always change together, so that no foot slides.
 */
import { DataTexture, FloatType, Frustum, Matrix4, RGBAFormat, Sphere, Vector3 } from 'three';
import { materials as specs } from '../../data/index';
import type { Face } from '../../sim/state/faces';
import type { Body } from '../../sim/state/people';
import type { Foot } from '../feet';
import { inkNumber, NO_INK } from '../material/inks';
import { createBatch, type Batch } from '../solids/batch';
import type { Shapes } from '../solids/shapes';
import type { View } from '../view';
import { Actor } from './actor';
import { keepApart, Room } from './apart';
import { createCarry } from './carry';
import type { Brows, Voice } from './face';
import type { Surroundings } from './gaze';
import type { Kit } from './kit';
import { createLooks, dress } from './looks';
import { TICK, type Plan } from './track';

/** Rows of joints that are there from the start; more come when they are needed. */
const ROOM = 64;
/** From these distances on somebody is moved only in every second, third … picture. Seconds stay the same. */
const SELDOM = [11, 17, 24] as const;
/** Metres around the eye within which everybody is where they should be, in sight or not. */
const CLOSE = 2;
/** Seconds after which one looks again who is in whose way. */
const LOOKS = 0.03;
/** Sockets others ask for: they are kept from the last pose, because the puppet is somebody else by then. */
const SOCKETS = ['remark', 'crown', 'glasses', 'grip_l', 'grip_r'] as const;
/** Whoever wears a look may be this much shorter or taller than the person it was made for. */
const SIZES = [0.94, 1.06] as const;

interface Shown {
  actor: Actor;
  row: number;
  parts: number[];
  /** Those of the parts that belong to the head. */
  head: number[];
  face: { id: number; skin: number; mouth: number };
  shades: Foot[];
  highlight: number;
  isHidden: boolean;
  sockets: Map<string, Matrix4>;
}

export interface Crowd {
  readonly actors: ReadonlyMap<number, Actor>;
  /** After every tick. `faces`: what the simulation knows of the strangers among them. */
  tick(tick: number, bodies: Iterable<Body>, plans: Record<number, Plan | undefined>, around: Surroundings, faces?: Record<number, Face>): void;
  /** Before every picture: `alpha` says how much of the next tick has passed. */
  frame(tick: number, alpha: number): void;
  highlight(id: number, isOn: boolean): void;
  show(id: number, isShown: boolean): void;
  lend(id: number | null): void;
  voice(id: number, voice: Voice | null): void;
  brows(id: number, how: Brows): void;
  socket(id: number, name: string, target: Matrix4): boolean;
  clear(): void;
  dispose(): void;
}

/** What else there is where they walk. */
export interface Place {
  /** Metres from here to the nearest thing on the floor, or a wall. */
  freeAt(x: number, z: number): number;
  /** Where the player stands in this picture, or null if one looks from somewhere else. */
  player(): Readonly<{ x: number; z: number }> | null;
}
const NOWHERE: Place = { freeAt: () => Infinity, player: () => null };

export function createCrowd(view: View, kit: Kit, shapes: Shapes, floorAt: (x: number, z: number) => number, { freeAt, player }: Place = NOWHERE): Crowd {
  const { materials, world, casters, passes, marks, feet, touch, eye } = view;
  const { cast, puppet } = kit;
  const size = puppet.rows * 12;
  let matrices = new Float32Array(ROOM * size);
  const uJoints = { value: texture(ROOM) };
  const batch: Batch = createBatch({ name: 'people', shapes, materials, world, casters, passes, marks, mirrored: false, variant: { skinned: true, twoSided: true }, uniforms: { uJoints } });
  const shown = new Map<number, Shown>();
  const actors = new Map<number, Actor>();
  const carry = createCarry(view);
  const free: number[] = [];
  /** Whoever is moved in this picture, and the room each of them takes up. */
  const moved: Shown[] = [];
  const rooms: Room[] = [];
  const mine = new Room();
  let last = 0;
  let looked = 0;
  let rows = 0;
  let pictures = 0;
  /** Whose eyes one looks through. */
  let lent: number | null = null;
  const looks = createLooks(cast.people);
  const mouths = new Map(cast.mouths.map((name, field) => [name, field]));
  const frustum = new Frustum();
  const matrix = new Matrix4();
  const sphere = new Sphere(new Vector3(), 1.15);

  function texture(room: number): DataTexture {
    const made = new DataTexture(matrices, puppet.rows * 3, room, RGBAFormat, FloatType);
    made.name = 'joints of people';
    return made;
  }

  function takeRow(): number {
    const row = free.pop();
    if (row !== undefined) return row;
    if (rows * size === matrices.length) {
      const old = matrices;
      matrices = new Float32Array(old.length * 2);
      matrices.set(old);
      uJoints.value.dispose();
      uJoints.value = texture(matrices.length / size);
    }
    return rows++;
  }

  function add(tick: number, body: Body, known?: Face): Shown {
    const look = looks.of(body, known);
    const { who } = look;
    const person = cast.people[who] as Kit['cast']['people'][string];
    const isItself = who === body.look.split('#')[0] || who === body.person;
    const actor = new Actor(kit, floorAt, who, body, isItself ? 1 : Math.min(SIZES[1], Math.max(SIZES[0], body.height / person.height)));
    const row = takeRow();
    const [parts, head]: [number[], number[]] = [[], []];
    const face = { id: -1, skin: NO_INK, mouth: -1 };
    const worn = dress(person, look.choice);
    for (const [k, { part, shape }] of person.parts.entries()) {
      const how = worn[k];
      if (!how) continue;
      const { inks, pattern } = how;
      const id = batch.add(shapes.get(shape));
      const [first = NO_INK, second = NO_INK, third = NO_INK] = inks.map((ink) => (ink ? inkNumber(ink) : NO_INK));
      batch.setInks(id, first, second, third, pattern ? specs.get(pattern).number : 0);
      batch.setLook(id, 0, 0, 1, row);
      if (part === 'mouth') Object.assign(face, { id, skin: first });
      parts.push(id);
      if (cast.onHead.has(shape)) head.push(id);
      batch.setSeen(id, body.id !== lent || !cast.onHead.has(shape));
    }
    const one: Shown = { actor, row, parts, head, face, shades: [feet.add(), feet.add()], highlight: 0, isHidden: false, sockets: new Map(SOCKETS.map((name) => [name, new Matrix4()])) };
    actor.reset(tick, body);
    shown.set(body.id, one);
    actors.set(body.id, actor);
    draw(one);
    // A look that moves people in steps may leave the next pictures as they are.
    uJoints.value.needsUpdate = true;
    return one;
  }

  function remove(id: number, { row, parts, shades }: Shown): void {
    for (const part of parts) batch.remove(part);
    for (const shade of shades) shade.remove();
    carry.drop(id);
    free.push(row);
    shown.delete(id);
    actors.delete(id);
  }

  function draw({ actor, row, parts, face, shades, sockets, isHidden }: Shown): void {
    actor.pose(matrices, row * size);
    for (const [name, place] of sockets) puppet.socket(name, place).premultiply(actor.place);
    if (isHidden) carry.drop(actor.id);
    else carry.draw(actor);
    for (const part of parts) batch.setPlace(part, actor.place);
    const mouth = mouths.get(actor.face.mouth) ?? mouths.get(actor.person.mouth) ?? 0;
    if (mouth !== face.mouth) {
      face.mouth = mouth;
      batch.setInks(face.id, face.skin, NO_INK, mouth, 0);
    }
    // A soft dark line under each shoe, which fades when it is lifted.
    [actor.feet.l, actor.feet.r].forEach(({ x, z, turn, lift, pitch }, k) => {
      const ahead = 0.045 + 0.03 * Math.max(0, pitch);
      shades[k]?.set((x + Math.sin(turn) * ahead) * actor.size, (z + Math.cos(turn) * ahead) * actor.size, 0.055, 0.2 - 0.1 * Math.min(1, Math.abs(pitch)), turn, 0.95 * Math.max(0, 1 - lift / 0.09), actor.floor);
    });
  }

  const crowd: Crowd = {
    actors,
    tick(tick, bodies, plans, around, faces) {
      const here = new Set<number>();
      for (const body of bodies) {
        here.add(body.id);
        const one = shown.get(body.id);
        if (one) one.actor.tick(tick, body, plans[body.id] ?? null, around);
        else add(tick, body, faces?.[body.id]);
      }
      for (const [id, one] of shown) if (!here.has(id)) remove(id, one);
    },
    frame(tick, alpha) {
      pictures++;
      matrix.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
      frustum.setFromProjectionMatrix(matrix);
      const now = (tick + alpha) * TICK;
      moved.length = rooms.length = 0;
      for (const [id, one] of shown) {
        rooms.push(one.actor.room);
        const { actor } = one;
        const { root, size: tall } = actor;
        sphere.center.set(root.x * tall, 0.9 + actor.floor, root.z * tall);
        const far = sphere.center.distanceTo(eye.position);
        // Whoever nobody sees still walks, but takes long steps in time, unless one can walk into them.
        const every = far < CLOSE || frustum.intersectsSphere(sphere) ? 1 + SELDOM.filter((limit) => far > limit).length : 6;
        const late = now - actor.time;
        if ((pictures + id) % every !== 0 && late < 0.25) continue;
        actor.move(tick, alpha);
        moved.push(one);
      }
      const dt = Math.min(0.25, Math.max(0, now - last));
      const me = player();
      if (me) rooms.push(mine.isPlayer(me, dt));
      looked += dt;
      const isTime = looked >= LOOKS || dt === 0;
      if (isTime) looked = 0;
      keepApart(rooms, dt, freeAt, isTime);
      last = now;
      for (const one of moved) {
        draw(one);
        touch(one.actor.root.z * one.actor.size, 1.2);
      }
      if (moved.length > 0) uJoints.value.needsUpdate = true;
    },
    highlight(id, isOn) {
      const one = shown.get(id);
      if (!one || one.highlight === Number(isOn)) return;
      one.highlight = Number(isOn);
      for (const part of one.parts) batch.setLook(part, one.highlight, 0, 1, one.row);
    },
    brows(id, how) {
      const actor = actors.get(id);
      if (actor) actor.face.brows = how;
    },
    show(id, isShown) {
      const one = shown.get(id);
      if (!one || one.isHidden !== isShown) return;
      one.isHidden = !isShown;
      for (const part of one.parts) batch.show(part, isShown);
      draw(one);
    },
    lend(id) {
      if (id === lent) return;
      for (const part of shown.get(lent ?? -1)?.head ?? []) batch.setSeen(part, true);
      lent = id;
      for (const part of shown.get(lent ?? -1)?.head ?? []) batch.setSeen(part, false);
    },
    voice(id, voice) {
      const actor = actors.get(id);
      if (actor) actor.voice = voice;
    },
    socket(id, name, target) {
      const one = shown.get(id);
      const place = name === 'basket' ? (one?.actor.hasBasketOn ? one.actor.hands.basket : undefined) : name === 'pen' ? one?.actor.hands.pen : one?.sockets.get(name);
      if (place) target.copy(place);
      return place !== undefined;
    },
    clear() {
      for (const [id, one] of shown) remove(id, one);
    },
    dispose() {
      crowd.clear();
      batch.dispose();
      uJoints.value.dispose();
    },
  };
  return crowd;
}
