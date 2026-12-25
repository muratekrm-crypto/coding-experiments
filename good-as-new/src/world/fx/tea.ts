/**
 * A glass of tea on anything that shakes.
 *
 *   const tea = new Tea(stage.materials, tools, engine.cylinders);      // tools: a copy of the pack `tools`
 *   tea.root.position.set(…);                                   // any flat place
 *   tea.shaken = 1;                                             // on the engine 1, on the bench 0.1
 *   tea.level = 0.6;                                            // somebody drank from it
 *   tea.jolt(1);                                                // a door was shut
 *   tea.sparse = stage.quality === 'low';                       // every frame, too
 *   tea.step(dt, signals(run));                                 // every frame. Being carried it notices itself
 *
 * It says no more than a finger on the engine would: fine even rings when all four push alike, a
 * limp when one of them doesn't, a quiver in one corner when one is only weak.
 */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, Object3D, Vector3 } from 'three';
import type { Signals } from '../../sim/index.ts';
import { luck } from '../looks/motion/twos.ts';
import type { Materials, SceneMaterial } from '../render/materials.ts';
import type { Model } from '../render/model.ts';
import { colourIndex, craftIndex } from '../render/vertex.ts';
import { brew, washed } from './brew.ts';
import { Sparse, every, fewer } from './sparse.ts';
import type { Brew } from './brew.ts';
import { Waves, engineLift } from './waves.ts';

const SECTORS = 48;
/** Shares of the radius. Close together at the wall, where the skin climbs up the glass. */
const RINGS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.59, 0.67, 0.74, 0.8, 0.855, 0.9, 0.935, 0.962, 0.983, 1];
/** Of these, what the simplest quality makes do with. */
const FEW = [0, 3, 6, 9, 11, 13, 15];
/** How high tea climbs at the wall, and how far from it that begins, metres. */
const CLIMB = 0.0013;
const NEAR = 0.0015;
/** Seconds of a step of the waves. The finest ring swings thirty times a second. */
const STEP = 1 / 480;
/** m/s² of a push of the engine, as a glass on the wing feels it. */
const PUSH = 3.7;

interface Skin { geometry: BufferGeometry; position: BufferAttribute; normal: BufferAttribute }

function skin(rows: number, top: boolean): Skin {
  const many = rows * SECTORS;
  const geometry = new BufferGeometry();
  const [position, normal] = [new BufferAttribute(new Float32Array(many * 3), 3), new BufferAttribute(new Float32Array(many * 3), 3)];
  const [mat, mask, index]: [number[], number[], number[]] = [[], [], []];
  for (let r = 0; r < rows; r++) for (let s = 0; s < SECTORS; s++) {
    mat.push(craftIndex('lens'), colourIndex('tea'), 128, 0);
    mask.push(top ? 255 : 0, 0, 0, 0);
    if (r === 0) continue;
    const t = (s + 1) % SECTORS;
    const [a, b, c, d] = [(r - 1) * SECTORS + s, (r - 1) * SECTORS + t, r * SECTORS + s, r * SECTORS + t];
    if (!top) index.push(a, c, d, a, d, b);
    else index.push(a, d, c, a, b, d);
  }
  geometry.setAttribute('position', position.setUsage(DynamicDrawUsage));
  geometry.setAttribute('normal', normal.setUsage(DynamicDrawUsage));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(many * 2), 2));
  geometry.setAttribute('mat', new BufferAttribute(Uint8Array.from(mat), 4));
  geometry.setAttribute('mask', new BufferAttribute(Uint8Array.from(mask), 4, true));
  geometry.setIndex(index);
  const around = every(2, SECTORS).map((s) => s % SECTORS);
  fewer(geometry, SECTORS, top ? FEW : every(2, rows - 1), around.slice(1).map((s, i) => [around[i] as number, s] as const), !top);
  return { geometry, position, normal };
}

/** Two millimetres of gold below the rim, thin where thumbs and lips have been. */
function goldLine(): BufferGeometry {
  const geometry = new BufferGeometry();
  const [position, normal, uv, mat, mask, index]: [number[], number[], number[], number[], number[], number[]] = [[], [], [], [], [], []];
  for (let s = 0; s <= SECTORS; s++) {
    const a = (s / SECTORS) * 2 * Math.PI;
    const half = 0.0005 + 0.0003 * luck(s, 3) - (s % SECTORS > 9 && s < 15 ? 0.0004 : 0);
    for (const side of [-1, 1]) {
      const y = 0.0893 + side * half;
      const r = 0.02835 + (y - 0.0893) * 0.21;
      position.push(r * Math.cos(a), y, r * Math.sin(a));
      normal.push(Math.cos(a), 0.5, Math.sin(a));
      uv.push(a * r, y);
      mat.push(craftIndex('enamel'), colourIndex('mustard'), 128, 0);
      mask.push(255, 0, 0, 0);
    }
    if (s > 0) index.push(s * 2 - 2, s * 2 - 1, s * 2 + 1, s * 2 - 2, s * 2 + 1, s * 2);
  }
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(Float32Array.from(normal), 3));
  geometry.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2));
  geometry.setAttribute('mat', new BufferAttribute(Uint8Array.from(mat), 4));
  geometry.setAttribute('mask', new BufferAttribute(Uint8Array.from(mask), 4, true));
  geometry.setIndex(index);
  fewer(geometry, 2, every(2, SECTORS), [[0, 1]]);
  return geometry;
}

export class Tea {
  /** The glass, to be put anywhere. Its foot stands at 0. */
  readonly root: Object3D;
  /** How much of the shaking of the engine arrives where it stands. */
  shaken = 1;
  readonly #waves: Waves;
  readonly #cylinders: readonly { readonly fires: number }[];
  /** Radius of the inside of the glass by height, from the bottom. */
  readonly #inside: readonly (readonly [r: number, y: number])[];
  readonly #top = skin(RINGS.length, true);
  readonly #side: Skin;
  /** Radius and height of its rows while nothing moves, from the bottom. */
  #rest: readonly (readonly [number, number])[] = [];
  readonly #brew: Brew;
  readonly #glass: SceneMaterial;
  readonly #meshes: Mesh<BufferGeometry, SceneMaterial>[];
  readonly #table: Float32Array;
  readonly #radii: readonly number[];
  readonly #sparse: Sparse;
  readonly #at = new Vector3(NaN, NaN, NaN);
  readonly #speed = new Vector3();
  /** Pushes that are still to be felt, m/s² each for a moment. */
  #jolt = 0;
  #joltFor = 0;
  #level = 1;
  #owed = 0;

  constructor(materials: Materials, tools: Model, cylinders: readonly { readonly fires: number }[]) {
    this.root = tools.find('take:tea_glass');
    this.#cylinders = cylinders;
    this.#inside = tools.props('tea_glass.tea').radii as [number, number][];
    const [wide, high] = this.#inside.at(-1) as readonly [number, number];
    this.#waves = new Waves(wide, high * 0.7);
    this.#radii = RINGS.map((share) => share * wide);
    this.#table = this.#waves.table(this.#radii);
    this.#side = skin(this.#inside.length + 1, false);
    this.#brew = brew(materials, this.#inside);
    this.#glass = washed(materials);
    this.#meshes = [new Mesh(this.#side.geometry, this.#brew.material), new Mesh(this.#top.geometry, this.#brew.material), new Mesh(goldLine(), materials.set({ twoSided: true }))];
    // The tea of the model stands still, and is there for whoever only looks at it.
    const liquid = tools.find('tea_glass.tea');
    for (const part of this.root.children) if (part.name !== 'tea_glass.glass') for (const child of part.children) if (child instanceof Mesh) child.visible = false;
    // The gold line of the model goes three quarters round and has no back.
    for (const child of this.root.children) if (child instanceof Mesh) child.visible = false;
    for (const child of tools.find('tea_glass.glass').children) if (child instanceof Mesh) child.material = this.#glass;
    this.#meshes.forEach((mesh, i) => {
      mesh.name = ['tea', 'skin of the tea', 'gold line'][i] as string;
      liquid.add(mesh);
    });
    this.#sparse = new Sparse(this.root, { off: 0.001, shadow: tools.meshOf('tea_glass.glass') as Mesh<BufferGeometry> });
    this.#fill();
    this.#lay();
  }

  /** For the simplest quality: a third of the triangles. To be said in every frame, or after the glass was joined to a stage. */
  set sparse(on: boolean) {
    this.#sparse.on = on;
  }

  /** 1 full, 0 a few leaves. */
  get level(): number {
    return this.#level;
  }

  set level(level: number) {
    this.#level = Math.min(1, Math.max(0, level));
    this.#fill();
    this.#lay();
  }

  /** Millimetres the skin is away from level, for whoever wants to say it in words. */
  get unrest(): number {
    return this.#waves.unrest * 1000;
  }

  get waves(): Waves {
    return this.#waves;
  }

  /** Something gives the car a knock: 1 is a door that somebody shuts as their father did. */
  jolt(strong: number): void {
    this.#jolt = 5.5 * strong;
    this.#joltFor = 0.055;
  }

  step(dt: number, { crank, rpm, cyl, shake }: Signals): void {
    const to = this.root.getWorldPosition(new Vector3());
    // What carries it, carries the glass. The tea would rather stay where it was.
    const speed = Number.isNaN(this.#at.x) || dt <= 0 ? new Vector3() : new Vector3().subVectors(to, this.#at).divideScalar(dt);
    const pulls = dt > 0 ? new Vector3().subVectors(speed, this.#speed).divideScalar(dt).clampLength(0, 9) : new Vector3();
    this.#at.copy(to);
    this.#speed.copy(speed);
    this.#owed = Math.min(0.12, this.#owed + dt);
    const turns = rpm / 60;
    const pushes = this.#cylinders.map(({ fires }, i) => ({ fires, push: cyl[i]?.push ?? 0 }));
    const strong = PUSH * this.shaken * Math.min(1.4, 0.6 + shake.amp);
    for (; this.#owed >= STEP; this.#owed -= STEP) {
      const { lift, x, z } = rpm > 20 ? engineLift(pushes, crank - turns * this.#owed) : { lift: 0, x: 0, z: 0 };
      const knock = this.#joltFor > 0 ? this.#jolt : 0;
      this.#joltFor -= STEP;
      this.#waves.step(STEP, lift * strong + knock * 0.35 + pulls.y * 0.4, x * strong * 0.75 + knock - pulls.x, z * strong * 0.75 + knock * 0.4 - pulls.z);
    }
    this.#lay();
  }

  /** Height of the skin, and how wide the glass is there. */
  #skinAt(): { y: number; r: number } {
    const [low, high] = [0.012, (this.#inside.at(-1) as readonly [number, number])[1]];
    const y = low + (high - low) * this.#level;
    return { y, r: this.#wide(y) };
  }

  #wide(y: number): number {
    const i = Math.max(1, this.#inside.findIndex(([, at]) => at >= y));
    const [[r0, y0], [r1, y1]] = [this.#inside[i - 1], this.#inside[i]] as [readonly [number, number], readonly [number, number]];
    return r0 + (r1 - r0) * Math.min(1, Math.max(0, (y - y0) / (y1 - y0 || 1)));
  }

  /** The tea below its skin. */
  #fill(): void {
    const { y: full } = this.#skinAt();
    const { normal } = this.#side;
    const rows = this.#inside.length + 1;
    const at = (row: number): readonly [number, number] => {
      if (row === 0) return [0, (this.#inside[0] as readonly [number, number])[1]];
      const y = Math.min(full, (this.#inside[row - 1] as readonly [number, number])[1]);
      return [this.#wide(y), y];
    };
    this.#rest = Array.from({ length: rows }, (_, row) => at(row));
    for (let r = 0; r < rows; r++) {
      const [[r0, y0], [r1, y1]] = [at(Math.max(0, r - 1)), at(Math.min(rows - 1, r + 1))];
      const l = Math.hypot(r1 - r0, y1 - y0) || 1;
      for (let s = 0; s < SECTORS; s++) {
        const [c, d] = [Math.cos((s / SECTORS) * 2 * Math.PI), Math.sin((s / SECTORS) * 2 * Math.PI)];
        normal.setXYZ(r * SECTORS + s, ((y1 - y0) / l) * c, -(r1 - r0) / l, ((y1 - y0) / l) * d);
      }
    }
    normal.needsUpdate = true;
    this.#brew.full.value = full;
  }

  #lay(): void {
    this.root.updateWorldMatrix(true, false);
    this.#brew.glass.copy(this.root.matrixWorld).invert();
    const { y, r: wide } = this.#skinAt();
    const { position, normal } = this.#top;
    const share = wide / this.#waves.radius;
    this.#waves.heights(this.#table, this.#radii, SECTORS, (ring, s, high, outward, around) => {
      const r = (this.#radii[ring] as number) * share;
      const climb = CLIMB * Math.exp(-(wide - r) / NEAR);
      const [c, d] = [Math.cos((s / SECTORS) * 2 * Math.PI), Math.sin((s / SECTORS) * 2 * Math.PI)];
      const out = outward + climb / NEAR;
      const i = ring * SECTORS + s;
      position.setXYZ(i, r * c, y + high + climb, r * d);
      normal.setXYZ(i, -out * c + around * d, 1, -out * d - around * c);
    });
    // What stands below reaches up to it everywhere and no higher, or a wave would show a gap at the wall.
    const side = this.#side.position;
    const edge = (RINGS.length - 1) * SECTORS;
    for (let s = 0; s < SECTORS; s++) {
      const [x, high, z] = [position.getX(edge + s), position.getY(edge + s), position.getZ(edge + s)];
      const [c, d] = [x / wide, z / wide];
      this.#rest.forEach(([r, at], row) => {
        if (row < this.#rest.length - 1 && at < high) side.setXYZ(row * SECTORS + s, r * c, at, r * d);
        else side.setXYZ(row * SECTORS + s, x, high, z);
      });
    }
    // The shader makes them one unit long.
    position.needsUpdate = normal.needsUpdate = side.needsUpdate = true;
    for (const { geometry } of [this.#top, this.#side]) if (geometry.boundingSphere === null) geometry.computeBoundingSphere();
  }

  dispose(): void {
    this.#glass.dispose();
    for (const mesh of this.#meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
