/**
 * What leaves a bottle: a string that falls, thins as it gets faster, swings when the hand does and tears
 * into drops when there is little of it. Where it lands it jumps, and says so once.
 */
import { BufferAttribute, BufferGeometry, IcosahedronGeometry, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { Many } from '../../../world/render/instances.ts';
import type { SceneMaterial } from '../../../world/render/materials.ts';
import type { Stage } from '../../../world/render/stage.ts';
import { SHINE_NEUTRAL, colourIndex, craftIndex } from '../../../world/render/vertex.ts';
import type { ColourName } from '../../../world/render/vertex.ts';
import { clamp } from '../../ease.ts';
import { dressed } from '../../things.ts';
import type { Metal } from '../../tris.ts';

export const GRAVITY = 9.8;
const [RINGS, SIDES, DROPS] = [56, 7, 60];
/** Metres: as thick as it leaves the thickest neck, and as thin as a string can be. */
const THICK = 0.0032;
const THIN = 0.0004;
/** Below this flow it doesn't hold together. */
const TEARS = 0.3;
/** Metres below which it is on the floor, and nobody sees it any more. */
const FLOOR = 0;
const ZERO = new Matrix4().makeScale(0, 0, 0);

interface Ring {
  readonly at: Vector3;
  readonly velocity: Vector3;
  readonly pace: number;
  readonly flow: number;
  /** Nothing hangs between it and the one that left before it. */
  torn: boolean;
}

interface Drop {
  readonly at: Vector3;
  readonly velocity: Vector3;
  size: number;
  left: number;
}

export interface Landing {
  readonly at: Vector3;
  /** The way it came. */
  readonly way: Vector3;
  /** Metres a second. */
  readonly hard: number;
  /** Share of a second's full flow. */
  readonly much: number;
}

export class Jet {
  /** It has landed on something, in the step that is just over. */
  readonly landed: Landing[] = [];
  /** Of the car that stands there. */
  readonly #metal: () => Metal;
  readonly #mesh: Mesh<BufferGeometry, SceneMaterial>;
  readonly #many: Many;
  readonly #rings: Ring[] = [];
  readonly #drops: Drop[] = [];
  #next = 0;
  #chance = 11;
  #clock = 0;
  /** Nothing came out in the last step. */
  #gap = true;

  constructor(stage: Stage, metal: () => Metal, material: SceneMaterial, colour: ColourName) {
    this.#metal = metal;
    this.#mesh = new Mesh(hollow(colour), material);
    this.#mesh.frustumCulled = false;
    this.#mesh.raycast = () => {};
    stage.join(this.#mesh, { casts: false });
    const drop = dressed(new IcosahedronGeometry(1, 1), { craft: 'lens', colour, shine: 250, grain: [0.01, 0.01] });
    this.#many = new Many(drop, stage.materials.set(), DROPS, stage.book);
    this.#many.frustumCulled = false;
    this.#many.raycast = () => {};
    for (let i = 0; i < DROPS; i++) {
      this.#many.put(ZERO);
      this.#drops.push({ at: new Vector3(), velocity: new Vector3(), size: 0, left: 0 });
    }
    stage.join(this.#many, { casts: false });
  }

  get flows(): boolean {
    return this.#rings.length > 0;
  }

  /** The same row of accidents every time. */
  #roll(): number {
    this.#chance = (this.#chance * 16807) % 2147483647;
    return this.#chance / 2147483647;
  }

  /** `flow` 0 to 1 leaves at `mouth` with that velocity. */
  step(dt: number, mouth: Vector3, velocity: Vector3, flow: number): void {
    this.#clock += dt;
    this.landed.length = 0;
    if (flow > 0.01 && this.#rings.length < RINGS) {
      const last = this.#rings.at(-1);
      // Little of it comes in gulps.
      const holds = flow > TEARS || Math.sin(this.#clock * 47) + Math.sin(this.#clock * 29) > 1.1 - 2.6 * (flow / TEARS);
      if (holds) this.#rings.push({ at: mouth.clone(), velocity: velocity.clone(), pace: Math.max(0.1, velocity.length()), flow, torn: last === undefined || this.#gap });
      this.#gap = !holds;
    } else this.#gap = true;
    for (let i = this.#rings.length - 1; i >= 0; i--) {
      const ring = this.#rings[i]!;
      const from = ring.at.clone();
      ring.velocity.y -= GRAVITY * dt;
      ring.at.addScaledVector(ring.velocity, dt);
      const way = ring.at.clone().sub(from);
      const far = way.length();
      const hit = this.#metal().cast(from, way.divideScalar(Math.max(1e-9, far)), far);
      if (hit === null && ring.at.y > FLOOR) continue;
      if (hit !== null) this.#lands(from.addScaledVector(way, hit), ring);
      this.#rings.splice(i, 1);
    }
    for (const drop of this.#drops) {
      if (drop.left <= 0) continue;
      drop.left -= dt;
      drop.velocity.y -= GRAVITY * dt;
      drop.at.addScaledVector(drop.velocity, dt);
    }
  }

  #lands(at: Vector3, { velocity, flow }: Ring): void {
    const hard = velocity.length();
    this.landed.push({ at, way: velocity.clone().normalize(), hard, much: flow });
    for (let n = 0.6 + 1.6 * flow; n > this.#roll(); n--) this.spatter(at, 0.3 + 0.22 * hard, 0.0007 + 0.0011 * this.#roll());
  }

  /** One drop that jumps off. */
  spatter(at: Vector3, speed: number, size: number): void {
    const drop = this.#drops[this.#next++ % DROPS]!;
    const a = this.#roll() * Math.PI * 2;
    const up = 0.35 + 0.65 * this.#roll();
    drop.at.copy(at);
    drop.velocity.set(Math.cos(a) * (1 - up * up), up, Math.sin(a) * (1 - up * up)).multiplyScalar(speed * (0.5 + 0.7 * this.#roll()));
    Object.assign(drop, { size, left: 0.16 + 0.14 * this.#roll() });
  }

  clear(): void {
    this.#rings.length = 0;
    for (const drop of this.#drops) drop.left = 0;
    this.show();
  }

  show(): void {
    const position = this.#mesh.geometry.getAttribute('position') as BufferAttribute;
    const normal = this.#mesh.geometry.getAttribute('normal') as BufferAttribute;
    this.#mesh.visible = this.#rings.length > 1;
    // Rings that belong to nothing are as small as a point, so whatever is between them can't be seen.
    this.#rings.forEach(({ at, velocity, pace, flow, torn }, i) => {
      const next = this.#rings[i + 1];
      const speed = Math.max(0.1, velocity.length());
      const wobbles = 1 + 0.16 * Math.sin(i * 1.9 + this.#clock * 31);
      const ends = torn || next === undefined || next.torn;
      const r = ends ? 0 : Math.max(THIN, THICK * Math.sqrt(flow * (pace / speed)) * wobbles);
      const along = velocity.clone().normalize();
      const side = Math.abs(along.x) < 0.9 ? new Vector3(1, 0, 0).cross(along).normalize() : new Vector3(0, 0, 1).cross(along).normalize();
      const over = along.clone().cross(side);
      for (let k = 0; k <= SIDES; k++) {
        const a = (k / SIDES) * Math.PI * 2;
        const way = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(over, Math.sin(a));
        const n = i * (SIDES + 1) + k;
        position.setXYZ(n, at.x + way.x * r, at.y + way.y * r, at.z + way.z * r);
        normal.setXYZ(n, way.x, way.y, way.z);
      }
    });
    const spans = Math.max(0, this.#rings.length - 1);
    const index = this.#mesh.geometry.index!;
    for (let i = 0; i < spans; i++) {
      // Torn means that between this one and the last there is air.
      const air = this.#rings[i + 1]!.torn;
      for (let k = 0; k < SIDES; k++) {
        const [a, b] = [i * (SIDES + 1) + k, (i + 1) * (SIDES + 1) + k];
        const o = (i * SIDES + k) * 6;
        if (air) for (let j = 0; j < 6; j++) index.setX(o + j, a);
        else [a, b, a + 1, b, b + 1, a + 1].forEach((n, j) => index.setX(o + j, n));
      }
    }
    this.#mesh.geometry.setDrawRange(0, spans * SIDES * 6);
    position.needsUpdate = normal.needsUpdate = index.needsUpdate = true;
    const [turned, scale] = [new Quaternion(), new Vector3()];
    this.#drops.forEach(({ at, velocity, size, left }, i) => {
      if (left <= 0) return void this.#many.move(i, ZERO);
      const speed = velocity.length();
      turned.setFromUnitVectors(new Vector3(0, 1, 0), velocity.clone().normalize());
      // What flies fast is a dash, not a ball.
      this.#many.move(i, new Matrix4().compose(at, turned, scale.set(size, size * clamp(1 + speed * 2.2, 1, 4), size)));
    });
  }
}

function hollow(colour: ColourName): BufferGeometry {
  const count = RINGS * (SIDES + 1);
  const [mat, mask] = [new Uint8Array(count * 4), new Uint8Array(count * 4)];
  for (let i = 0; i < count; i++) {
    mat.set([craftIndex('lens'), colourIndex(colour), SHINE_NEUTRAL, 0], i * 4);
    mask.set([255, 0, 0, 0], i * 4);
  }
  return new BufferGeometry()
    .setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3)).setAttribute('normal', new BufferAttribute(new Float32Array(count * 3), 3))
    .setAttribute('uv', new BufferAttribute(new Float32Array(count * 2), 2)).setAttribute('mat', new BufferAttribute(mat, 4))
    .setAttribute('mask', new BufferAttribute(mask, 4, true)).setIndex(new BufferAttribute(new Uint16Array(RINGS * SIDES * 6), 1));
}
