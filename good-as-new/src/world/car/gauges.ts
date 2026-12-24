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

/** Nodes that light up, by what makes them do so. */
const LIT = { charge: 'charge', oil: 'oil', hand: 'hand', head: 'head', tail: 'head' } as const;

interface Lamp {
  what: keyof typeof LIT;
  mesh: Mesh<BufferGeometry, SceneMaterial>;
  /** How bright it gets. */
  power: number;
  /** The part it sits in, if somebody can take that out. */
  slot: string | null;
  now: number;
}

export class Gauges {
  readonly #needles: Needle[] = [];
  readonly #lamps: Lamp[] = [];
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
    // Until a model brings bulbs along, a small round of light stands for each.
    for (const [slot, what, colour, r, z, power] of [
      ['lamp_fl', 'head', 'glow_warm', 0.07, -0.006, 9], ['lamp_fr', 'head', 'glow_warm', 0.07, -0.006, 9],
      ['lamp_rl', 'tail', 'glow_red', 0.03, 0.021, 2.2], ['lamp_rr', 'tail', 'glow_red', 0.03, 0.021, 2.2],
    ] as const) {
      const node = rig.node(`slot:${slot}`);
      if (node === null) continue;
      const mesh = new Mesh(disc(r, z, colour), materials.set({ glow: 0 }));
      node.add(mesh);
      this.#light({ what, mesh, power, slot, now: 0 });
    }
  }

  /** Nodes of a model that glow by themselves: `glow:charge`, `glow:oil`, `glow:hand`. */
  adopt(what: string, mesh: Mesh<BufferGeometry, SceneMaterial>, material: SceneMaterial): void {
    if (!(what in LIT)) return;
    mesh.material = material;
    const known = this.missing.indexOf(`glow:${what}`);
    if (known >= 0) this.missing.splice(known, 1);
    this.#light({ what: what as keyof typeof LIT, mesh, power: 4, slot: null, now: 0 });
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

  /** How bright the lamp in a slot is right now, 0 to 1. */
  lit(slot: string): number {
    for (const one of this.#lamps) if (one.slot === slot && one.mesh.visible) return one.now;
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
      const goal = lamps[LIT[one.what]];
      one.now = fresh ? goal : ease(one.now, goal, dt, goal > one.now ? 0.05 : 0.09);
      one.mesh.visible = one.now > 0.01;
      // A wire that glows a little less gives much less light.
      if (one.mesh.visible) one.mesh.material.glow = one.power * one.now ** 1.8;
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
