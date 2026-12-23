/**
 * Shows any pack: bench/pack.html?pack=samples
 *
 *   show=look     or clay, open, bare, dirt, wet, normal, grain (squares of 1 cm)
 *   only=slot:*   just these and what hangs on them; several with commas
 *   pose=bent     lod=1     panel=0 hides the list, panel=1 shows it in pictures too
 *
 * Cameras: three, back and top see what the stills of assets-src/preview.py see, front, right, rear
 * and left go round it, `14_42_1.35` is azimuth, height and zoom like its `--view`, and every dock of
 * the pack is a camera under its own name.
 */
import {
  Bone, Box3, BufferAttribute, BufferGeometry, Matrix4, Mesh, MeshPhysicalMaterial, Object3D, PerspectiveCamera, Quaternion,
  Scene, Skeleton, SkinnedMesh, Vector3, WebGLRenderer,
} from 'three';
import type { Material } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Loop } from '../app/loop.ts';
import { installTestApi, provide, testing, whenReady } from '../test/api.ts';
import type { FreeCam } from '../test/api.ts';
import { cameraMarks, counters, screenHit } from '../test/three.ts';
import { loadPack } from '../world/render/pack.ts';
import type { Pack, PackMesh } from '../world/render/pack.ts';
import { ATTRIBUTES } from '../world/render/vertex.ts';
import type { AttributeName } from '../world/render/vertex.ts';
import { SHOWS, Studio } from './pack/studio.ts';
import type { Show } from './pack/studio.ts';

const FOV = 28;
/** Azimuth, height and zoom. The first three are the stills of preview.py. */
const ORBITS: Readonly<Record<string, readonly [number, number, number]>> = {
  three: [-32, 24, 1], back: [148, 20, 1], top: [20, 62, 1],
  front: [0, 18, 1], right: [90, 18, 1], rear: [180, 18, 1], left: [270, 18, 1],
};
/** three.js has its own names for these two. */
const RENAMED: Partial<Record<AttributeName, string>> = { joints: 'skinIndex', weights: 'skinWeight' };

function geometryOf({ attributes, index }: PackMesh): BufferGeometry {
  const geometry = new BufferGeometry();
  for (const [name, { size, normalized }] of Object.entries(ATTRIBUTES)) {
    const array = attributes[name as AttributeName];
    if (array !== undefined) geometry.setAttribute(RENAMED[name as AttributeName] ?? name, new BufferAttribute(array, size, normalized));
  }
  return geometry.setIndex(new BufferAttribute(index, 1));
}

interface Shown {
  object: Object3D;
  mesh: Mesh | null;
  /** The mesh itself and its simpler copies, best first. */
  levels: BufferGeometry[];
}

/** The nodes of a pack as objects, in the same order. */
function assemble(pack: Pack, set: Material): Shown[] {
  const clear = (opacity: number) => new MeshPhysicalMaterial({ transparent: true, opacity, roughness: 0.03, depthWrite: false });
  const materials: Record<string, Material> = { set, decal: set, glass: clear(0.25), liquid: clear(0.8) };
  const geometries = pack.meshes.map(geometryOf);
  const bones = new Set(pack.skins.flatMap(({ joints }) => joints));
  const shown = pack.nodes.map((node, i): Shown => {
    const object = bones.has(i) ? new Bone() : new Object3D();
    object.name = node.name;
    object.position.set(...node.position);
    object.quaternion.set(...node.rotation);
    if (node.mesh === null) return { object, mesh: null, levels: [] };
    const levels = [node.mesh, ...pack.meshes[node.mesh]!.lods.map(({ mesh }) => mesh)].map((m) => geometries[m]!);
    const mesh = new (node.skin === null ? Mesh : SkinnedMesh)(levels[0], materials[node.draw]);
    mesh.castShadow = mesh.receiveShadow = node.draw === 'set';
    mesh.frustumCulled = false; // A bent finger is not where the box of the straight one is.
    object.add(mesh);
    return { object, mesh, levels };
  });
  pack.nodes.forEach(({ parent, skin }, i) => {
    const { object, mesh } = shown[i]!;
    if (parent >= 0) shown[parent]!.object.add(object);
    if (skin === null || !(mesh instanceof SkinnedMesh)) return;
    const { joints, inverse } = pack.skins[skin]!;
    mesh.bind(new Skeleton(joints.map((joint) => shown[joint]!.object as Bone),
      joints.map((_, k) => new Matrix4().fromArray(inverse, k * 16))), new Matrix4());
  });
  return shown;
}

/** What to show, from the address of the page or from its panel. */
interface Choice {
  show: Show;
  only: string;
  pose: string;
  lod: number;
}

class Bench {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(FOV, 1, 0.01, 100);
  readonly low = new Vector3();
  readonly middle = new Vector3();
  /** From the middle to the corner of the box round everything. */
  readonly half = new Vector3();
  radius = 1;
  readonly pack: Pack;
  readonly shown: Shown[];
  readonly #studio: Studio;

  constructor(pack: Pack, renderer: WebGLRenderer) {
    this.pack = pack;
    this.#studio = new Studio(renderer, this.scene, pack);
    this.shown = assemble(pack, this.#studio.set);
    pack.nodes.forEach(({ parent }, i) => {
      if (parent < 0) this.scene.add(this.shown[i]!.object);
    });
  }

  set({ show, only, pose, lod }: Choice): void {
    const turns = this.pack.poses.get(pose);
    if (pose !== '' && turns === undefined) throw new Error(`There is no pose "${pose}", only ${[...this.pack.poses.keys()].join(', ')}`);
    const wanted = only.split(',').map((part) => new RegExp(`^${part.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replaceAll('*', '.*')}$`));
    const visible: boolean[] = [];
    const bounds = new Box3();
    this.pack.nodes.forEach(({ name, parent, rotation }, i) => {
      const { object, mesh, levels } = this.shown[i]!;
      object.quaternion.set(...(turns?.get(i) ?? rotation));
      visible.push(wanted.some((part) => part.test(name)) || (visible[parent] ?? false));
      if (mesh === null) return;
      mesh.visible = visible[i]!;
      mesh.geometry = levels[Math.min(lod, levels.length - 1)]!;
    });
    this.scene.updateMatrixWorld(true);
    for (const { mesh } of this.shown) if (mesh?.visible) bounds.union(boundsOf(mesh));
    if (bounds.isEmpty()) throw new Error(`Nothing in this pack is called "${only}"`);
    this.low.copy(bounds.min);
    bounds.getCenter(this.middle);
    bounds.getSize(this.half).multiplyScalar(0.5);
    this.radius = this.half.length();
    this.#studio.show(show);
    this.#studio.fit(this.low, this.middle, this.radius);
    this.camera.near = this.radius * 0.02;
    this.camera.far = this.radius * 80;
    this.camera.updateProjectionMatrix();
  }

  /** The same sums as `orbit` in assets-src/lib/studio.py. */
  orbit(azimuth: number, height: number, zoom: number): FreeCam {
    const [a, e] = [azimuth * Math.PI / 180, height * Math.PI / 180];
    const way = new Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    const across = new Vector3(Math.cos(a), 0, -Math.sin(a));
    const above = way.clone().cross(across);
    const tall = Math.tan(FOV / 2 * Math.PI / 180);
    const wide = tall * this.camera.aspect;
    let away = 0;
    for (let corner = 0; corner < 8; corner++) {
      const p = new Vector3(corner & 1 ? 1 : -1, corner & 2 ? 1 : -1, corner & 4 ? 1 : -1).multiply(this.half);
      away = Math.max(away, p.dot(way) + Math.max(Math.abs(p.dot(across)) / wide, Math.abs(p.dot(above)) / tall));
    }
    const eye = way.multiplyScalar(away * 1.04 / zoom).add(this.middle);
    return { p: eye.toArray(), t: this.middle.toArray(), fov: FOV };
  }

  /** Any camera by its name. */
  view(name: string): FreeCam {
    const known = ORBITS[name];
    if (known !== undefined) return this.orbit(...known);
    const [azimuth, height, zoom = 1] = name.split('_').map(Number);
    if (azimuth !== undefined && height !== undefined && Number.isFinite(azimuth + height + zoom)) return this.orbit(azimuth, height, zoom);
    const index = this.pack.nodes.findIndex((node) => node.name === name && name.startsWith('dock:'));
    const docks = this.pack.nodes.filter((node) => node.name.startsWith('dock:')).map((node) => node.name);
    if (index < 0) throw new Error(`There is no camera "${name}", only ${[...Object.keys(ORBITS), ...docks].join(', ')} or 30_20_1.2`);
    const { object } = this.shown[index]!;
    const { distance, fov } = this.pack.nodes[index]!.props as { distance: number; fov: number };
    const eye = object.getWorldPosition(new Vector3());
    const target = new Vector3(0, 0, -distance).applyQuaternion(object.getWorldQuaternion(new Quaternion())).add(eye);
    return { p: eye.toArray(), t: target.toArray(), fov };
  }

  triangles(i: number): number {
    return (this.shown[i]!.mesh?.geometry.index?.count ?? 0) / 3;
  }

  /** Every name with its triangles, indented below what it hangs on. */
  list(): { name: string; depth: number; triangles: number }[] {
    const depths: number[] = [];
    return this.pack.nodes.map(({ name, parent }, i) => {
      depths.push(parent < 0 ? 0 : depths[parent]! + 1);
      return { name, depth: depths[i]!, triangles: this.triangles(i) };
    });
  }
}

/** Skinned meshes are measured as they are bent. */
function boundsOf(mesh: Mesh): Box3 {
  if (!(mesh instanceof SkinnedMesh)) return new Box3().setFromObject(mesh, true);
  mesh.computeBoundingBox();
  return mesh.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
}

function fillPanel(panel: HTMLElement, bench: Bench, choice: Choice, change: (choice: Choice) => void): void {
  const picker = (label: string, options: readonly string[], chosen: string, pick: (value: string) => void) => {
    const select = document.createElement('select');
    select.append(...options.map((option) => new Option(option === '' ? 'as modelled' : option, option, false, option === chosen)));
    select.addEventListener('change', () => pick(select.value));
    const line = document.createElement('label');
    line.append(label, select);
    return line;
  };
  const levels = Math.max(...bench.shown.map((shown) => shown.levels.length));
  const title = document.createElement('h1');
  title.textContent = bench.pack.name;
  const names = document.createElement('ul');
  const lines = bench.list();
  names.append(...lines.map(({ name, depth, triangles }) => {
    const line = document.createElement('li');
    line.style.paddingLeft = `${depth * 12}px`;
    const count = document.createElement('span');
    count.textContent = triangles > 0 ? triangles.toLocaleString('en') : '';
    line.append(name, count);
    line.addEventListener('click', () => change({ ...choice, only: choice.only === name ? '*' : name }));
    return line;
  }));
  panel.replaceChildren(
    title, `${lines.length} nodes, ${lines.reduce((sum, { triangles }) => sum + triangles, 0).toLocaleString('en')} triangles`,
    picker('show', SHOWS, choice.show, (show) => change({ ...choice, show: show as Show })),
    picker('pose', ['', ...bench.pack.poses.keys()], choice.pose, (pose) => change({ ...choice, pose })),
    picker('simpler', Array.from({ length: levels }, (_, i) => String(i)), String(choice.lod), (lod) => change({ ...choice, lod: Number(lod) })),
    names,
  );
}

function readChoice(query: URLSearchParams): Choice {
  const show = (query.get('show') ?? 'look') as Show;
  if (!SHOWS.includes(show)) throw new Error(`show is one of ${SHOWS.join(', ')}, not "${show}"`);
  return { show, only: query.get('only') ?? '*', pose: query.get('pose') ?? '', lod: Number(query.get('lod') ?? 0) };
}

async function start(canvas: HTMLCanvasElement, panel: HTMLElement, renderer: WebGLRenderer): Promise<Bench> {
  const query = new URLSearchParams(location.search);
  const publicRoot = import.meta.env.DEV ? '/' : new URL(/* @vite-ignore */ '..', import.meta.url).href;
  const pack = await loadPack(`${publicRoot}assets/packs/${query.get('pack') ?? 'samples'}.wasm`);
  const bench = new Bench(pack, renderer);
  let choice = readChoice(query);
  const change = (next: Choice) => {
    choice = next;
    bench.set(choice);
    fillPanel(panel, bench, choice, change);
  };
  change(choice);
  panel.hidden = (query.get('panel') ?? (testing ? '0' : '1')) === '0';

  const look = cameraMarks(bench.camera, {});
  const fit = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const { clientWidth: width, clientHeight: height } = canvas;
    renderer.setSize(width, height, false);
    bench.camera.aspect = width / Math.max(1, height);
    bench.camera.updateProjectionMatrix();
  };
  addEventListener('resize', fit);
  fit();
  look(bench.view('three'));
  provide({
    cam: (where) => look(typeof where === 'string' ? bench.view(where) : where),
    state: () => ({ ...choice, nodes: bench.list(), poses: [...pack.poses.keys()] }),
    send: (command) => change({ ...choice, ...(command as Partial<Choice>) }),
    hit: screenHit(bench.camera, canvas, (name) => bench.scene.getObjectByName(name)),
    text: () => bench.list().map(({ name, depth, triangles }) => `${'  '.repeat(depth)}${name} ${triangles || ''}`.trimEnd()).join('\n'),
  });
  return bench;
}

const canvas = document.querySelector<HTMLCanvasElement>('#view');
const panel = document.querySelector<HTMLElement>('#panel');
if (canvas === null || panel === null) throw new Error('bench/pack.html has no canvas or no panel');
const renderer = new WebGLRenderer({ canvas, antialias: true });
const loop = new Loop('real');
installTestApi(loop);
provide({ look: counters(renderer, loop) });
const started = start(canvas, panel, renderer);
whenReady(started, 'the pack');
const bench = await started;
if (!testing) {
  const controls = new OrbitControls(bench.camera, canvas);
  controls.target = bench.middle; // the same vector, so that it turns about whatever the panel picks
  loop.on('input', () => controls.update());
}
loop.on('render', () => renderer.render(bench.scene, bench.camera));
loop.start();
