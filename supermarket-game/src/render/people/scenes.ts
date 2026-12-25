/**
 * People who are led about without a simulation, by a few lines with the same legs as src/sim/nav/legs.ts: for the stage
 * `people`, and for tests that measure how the feet stand. No three.js here.
 */
import { headingTo, turnBetween } from '../../shared/heading';
import type { Body, Gesture, GestureKind } from '../../sim/state/people';
import type { Unit } from '../../sim/state/goods';
import { chance } from './manner';

export const SCENES = ['line', 'crowd', 'gestures', 'eight', 'legs', 'shelf', 'faces'] as const;
export type SceneName = (typeof SCENES)[number];

export interface SceneOptions {
  /** Metres per second, for whoever walks. */
  speed?: number;
  /** Who plays, where only one does, and with what in the left hand. `commuter_cape#2,1` has the second and the first choice of the two rows of `vary`. */
  look?: string;
  /** `line`: who stands in it, and six metres away, instead of the first fourteen. */
  looks?: readonly string[];
  carries?: 'basket' | 'bag';
  /** `gestures`: metres between the rows, so that one can look at somebody from the side. */
  apart?: number;
  /** `faces`: where somebody stands, and which way they look; `line`: only the way. */
  x?: number;
  z?: number;
  heading?: number;
  /** `faces`: how high above the floor the eyes are that one looks into. */
  eyes?: number;
}

/** A small play: who is in it, from where it is best seen, and what happens in every tick. */
export interface Scene {
  bodies: Map<number, Body>;
  camera: { pos: [number, number, number]; look: [number, number, number]; fov: number };
  lead(tick: number): void;
}

const DT = 0.1;
const FIRST = 90_000;
const LOOKS = [
  'fenwick', 'halloran', 'lind', 'brandt', 'commuter_case', 'pensioner_bag', 'parent_jumper', 'child_satchel', 'commuter_bag', 'pensioner_stick', 'parent_scarf', 'child_plaits', 'commuter_cape',
  'child_sister', 'pensioner_cook', 'commuter_swing', 'parent_wrap', 'child_puddles', 'pensioner_swimmer', 'commuter_clocks', 'parent_launderette', 'child_swimbag', 'pensioner_nets',
  'commuter_crane', 'parent_duffle', 'pensioner_pilot',
];
/** So many of them stand in one picture, unless it is said who. */
const ROW = 14;
/** Shopping of all sizes. */
const GOODS = [
  'lollops_corn_leaps', 'vob_garden_peas', 'olio_fronda_olive_oil', 'perlman_milk_chocolate', 'bramble_end_honey', 'fennimore_breakfast_tea',
  'tidewell_sardines_in_oil', 'millrace_sugar', 'ridolina_macaroni',
];
const unit = (number: number): Unit => ({ product: GOODS[number % GOODS.length] as string, best: null, sticker: null, slot: null });

function add(bodies: Scene['bodies'], more: Partial<Body>): Body {
  const id = FIRST + bodies.size;
  const body: Body = {
    id, role: 'shopper', person: null, look: LOOKS[(id - FIRST) % LOOKS.length] as string, x: 0, z: 2, heading: 0, speed: 0, gait: 'stand', course: 0, pace: 1.2, waitsFor: null,
    radius: 0.28, height: 1.7, eye: 1.6, gesture: null, hands: { left: null, right: null }, mood: 0, ...more,
  };
  bodies.set(id, body);
  return body;
}

/** One tick towards a point, with the legs of src/sim/nav/legs.ts. True when it is there. */
function lead(body: Body, x: number, z: number, isLast: boolean, facing: number | null = null): boolean {
  const far = Math.hypot(x - body.x, z - body.z);
  const isThere = far < (isLast ? 0.04 : 0.35);
  const error = isThere && isLast ? (facing === null ? 0 : turnBetween(body.heading, facing)) : turnBetween(body.heading, headingTo(body, { x, z }));
  const most = body.speed < 0.3 ? 3.6 : 2.4;
  body.heading += Math.max(-most * DT, Math.min(most * DT, error * 0.45));
  const wanted = isThere && isLast ? 0 : Math.abs(error) > 0.95 && body.speed < 0.35 ? 0 : Math.min(body.pace * Math.max(0.3, Math.cos(Math.min(1.4, error))), isLast ? Math.sqrt(2 * 2.6 * far) : 9);
  body.speed = wanted > body.speed ? Math.min(wanted, body.speed + 0.18) : Math.max(wanted, body.speed - 0.26);
  const step = Math.min(body.speed * DT, isLast ? far : 9);
  body.x += Math.sin(body.heading) * step;
  body.z += Math.cos(body.heading) * step;
  body.course = body.heading;
  body.gait = body.speed > 0.03 ? 'walk' : Math.abs(error) > 0.05 ? 'turn' : 'stand';
  return isThere && (!isLast || (body.speed < 0.05 && Math.abs(error) < 0.06));
}

/** Six things on the arm or in the hand. */
const laden = (kind: 'basket' | 'bag'): Partial<Body> => ({ hands: { left: { kind, goods: Array.from({ length: 6 }, (_, k) => unit(k * 2 + 1)) }, right: null } });

const gesture = (tick: number, kind: GestureKind, seconds: number | null, target: Gesture['target'] = null): Gesture => ({ kind, start: tick, duration: seconds === null ? null : Math.round(seconds * 10), target });

type Maker = (bodies: Scene['bodies'], options: SceneOptions & { speed: number }) => Omit<Scene, 'bodies'>;

const makers: Record<SceneName, Maker> = {
  line(bodies, { looks = LOOKS.slice(0, ROW), heading = 0 }) {
    const middle = 5.9;
    looks.forEach((look, k) => add(bodies, { look, x: middle + (k - (looks.length - 1) / 2) * 0.75, z: 2.2, heading, mood: (2 * k) / Math.max(1, looks.length - 1) - 1 }));
    const far = Math.max(6, looks.length * 0.53);
    return { camera: { pos: [middle, 1.6, 2.2 + far], look: [middle, 0.95, 2.2], fov: 44 }, lead() {} };
  },

  crowd(bodies) {
    const [left, right] = [-1.5, 14];
    const seed = 7;
    let count = 0;
    const next = () => chance(seed, count++);
    const goals = new Map<number, { x: number; z: number; rests: number }>();
    for (let k = 0; k < 60; k++) {
      const body = add(bodies, { x: left + next() * (right - left), z: 0.9 + next() * 2.4, heading: next() * 6, pace: 0.7 + next() * 0.9, mood: next() * 2 - 1, hands: { left: next() < 0.4 ? { kind: 'basket', goods: Array.from({ length: Math.floor(next() * 9) }, (_, n) => unit(k + n * 4)) } : null, right: null } });
      goals.set(body.id, { x: body.x, z: body.z, rests: Math.floor(next() * 60) });
    }
    return {
      camera: { pos: [6.2, 2.1, 9.4], look: [6.2, 0.8, 1.8], fov: 60 },
      lead() {
        for (const body of bodies.values()) {
          const goal = goals.get(body.id) as { x: number; z: number; rests: number };
          if (goal.rests > 0) {
            goal.rests--;
            lead(body, body.x, body.z, true, body.heading);
            if (goal.rests === 0) Object.assign(goal, { x: left + next() * (right - left), z: 0.9 + next() * 2.4 });
          } else if (lead(body, goal.x, goal.z, true)) goal.rests = 20 + Math.floor(next() * 60);
        }
      },
    };
  },

  gestures(bodies, { look, apart = 0 }) {
    const kinds: [GestureKind, number, Gesture['target']][] = [
      ['reach', 0.9, { x: 0, y: 1.72, z: 0.55 }], ['reach', 0.7, { x: 0, y: 1.1, z: 0.55 }], ['reach', 1.2, { x: 0, y: 0.25, z: 0.5 }], ['put', 0.6, null], ['pay', 2.4, { x: 0, y: 0.95, z: 0.55 }],
      ['talk', 3, null], ['wave', 2, null], ['sigh', 1.5, null], ['look', 1.2, null], ['kneel', 3, null],
      ['sign', 0.8, { x: -0.05, y: 0.95, z: 0.55 }], ['receive', 0.9, { x: -0.05, y: 1.1, z: 0.5 }], ['nod', 1.1, null], ['point', 1.5, { x: 0, y: 0.93, z: 0.6 }], ['shake', 0.9, null],
      ['sweep', 3.5, null],
    ];
    kinds.forEach((_, k) => add(bodies, { look: look ?? (LOOKS[k % 2] as string), x: 2 + k * 0.95, z: 2 + (k % 3) * apart, mood: 0.2, hands: { left: k < 4 ? { kind: 'basket', goods: [] } : null, right: null } }));
    return {
      camera: { pos: [9.2, 1.6, 11.3], look: [9.2, 0.85, 2], fov: 49 },
      lead(tick) {
        kinds.forEach(([kind, seconds, target], k) => {
          const body = bodies.get(FIRST + k) as Body;
          if ((tick + k * 7) % 45 !== 5) return;
          body.gesture = gesture(tick, kind, seconds, target && { x: body.x + target.x, y: target.y, z: body.z + target.z });
        });
      },
    };
  },

  eight(bodies, { speed, look, carries }) {
    const body = add(bodies, { x: 6, z: 2, pace: speed, heading: Math.PI / 2, ...(look ? { look } : {}), ...(carries ? laden(carries) : {}) });
    let at = 0;
    return {
      camera: { pos: [6, 1.62, 6.4], look: [6, 0.8, 2], fov: 52 },
      lead() {
        // Two circles that touch in the middle.
        const size = 1.05;
        at += (body.speed * DT) / size;
        const point = (angle: number) => {
          const round = ((angle % (4 * Math.PI)) + 4 * Math.PI) % (4 * Math.PI);
          return round < 2 * Math.PI ? { x: 6 + size * (1 - Math.cos(round)), z: 2 + size * Math.sin(round) } : { x: 6 - size * (1 - Math.cos(round)), z: 2 + size * Math.sin(round) };
        };
        const { x, z } = point(at + 0.45);
        lead(body, x, z, false);
        body.pace = speed;
      },
    };
  },

  legs(bodies, { speed, look, carries }) {
    const body = add(bodies, { x: 4, z: 2, pace: speed, heading: 0, ...(look ? { look } : {}), ...(carries ? laden(carries) : {}) });
    const ways = [{ x: 7.5, z: 2, facing: Math.PI / 2 }, { x: 7.5, z: 2, facing: -Math.PI / 2 }, { x: 4, z: 2, facing: -Math.PI / 2 }, { x: 4, z: 2, facing: 0.2 }];
    let way = 0;
    let rests = 8;
    return {
      camera: { pos: [5.75, 1.55, 6.2], look: [5.75, 0.85, 2], fov: 50 },
      lead() {
        if (rests-- > 0) return;
        const { x, z, facing } = ways[way % ways.length] as (typeof ways)[number];
        rests = 0;
        if (!lead(body, x, z, true, facing)) return;
        way++;
        rests = 9;
      },
    };
  },

  shelf(bodies, { look }) {
    // In front of the first shelf of the preset, which stands against the back wall.
    const heights = [1.72, 1.45, 1.12, 0.8, 0.52, 0.22];
    const body = add(bodies, { x: 1.5, z: -4.95, heading: Math.PI, hands: { left: { kind: 'basket', goods: [] }, right: null }, ...(look ? { look } : {}) });
    let turn = 0;
    return {
      camera: { pos: [3.3, 1.6, -4.72], look: [1.45, 0.95, -5.15], fov: 50 },
      lead(tick) {
        const y = heights[turn % heights.length] as number;
        const long = y > 1.5 ? 0.9 : y < 0.6 ? 1.2 : 0.7;
        const part = tick % 40;
        if (part === 3) body.gesture = gesture(tick, 'reach', long, { x: 1.5 + ((turn * 0.23) % 0.7) - 0.35, y, z: -5.5 });
        if (part === 3 + Math.round(long * 10)) {
          body.gesture = gesture(tick, 'put', y < 0.6 ? 1 : 0.6);
          if (body.hands.left?.kind === 'basket') {
            if (body.hands.left.goods.length === GOODS.length) body.hands.left.goods.length = 0;
            body.hands.left.goods.push(unit(turn));
          }
        }
        if (part === 39) turn++;
      },
    };
  },

  faces(bodies, { look, x = 6.4, z = -2.95, heading = Math.PI, eyes = 1.5 }) {
    // Where customers stand while they pay: the window is behind them, and we are the clerk. With other numbers anywhere else.
    add(bodies, { x, z, heading, ...(look ? { look } : {}) });
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    return { camera: { pos: [x + sin * 0.95, eyes + 0.1, z + cos * 0.95], look: [x, eyes, z], fov: 40 }, lead() {} };
  },
};

export function createScene(name: SceneName, { speed = 1.2, ...more }: SceneOptions = {}): Scene {
  const bodies: Scene['bodies'] = new Map();
  return { ...makers[name](bodies, { speed, ...more }), bodies };
}
