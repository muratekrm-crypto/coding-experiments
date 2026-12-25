/**
 * The dials and everything that glows. A needle is a thing of brass on a spring: it swings past its
 * mark, comes back, and trembles with the engine. A lamp is a wire that takes a moment to get hot.
 */
import { BufferAttribute, BufferGeometry, Mesh, Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { Signals } from '../../sim/index.ts';
import type { Materials, SceneMaterial } from '../render/materials.ts';
import { GLOWS, colourIndex, craftIndex } from '../render/vertex.ts';
import type { ColourName } from '../render/vertex.ts';
import type { Rig } from './rig.ts';
import { clamp, ease, mix } from './sums.ts';

const TAU = 2 * Math.PI;
type Dial = keyof Signals['needles'];
/** Swings a second, and how soon that dies down. The one for the heat hangs on a slow wire. */
const DIALS: Readonly<Record<Dial, { hz: number; dies: number; trembles: number }>> = {
  temp: { hz: 0.5, dies: 1, trembles: 0.002 },
  charge: { hz: 2.6, dies: 0.42, trembles: 0.012 },
  oil: { hz: 2.1, dies: 0.5, trembles: 0.014 },
  fuel: { hz: 0.45, dies: 0.9, trembles: 0.003 },
  speed: { hz: 1.7, dies: 0.45, trembles: 0.01 },
};

interface Needle {
  dial: Dial;
  node: Object3D;
  rest: Quaternion;
  axis: Vector3;
  /** Degrees at both ends of the scale. */
  ends: readonly [number, number];
  at: number;
  speed: number;
}

/** What only whoever sits at the wheel can say, or plays the wireless. The simulation knows nothing of it. */
export type Said = 'brake' | 'turn_l' | 'turn_r' | 'taxi' | 'radio' | 'cabin';
/**
 * Nodes that light up: how bright they get, and by which lamp of the signals or by whose word. A name
 * may go on with the side it is on: `glow:head_l`, `glow:turn_rl`.
 */
const LIT = {
  charge: { by: ['charge'], power: 4 }, oil: { by: ['oil'], power: 4 }, hand: { by: ['hand'], power: 4 },
  head: { by: ['head'], power: 9 }, tail: { by: ['head'], power: 2.2 }, plate: { by: ['head'], power: 2 },
  brake: { by: ['brake'], power: 5 }, taxi: { by: ['taxi'], power: 2.5 },
  turn_l: { by: ['turn_l'], power: 5 }, turn_r: { by: ['turn_r'], power: 5 },
  /** The green one on the board, for both sides. */
  turn: { by: ['turn_l', 'turn_r'], power: 4 },
  radio: { by: ['radio'], power: 0.7 }, clocks: { by: ['head'], power: 1.4 }, cabin: { by: ['cabin'], power: 3 },
} as const satisfies Readonly<Record<string, { by: readonly (keyof Signals['lamps'] | Said)[]; power: number }>>;
type Light = keyof typeof LIT;

/** `turn_fl` and `turn_rl` go together, and so do both headlamps. */
function lightOf(name: string): Light | null {
  const plain = name.replace(/^turn_[fr]([lr])$/, 'turn_$1').replace(/^(head|tail|brake)_[lr]$/, '$1');
  return plain in LIT ? (plain as Light) : null;
}

interface Lamp {
  what: Light;
  mesh: Mesh<BufferGeometry, SceneMaterial>;
  /** The part it sits in, if somebody can take that out. */
  slot: string | null;
  now: number;
}

export class Gauges {
  readonly #needles: Needle[] = [];
  readonly #lamps: Lamp[] = [];
  readonly #said: Record<Said, number> = { brake: 0, turn_l: 0, turn_r: 0, taxi: 0, radio: 0, cabin: 0 };
  /** Needles and warning lamps that the models don't have. */
  readonly missing: string[] = ['glow:charge', 'glow:oil', 'glow:hand'];

  constructor(rig: Rig, materials: Materials) {
    for (const dial of Object.keys(DIALS) as Dial[]) {
      const node = rig.node(`needle:${dial}`);
      if (node === null) {
        this.missing.push(`needle:${dial}`);
        continue;
      }
      const { axis = [0, 0, 1], ends = [-45, 45] } = node.userData as { axis?: readonly [number, number, number]; ends?: readonly [number, number] };
      this.#needles.push({ dial, node, rest: node.quaternion.clone(), axis: new Vector3(...axis), ends, at: 0, speed: 0 });
    }
    // Where a model brings no bulbs along, a small round of light stands for each.
    for (const [slot, what, colour, r, z] of [
      ['lamp_fl', 'head', 'glow_warm', 0.07, -0.006], ['lamp_fr', 'head', 'glow_warm', 0.07, -0.006],
      ['lamp_rl', 'tail', 'glow_red', 0.03, 0.021], ['lamp_rr', 'tail', 'glow_red', 0.03, 0.021],
    ] as const) {
      const node = rig.node(`slot:${slot}`);
      if (node === null || glows(node, what)) continue;
      const mesh = new Mesh(disc(r, z, colour), materials.set({ glow: 0 }));
      node.add(mesh);
      this.#light({ what, mesh, slot, now: 0 });
    }
  }

  /** A node of a model that glows by itself, by its name behind `glow:`. False if nobody knows what it is for. */
  adopt(name: string, mesh: Mesh<BufferGeometry, SceneMaterial>, material: SceneMaterial): boolean {
    const what = lightOf(name);
    if (what === null) return false;
    mesh.material = material;
    const known = this.missing.indexOf(`glow:${name}`);
    if (known >= 0) this.missing.splice(known, 1);
    let above: Object3D | null = mesh.parent;
    while (above !== null && !above.name.startsWith('slot:')) above = above.parent;
    this.#light({ what, mesh, slot: above?.name.slice('slot:'.length) ?? null, now: 0 });
    return true;
  }

  /** The foot on the brake, an indicator that is on just now, the sign on the roof, the wireless: 0 dark, 1 bright. */
  say(what: Said, much: number): void {
    this.#said[what] = much;
  }

  #light(lamp: Lamp): void {
    lamp.mesh.name = `lit ${lamp.what}`;
    lamp.mesh.visible = false;
    lamp.mesh.raycast = () => {};
    this.#lamps.push(lamp);
  }

  get lamps(): readonly { slot: string | null; now: number; mesh: Object3D }[] {
    return this.#lamps;
  }

  /** How bright the headlamp or tail lamp in a slot is right now, 0 to 1. */
  lit(slot: string): number {
    for (const one of this.#lamps) if (one.slot === slot && (one.what === 'head' || one.what === 'tail') && one.mesh.visible) return one.now;
    return 0;
  }

  /** `fresh`: nobody has looked for a while, so they simply are where they belong. */
  update({ needles, lamps, shake, crank, rpm }: Signals, dt: number, fresh: boolean): void {
    for (const one of this.#needles) {
      const { hz, dies, trembles } = DIALS[one.dial];
      const goal = needles[one.dial];
      if (fresh) [one.at, one.speed] = [goal, 0];
      const steps = Math.max(1, Math.ceil(dt * 120));
      const [h, w] = [dt / steps, TAU * hz];
      for (let k = 0; k < steps; k++) {
        one.speed += (w * w * (goal - one.at) - 2 * dies * w * one.speed) * h;
        one.at += one.speed * h;
        // There is a small pin at both ends of the scale.
        if (one.at < -0.02 || one.at > 1.02) [one.at, one.speed] = [clamp(one.at, -0.02, 1.02), -0.3 * one.speed];
      }
      const shiver = rpm > 60 ? trembles * (0.3 + shake.amp) * (Math.sin(TAU * crank) + 0.6 * Math.sin(TAU * 2 * crank + 1)) : 0;
      const angle = (mix(one.ends[0], one.ends[1], one.at + shiver) * Math.PI) / 180;
      one.node.quaternion.copy(one.rest).multiply(turn.setFromAxisAngle(one.axis, angle));
    }
    for (const one of this.#lamps) {
      const { by, power } = LIT[one.what];
      let goal = 0;
      for (const what of by) goal = Math.max(goal, what in lamps ? lamps[what as keyof typeof lamps] : this.#said[what as Said]);
      one.now = fresh ? goal : ease(one.now, goal, dt, goal > one.now ? 0.05 : 0.09);
      one.mesh.visible = one.now > 0.01;
      // A wire that glows a little less gives much less light.
      if (one.mesh.visible) one.mesh.material.glow = power * one.now ** 1.8;
    }
  }

  dispose(): void {
    for (const { mesh } of this.#lamps) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
const turn = new Quaternion();

/** Whether a model brings a light of its own for this lamp. */
function glows(slot: Object3D, what: Light): boolean {
  let found = false;
  slot.traverse(({ name }) => { if (name.startsWith('glow:') && lightOf(name.slice('glow:'.length)) === what) found = true; });
  return found;
}

/** A round, slightly domed piece of light that looks along Z. */
function disc(r: number, z: number, colour: ColourName): BufferGeometry {
  const way = Math.sign(z);
  const sides = 18;
  const [position, normal, mat, mask, index]: [number[], number[], number[], number[], number[]] = [[0, 0, z], [0, 0, 127 * way, 0], [craftIndex('glow'), colourIndex(colour), 128, GLOWS], [255, 0, 0, 0], []];
  for (let a = 0; a < sides; a++) {
    const angle = (a / sides) * TAU;
    position.push(Math.cos(angle) * r, Math.sin(angle) * r, z - way * r * 0.12);
    normal.push(Math.round(Math.cos(angle) * 60), Math.round(Math.sin(angle) * 60), 110 * way, 0);
    mat.push(craftIndex('glow'), colourIndex(colour), 128, GLOWS);
    mask.push(255, 0, 0, 0);
    const [b, c] = [a + 1, ((a + 1) % sides) + 1];
    index.push(0, ...(way > 0 ? [b, c] : [c, b]));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Int8Array(normal), 4, true));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  geometry.setAttribute('mat', new BufferAttribute(new Uint8Array(mat), 4));
  geometry.setAttribute('mask', new BufferAttribute(new Uint8Array(mask), 4, true));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}
