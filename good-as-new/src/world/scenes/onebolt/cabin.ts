/**
 * The inside of the car as one sees it with an arm through the window. The pack's own dashboard is
 * made for a car that drives past; here one looks at it for a quarter of the game, so the wheel and
 * the dials are made anew and the rest gets what a dashboard has. Seats, wheel and what lies about
 * are different in every car (`Inside`).
 */
import { BufferAttribute, BufferGeometry, Matrix4, Mesh, Object3D } from 'three';
import type { Model } from '../../../hands/model.ts';
import type { Signals } from '../../../sim/index.ts';
import { all, block, cut, ring, tube, turned } from '../../corner/shape.ts';
import type { P3, Shape } from '../../corner/shape.ts';
import { craftIndex } from '../../render/craft.ts';
import { mergeStill } from '../../render/merge.ts';
import type { StillPart } from '../../render/merge.ts';
import type { SceneMaterial } from '../../render/materials.ts';
import { colourIndex } from '../../render/palette.ts';
import type { ColourName, SlotName, Slots } from '../../render/palette.ts';
import type { Stage } from '../../render/stage.ts';
import { LEFT, NECK, RIDERS, nodding } from './belongings.ts';
import type { Left, Rider } from './belongings.ts';
import { facing } from './facing.ts';

/** What makes the cabin somebody's. */
export interface Inside {
  readonly seats: ColourName;
  readonly piping: ColourName;
  readonly wheel: ColourName;
  /** What rides on the dashboard, and what somebody has left on the seat beside the driver. */
  readonly rider: Rider;
  readonly left: Left;
}
/** Where that is, turned so that one knows from the window what it is. */
const RIDES = { at: [0.12, 0.918, -0.452], turn: -56 } as const;
const LIES = { at: [0.25, 0.497, -0.035], turn: -38 } as const;

/** Its middle, how far it leans back in degrees, and how large it is. `thick` is the rim. */
export const WHEEL = { at: [-0.34, 0.85, -0.154], tilt: 56.4, r: 0.197, thick: 0.0104 } as const;
const DIALS: readonly P3[] = [[-0.41, 0.905, -0.3135], [-0.27, 0.905, -0.3135]];
/** Everything of the pack in here that isn't soft goes: wheel, dials, needles. */
const GONE = { low: [-0.56, 0.63, -0.325], high: [-0.125, 1.045, -0.04] } as const;

/** What is left of the pack's cabin. */
function rest(model: Model): BufferGeometry {
  const whole = model.geometry('cabin');
  const [position, mat] = [whole.getAttribute('position'), whole.getAttribute('mat')];
  const soft = craftIndex('vinyl');
  const goes = (v: number): boolean => mat.getX(v) !== soft && [position.getX(v), position.getY(v), position.getZ(v)]
    .every((x, k) => x > GONE.low[k]! && x < GONE.high[k]!);
  return only(whole, (corners) => !corners.every(goes));
}

const SEATS = ['slot:seat_driver', 'slot:seat_passenger', 'slot:seat_rear'] as const;
const DOORS = ['fl', 'fr', 'rl', 'rr'] as const;
/** Metres the cards stand further in than on the first body. */
const CARD = 0.032;

/** Seats, and what the doors wear inside. The body of the car has neither until task 1.05 is done. */
function upholstery(model: Model): StillPart[] {
  const soft = craftIndex('vinyl');
  model.pose('open');
  for (const door of ['door:fr', 'door:rl', 'door:rr', 'door:boot']) model.rest(door);
  // The doors of the new body are as deep as their frames, so the cards go in front of those.
  const cards = DOORS.flatMap((door) => model.parts([`slot:door_${door}`], null).map((part) => {
    const mat = part.geometry.getAttribute('mat');
    const inward = new Matrix4().makeTranslation(door.endsWith('r') ? -CARD : CARD, 0, 0);
    return {
      ...part, matrix: part.matrix === undefined ? inward : inward.premultiply(part.matrix),
      geometry: only(part.geometry, (corners) => corners.every((v) => mat.getX(v) === soft)),
    };
  }));
  return [...model.parts(SEATS, null), ...cards];
}

/** The same in the colours that a car can choose: one colour of the pack for each of these slots. */
function choosing(geometry: BufferGeometry, slots: Partial<Readonly<Record<ColourName, SlotName>>>): BufferGeometry {
  const mat = geometry.getAttribute('mat');
  const numbers = new Map(Object.entries(slots).map(([colour, slot]) => [colourIndex(colour as ColourName), colourIndex(slot)]));
  for (let i = 0; i < mat.count; i++) mat.setY(i, numbers.get(mat.getY(i)) ?? mat.getY(i));
  return geometry;
}

/** The triangles whose three corners pass. */
function only(whole: BufferGeometry, passes: (corners: readonly number[]) => boolean): BufferGeometry {
  const index = whole.index!;
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (passes(corners)) kept.push(...corners);
  }
  const geometry = new BufferGeometry();
  for (const [name, attribute] of Object.entries(whole.attributes)) geometry.setAttribute(name, attribute);
  return geometry.setIndex(new BufferAttribute(new Uint32Array(kept), 1));
}

function wheel(): Shape {
  const { r } = WHEEL;
  const around = (radius: number, from: number, to: number, n: number, y = 0): P3[] =>
    Array.from({ length: n }, (_, i) => {
      const a = from + ((to - from) * i) / (n - 1);
      return [Math.sin(a) * radius, y, Math.cos(a) * radius];
    });
  const whole = around(r, 0, Math.PI * 2, 65).slice(0, 64);
  // Hollows for the fingers, on the inside where one doesn't see them and feels them.
  const rim = tube(whole, (t) => 0.0098 + 0.0006 * Math.sin(t * Math.PI * 2 * 48), { segments: 12, steps: 3, loop: true }).of('bakelite', 'extra', 0.25);
  const spoke = (side: 1 | -1): Shape => tube([[side * 0.03, -0.022, -0.004], [side * 0.09, -0.021, -0.012], [side * (r - 0.003), -0.001, -0.02]],
    (t) => 0.0125 - 0.003 * t, { segments: 12, steps: 8, flat: 0.5 }).of('bakelite', 'extra', 0.25);
  // The ring one blows the horn with: half a circle, towards the driver's knees.
  const horn = tube(around(0.118, -1.72, 1.72, 28, -0.012), 0.0031, { segments: 8, steps: 3 }).of('chrome', 'chrome');
  const foot = (a: number): Shape => tube([[0, -0.02, 0], [Math.sin(a) * 0.118, -0.012, Math.cos(a) * 0.118]], 0.0026, { segments: 6 }).of('chrome', 'chrome');
  const hub = all(
    turned([[0.05, -0.085], [0.046, -0.04], [0.039, -0.026], [0.032, -0.014], [0.029, -0.012]], { segments: 36 }).of('bakelite', 'extra', 0.25),
    turned([[0.029, -0.014], [0.0285, -0.008], [0.026, -0.0065], [0.0245, -0.0075]], { segments: 36 }).of('chrome', 'chrome'),
    turned([[0.025, -0.009], [0.018, -0.0062], [0, -0.0045]], { segments: 32 }).of('resin', 'tomato', 0.4),
  );
  // A bird, small and round, as on the front of the car.
  const bird = cut([[-0.012, 0.002], [-0.009, -0.006], [0.001, -0.0085], [0.0085, -0.004], [0.0095, 0.002], [0.014, 0.0045], [0.0085, 0.0065], [0.005, 0.0085], [0.001, 0.004]], 0.002, { round: 0.0006 })
    .at(0, 0, 0, 90, 0, 0).at(0, -0.004, 0).of('chrome', 'chrome');
  return all(rim, spoke(1), spoke(-1), horn, foot(-1.45), foot(1.45), hub, bird).at(0, 0, 0, WHEEL.tilt).at(...WHEEL.at);
}

/** `from` and `to` in degrees, clockwise from straight up. */
const SWEEP = { from: -125, to: 125 } as const;

function dial(red: readonly [number, number]): Shape {
  const marks: Shape[] = [];
  const mark = (a: number, long: number, wide: number, colour: 'ink' | 'red', r = 0.0445): void => {
    marks.push(block(wide, long, 0.0009, { round: 0, bow: 0 }).at(0, r - long / 2, 0.0012).at(0, 0, 0, 0, 0, -a).of('paper', colour));
  };
  for (let i = 0; i <= 20; i++) {
    const share = i / 20;
    const a = SWEEP.from + (SWEEP.to - SWEEP.from) * share;
    mark(a, i % 4 === 0 ? 0.0105 : 0.0055, i % 4 === 0 ? 0.0021 : 0.0011, 'ink');
    if (share >= red[0] && share <= red[1]) mark(a, 0.0028, 0.0075, 'red', 0.0482);
  }
  return all(
    facing([[0.0495, 0.0015], [0.052, 0.0062], [0.0555, 0.0066], [0.0585, 0.003], [0.059, -0.012]], { segments: 48 }).of('chrome', 'chrome'),
    facing([[0, 0.0008], [0.05, 0.0004]], { segments: 40, round: 0 }).of('enamel', 'cream'),
    ...marks,
  );
}

const needle = (): Shape => all(
  cut([[-0.0016, -0.012], [0.0016, -0.012], [0.0007, 0.0375], [-0.0007, 0.0375]], 0.0012, { round: 0.0003 }).at(0, 0, 0.003).of('paint', 'red'),
  facing([[0, 0.0062], [0.0045, 0.0055], [0.006, 0.003], [0.006, 0.001]], { segments: 18 }).of('bakelite', 'bakelite_black'),
);

/** What a dashboard has: a bright line along its edge, a wireless, a box for gloves that never held any. */
function trimmings(): Shape {
  const edge: P3[] = [[-0.678, 0.7625, -0.3435], [-0.408, 0.7805, -0.3435], [-0.136, 0.7905, -0.3435], [0.136, 0.7905, -0.3435], [0.408, 0.7805, -0.3435], [0.678, 0.7625, -0.3435]];
  const line = tube(edge, 0.0031, { segments: 8, steps: 4 }).of('chrome', 'chrome');
  const round = (x: number, y: number, r: number): Shape => facing([[0, 0.016], [r * 0.8, 0.0155], [r, 0.012], [r, 0]], { segments: 22 }).at(x, y, -0.34).of('bakelite', 'cream', 0.2);
  const radio = all(
    block(0.2, 0.062, 0.012, { round: 0.004, bow: 0 }).at(0, 0.86, -0.336).of('bakelite', 'bakelite_brown', 0.2),
    block(0.112, 0.03, 0.006, { round: 0.002, bow: 0 }).at(0, 0.866, -0.3315).of('enamel', 'cream'),
    block(0.0016, 0.024, 0.002, { round: 0, bow: 0 }).at(-0.018, 0.866, -0.3278).of('paint', 'red'),
    ...Array.from({ length: 9 }, (_, i) => block(0.0011, i % 2 === 0 ? 0.0085 : 0.005, 0.0012, { round: 0, bow: 0 }).at(-0.044 + i * 0.011, 0.8745, -0.3282).of('paper', 'ink')),
    round(-0.078, 0.862, 0.0125), round(0.078, 0.862, 0.0125),
  );
  const lid = ring(1, 4, Math.PI / 4).map(([x, y]): readonly [number, number] => [x * 0.155 * Math.SQRT1_2 * 1.42, y * 0.045 * Math.SQRT1_2 * 1.42]);
  const gloves = all(
    cut(lid, 0.008, { round: 0.003, corner: 0.012 }).at(0.42, 0.845, -0.338).of('vinyl', 'oil_black'),
    facing([[0, 0.012], [0.006, 0.011], [0.0085, 0.006], [0.0085, 0]], { segments: 18 }).at(0.42, 0.868, -0.333).of('chrome', 'chrome'),
  );
  return all(line, radio, gloves);
}

export class Cabin {
  /** The sheet metal in here is painted with the car, and the rest as somebody has ordered it. */
  readonly #paint: SceneMaterial;
  readonly #needles: readonly Object3D[];
  readonly #at = [0, 0];
  readonly #things: Mesh;
  readonly #head: Mesh;
  readonly #nod = { at: 0, speed: 0, side: 0, aside: 0 };
  #time = 0;

  constructor(stage: Stage, body: Model) {
    const metal = stage.materials.set();
    const home = new Object3D();
    home.name = 'cabin';
    this.#paint = stage.materials.set({ slots: body.pack.slots });
    const seats = choosing(mergeStill(upholstery(body), stage.book), { walnut: 'cloth_a', beige: 'cloth_b' });
    home.add(new Mesh(rest(body), this.#paint), new Mesh(seats, this.#paint));
    home.add(new Mesh(all(
      wheel(), trimmings(), ...DIALS.map((at, i) => dial(i === 0 ? [0.8, 1] : [0, 0.1]).at(...at)),
    ).geometry(), this.#paint));
    this.#things = new Mesh(new BufferGeometry(), metal);
    this.#head = new Mesh(nodding().geometry(), metal);
    this.#head.position.set(...NECK);
    const rides = new Object3D();
    rides.position.set(...RIDES.at);
    rides.rotation.y = (RIDES.turn * Math.PI) / 180;
    rides.add(this.#head);
    home.add(this.#things, rides);
    const hand = needle().geometry();
    this.#needles = DIALS.map((at) => {
      const one = new Object3D();
      one.position.set(...at);
      one.add(new Mesh(hand, metal));
      home.add(one);
      return one;
    });
    this.#fill('rose', 'blanket');
    stage.join(home, { still: false });
  }

  /** Somebody else's car, painted like this outside. */
  dress(slots: Slots, { seats, piping, wheel, rider, left }: Inside): void {
    this.#paint.slots = { ...slots, cloth_a: seats, cloth_b: piping, extra: wheel };
    this.#fill(rider, left);
  }

  #fill(rider: Rider, left: Left): void {
    this.#things.geometry.dispose();
    this.#things.geometry = all(
      RIDERS[rider]().at(0, 0, 0, 0, RIDES.turn).at(...RIDES.at), LEFT[left]().at(0, 0, 0, 0, LIES.turn).at(...LIES.at),
    ).geometry();
    this.#head.visible = rider === 'dog';
    Object.assign(this.#nod, { at: 0, speed: 0, side: 0, aside: 0 });
  }

  /** The petrol wakes up with the key. Nothing here says what is wrong. */
  step(dt: number, on: boolean, { shake }: Signals): void {
    this.#time += dt;
    const goals = [0, on ? 0.42 : 0];
    this.#needles.forEach((one, i) => {
      this.#at[i]! += (goals[i]! - this.#at[i]!) * (1 - Math.exp(-dt / 0.45));
      const shivers = shake.amp * 0.02 * Math.sin(this.#time * (31 + i * 7)) * Math.sin(this.#time * 13);
      const share = Math.max(0, this.#at[i]! + (i === 0 ? Math.abs(shivers) : shivers));
      one.rotation.z = -((SWEEP.from + (SWEEP.to - SWEEP.from) * share) * Math.PI) / 180;
    });
    if (this.#head.visible) this.#nods(dt, shake.amp);
  }

  /** A head on a spring says yes to everything, twice a second, and goes on for a while when the engine has stopped. */
  #nods(dt: number, amp: number): void {
    const nod = this.#nod;
    const steps = Math.max(1, Math.ceil(dt * 120));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const t = this.#time - dt + h * (i + 1);
      const pushed = amp * (Math.sin(t * 13.4) + 0.6 * Math.sin(t * 15.1 + 1) + 0.5 * Math.sin(t * 3.7));
      nod.speed += (-nod.at * 190 - nod.speed * 1.5 + pushed * 26) * h;
      nod.at += nod.speed * h;
      nod.aside += (-nod.side * 120 - nod.aside * 1.7 + amp * 9 * Math.sin(t * 10.3 + 2)) * h;
      nod.side += nod.aside * h;
    }
    this.#head.rotation.set(Math.max(-0.3, Math.min(0.42, nod.at + 0.05)), 0, Math.max(-0.2, Math.min(0.2, nod.side)));
  }
}
