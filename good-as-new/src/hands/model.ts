/** Packs as objects of three.js, found by name. Bones, poses and all. */
import { Bone, BufferAttribute, BufferGeometry, Matrix4, Mesh, Object3D, Quaternion, Skeleton, SkinnedMesh } from 'three';
import { loadPack } from '../world/render/pack.ts';
import type { Pack, PackMesh, PackNode } from '../world/render/pack.ts';
import type { StillPart } from '../world/render/merge.ts';
import type { SceneMaterial } from '../world/render/materials.ts';
import { ATTRIBUTES } from '../world/render/vertex.ts';
import type { AttributeName } from '../world/render/vertex.ts';

/** three.js has its own names for these two. */
const RENAMED: Partial<Record<AttributeName, string>> = { joints: 'skinIndex', weights: 'skinWeight' };

export type Drawn = Record<PackNode['draw'], SceneMaterial>;

function geometryOf({ attributes, index }: PackMesh): BufferGeometry {
  const geometry = new BufferGeometry();
  for (const [name, { size, normalized }] of Object.entries(ATTRIBUTES)) {
    const array = attributes[name as AttributeName];
    if (array !== undefined) geometry.setAttribute(RENAMED[name as AttributeName] ?? name, new BufferAttribute(array, size, normalized));
  }
  return geometry.setIndex(new BufferAttribute(index, 1));
}

/** Two models of one pack are made of the same shapes. */
const geometries = new WeakMap<PackMesh, BufferGeometry>();

export class Model {
  readonly pack: Pack;
  /** Every node as an object, in the order of the pack. Without meshes: those are made when asked for. */
  readonly nodes: readonly Object3D[];
  readonly #names: ReadonlyMap<string, number>;

  constructor(pack: Pack) {
    this.pack = pack;
    const bones = new Set(pack.skins.flatMap(({ joints }) => joints));
    this.nodes = pack.nodes.map(({ name, position, rotation }, i) => {
      const node = bones.has(i) ? new Bone() : new Object3D();
      node.name = name;
      node.position.set(...position);
      node.quaternion.set(...rotation);
      return node;
    });
    pack.nodes.forEach(({ parent }, i) => {
      if (parent >= 0) this.nodes[parent]!.add(this.nodes[i]!);
    });
    this.#names = new Map(pack.nodes.map(({ name }, i) => [name, i]));
    this.update();
  }

  update(): void {
    this.pack.nodes.forEach(({ parent }, i) => {
      if (parent < 0) this.nodes[i]!.updateMatrixWorld(true);
    });
  }

  #index(name: string): number {
    const found = this.#names.get(name);
    if (found === undefined) throw new Error(`The pack "${this.pack.name}" has no node "${name}"`);
    return found;
  }

  node(name: string): Object3D {
    return this.nodes[this.#index(name)]!;
  }

  props(name: string): Readonly<Record<string, unknown>> {
    return this.pack.nodes[this.#index(name)]!.props;
  }

  /** `detail` counts the simpler copies; the last one if there aren't as many. */
  geometry(name: string, detail = 0): BufferGeometry {
    const { mesh } = this.pack.nodes[this.#index(name)]!;
    if (mesh === null) throw new Error(`"${name}" of the pack "${this.pack.name}" has no mesh`);
    const { lods } = this.pack.meshes[mesh]!;
    return this.#geometry(detail === 0 || lods.length === 0 ? mesh : lods[Math.min(detail, lods.length) - 1]!.mesh);
  }

  #geometry(mesh: number): BufferGeometry {
    const own = this.pack.meshes[mesh]!;
    let geometry = geometries.get(own);
    if (geometry === undefined) geometries.set(own, (geometry = geometryOf(own)));
    return geometry;
  }

  pose(name: string): void {
    const turns = this.pack.poses.get(name);
    if (turns === undefined) throw new Error(`The pack "${this.pack.name}" has no pose "${name}"`);
    for (const [i, turn] of turns) this.nodes[i]!.quaternion.set(...turn);
    this.update();
  }

  /** Turns one node back to how the pack was made. */
  rest(name: string): void {
    const i = this.#index(name);
    this.nodes[i]!.quaternion.set(...this.pack.nodes[i]!.rotation);
    this.update();
  }

  /** How far a pose turns each node it names. */
  turns(pose: string): Map<Object3D, Quaternion> {
    const turns = this.pack.poses.get(pose);
    if (turns === undefined) throw new Error(`The pack "${this.pack.name}" has no pose "${pose}"`);
    return new Map([...turns].map(([i, turn]) => [this.nodes[i]!, new Quaternion(...turn)]));
  }

  /** All nodes below this one and itself, but nothing below those that `but` names. */
  below(name: string, but: (name: string) => boolean = () => false): string[] {
    const inside = new Set<number>();
    const from = this.#index(name);
    this.pack.nodes.forEach((node, i) => {
      if ((i === from || inside.has(node.parent)) && !but(node.name)) inside.add(i);
    });
    return [...inside].map((i) => this.pack.nodes[i]!.name);
  }

  /** What these nodes draw, ready to be merged, as seen from `frame`. */
  parts(names: readonly string[], frame: Object3D | null, draw: PackNode['draw'] = 'set'): StillPart[] {
    const back = frame === null ? new Matrix4() : frame.matrixWorld.clone().invert();
    return names.map((name) => this.#index(name)).filter((i) => this.pack.nodes[i]!.mesh !== null && this.pack.nodes[i]!.draw === draw && !/^is:(?!new:)/.test(this.pack.nodes[i]!.name))
      .map((i) => ({
        geometry: this.#geometry(this.pack.nodes[i]!.mesh!), slots: this.pack.slots,
        matrix: new Matrix4().multiplyMatrices(back, this.nodes[i]!.matrixWorld),
      }));
  }

  /** Hangs meshes under the nodes that have one. Skinned ones follow their bones. */
  dress(names: readonly string[], materials: Drawn): Mesh[] {
    return names.map((name) => this.#index(name)).filter((i) => this.pack.nodes[i]!.mesh !== null).map((i) => {
      const { mesh: number, draw, skin, name } = this.pack.nodes[i]!;
      const geometry = this.#geometry(number!);
      let mesh: Mesh;
      if (skin === null) mesh = new Mesh(geometry, materials[draw]);
      else {
        const { joints, inverse } = this.pack.skins[skin]!;
        const skinned = new SkinnedMesh(geometry, materials[draw]);
        skinned.bind(new Skeleton(joints.map((joint) => this.nodes[joint] as Bone),
          joints.map((_, k) => new Matrix4().fromArray(inverse, k * 16))), new Matrix4());
        // A bent finger is not where the box of the straight one is.
        skinned.frustumCulled = false;
        mesh = skinned;
      }
      mesh.name = `${name} mesh`;
      this.nodes[i]!.add(mesh);
      return mesh;
    });
  }
}

export async function loadModel(url: string): Promise<Model> {
  return new Model(await loadPack(url));
}
