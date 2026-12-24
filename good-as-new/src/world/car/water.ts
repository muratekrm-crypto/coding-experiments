/** The water one sees with the radiator's cap off: right under the rim when it is full, deep down in the dark when it isn't. */
import { BufferAttribute, BufferGeometry, Mesh, Vector3 } from 'three';
import type { CarSpec, CarState } from '../../sim/index.ts';
import type { Materials, SceneMaterial } from '../render/materials.ts';
import { colourIndex, craftIndex } from '../render/vertex.ts';
import type { Part, Rig } from './rig.ts';
import { clamp, mix } from './sums.ts';

/** Metres: the opening, and how far below the seat of the cap the water stands, full and nearly empty. */
const NECK = 0.0125;
const DEEP = { full: 0.006, empty: 0.075 };

export class Water {
  readonly mesh: Mesh<BufferGeometry, SceneMaterial>;
  readonly #cap: Part;
  readonly #radiator: Part;
  readonly #seat: Vector3;

  constructor(cap: Part, radiator: Part, seat: Vector3, materials: Materials) {
    this.#cap = cap;
    this.#radiator = radiator;
    this.#seat = seat;
    this.mesh = new Mesh(pool(NECK), materials.liquid({ murk: 9, stir: 0.05 }));
    this.mesh.name = 'coolant';
    this.mesh.raycast = () => {};
    this.mesh.visible = false;
    radiator.home.node.add(this.mesh);
  }

  /** Null if the models have no radiator with a cap. */
  static in({ cooling }: CarSpec, rig: Rig, materials: Materials): Water | null {
    const [cap, radiator] = [rig.parts.get(cooling.cap), rig.parts.get(cooling.radiator)];
    if (cap === undefined || radiator === undefined) return null;
    const seat = new Vector3().applyMatrix4(rig.rest(cap.home.node)).applyMatrix4(rig.rest(radiator.home.node).clone().invert());
    return new Water(cap, radiator, seat, materials);
  }

  /** `shake` 0 to 1 and the turn of the crank make rings in it. */
  update(car: CarState, shake: number, crank: number, clock: number): void {
    const { level } = car.fluids.coolant;
    const open = (!this.#cap.fitted || this.#cap.home.left) && !this.#radiator.home.left;
    this.mesh.visible = open && level > 0.4;
    if (!this.mesh.visible) return;
    const deep = mix(DEEP.empty, DEEP.full, clamp((level - 0.4) / 0.6));
    const boils = car.live.boiling ? 0.004 * Math.sin(clock * 31) * Math.sin(clock * 13) : 0;
    this.mesh.position.copy(this.#seat);
    this.mesh.position.y += boils - deep + 0.0009 * shake * Math.sin(2 * Math.PI * crank);
    this.mesh.rotation.set(0.05 * shake * Math.sin(2 * Math.PI * crank), 0, 0.04 * shake * Math.sin(Math.PI * crank));
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

function pool(r: number): BufferGeometry {
  const sides = 20;
  const n = sides + 1;
  const [position, normal, uv, mat, mask] = [new Float32Array(n * 3), new Int8Array(n * 4), new Float32Array(n * 2), new Uint8Array(n * 4), new Uint8Array(n * 4)];
  const index: number[] = [];
  for (let v = 0; v < n; v++) {
    const [angle, far] = [(v / sides) * 2 * Math.PI, v === 0 ? 0 : r];
    position.set([Math.cos(angle) * far, 0, Math.sin(angle) * far], v * 3);
    normal.set([0, 127, 0, 0], v * 4);
    uv.set([Math.cos(angle) * far, Math.sin(angle) * far], v * 2);
    mat.set([craftIndex('lens'), colourIndex('coolant'), 128, 0], v * 4);
    // Depth is in the first number: in the middle one looks further down.
    mask.set([v === 0 ? 255 : 170, 0, 0, 0], v * 4);
    if (v > 0) index.push(0, (v % sides) + 1, v);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 4, true));
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setAttribute('mat', new BufferAttribute(mat, 4));
  geometry.setAttribute('mask', new BufferAttribute(mask, 4, true));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}
