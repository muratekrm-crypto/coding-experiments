/**
 * A picture of any scene in two or three seconds, without a browser, a graphics card or a place in the queue: whatever
 * a test puts together in Node, drawn triangle by triangle. It shows what stands where, in which colour, and what is
 * in front of what. It knows nothing of materials, glass, lamps or shadows; docs/testing.md says when that is enough.
 *
 *     const sheet = new Sheet([640, 360], 3);
 *     sheet.add(l.scene, l.camera);      // as often as something has changed
 *     sheet.save('shots/wire.jpg');
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DoubleSide, Matrix4, Mesh, PerspectiveCamera, SkinnedMesh, Vector3, Vector4 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { BOOK_WIDTH, SCHEME_ROW } from '../../src/world/render/book.ts';
import { CRAFT_NAMES } from '../../src/world/render/craft.ts';
import { SceneMaterial } from '../../src/world/render/materials.ts';
import { FIRST_SLOT, SLOTS } from '../../src/world/render/palette.ts';

export type Size = readonly [width: number, height: number];

/** Where the only light comes from, and what is behind everything. */
const SUN = new Vector3(-0.4, 0.8, -0.45).normalize();
const [NIGHT, NEAR, FAR] = [0.12, 0.02, 60];
/** How much light everything has anyway, how much more from above, and how much of the sun. */
const LIGHT = { all: 0.24, above: 0.25, sun: 1.3 };
/** Dirt in a corner, in linear light, and how much of it one sees. */
const [DIRT, DIRTY] = [[0.012, 0.01, 0.008], 0.8] as const;
/** What glitters, a lot or a little, by a part of the name of its craft. */
const GLITTERS = [[/steel|chrome|foil|sheet/, 0.9], [/bakelite|lens|vinyl|porcelain|paint/, 0.45], [/./, 0.08]] as const;
/** `mat.z` of something that is as shiny as its kind usually is. */
const SHINE = 128;

const glitter = CRAFT_NAMES.map((name) => GLITTERS.find(([of]) => of.test(name))![1]);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Where in the book the colour of a vertex is: in the palette, or in what this material paints its slots with. */
function rowOf(colour: number, scheme: number): number {
  if (colour < FIRST_SLOT) return colour * 4;
  const each = BOOK_WIDTH / SLOTS.length;
  return ((SCHEME_ROW + Math.floor(scheme / each)) * BOOK_WIDTH + (scheme % each) * SLOTS.length + colour - FIRST_SLOT) * 4;
}

/** Every corner on the picture (x, y, metres away), in the world, and the way it faces. */
function corners(mesh: Mesh<BufferGeometry>, view: Matrix4, [width, height]: Size): { seen: Float32Array; at: Float32Array; faces: Float32Array } {
  const { position, normal, skinIndex, skinWeight } = mesh.geometry.attributes;
  const [seen, at, faces] = [new Float32Array(position!.count * 3), new Float32Array(position!.count * 3), new Float32Array(position!.count * 3)];
  const [p, n, sum, one, on] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector4()];
  const [bone, back] = [new Matrix4(), new Matrix4()];
  const limb = mesh instanceof SkinnedMesh ? mesh : null;
  if (limb !== null) {
    limb.skeleton.update();
    back.multiplyMatrices(limb.matrixWorld, limb.bindMatrixInverse);
  }
  const bends = (spot: Vector3, i: number): void => {
    spot.applyMatrix4(limb!.bindMatrix);
    sum.set(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const pull = skinWeight!.getComponent(i, k);
      if (pull > 0) sum.addScaledVector(one.copy(spot).applyMatrix4(bone.fromArray(limb!.skeleton.boneMatrices!, skinIndex!.getComponent(i, k) * 16)), pull);
    }
    spot.copy(sum).applyMatrix4(back);
  };
  for (let i = 0; i < position!.count; i++) {
    p.fromBufferAttribute(position!, i);
    n.fromBufferAttribute(normal!, i);
    if (limb === null) {
      p.applyMatrix4(mesh.matrixWorld);
      n.transformDirection(mesh.matrixWorld);
    } else {
      n.multiplyScalar(0.001).add(p);
      bends(p, i);
      bends(n, i);
      n.sub(p).normalize();
    }
    p.toArray(at, i * 3);
    n.toArray(faces, i * 3);
    on.set(p.x, p.y, p.z, 1).applyMatrix4(view);
    seen.set([(on.x / on.w * 0.5 + 0.5) * width, (0.5 - on.y / on.w * 0.5) * height, on.w], i * 3);
  }
  return { seen, at, faces };
}

/** Red, green and blue of every pixel. `camera` is where one looks from: its place, its turn and its `fov` count. */
export function draw(scene: Object3D, camera: PerspectiveCamera, size: Size): Uint8Array {
  const [width, height] = size;
  scene.updateMatrixWorld();
  const eye = new PerspectiveCamera(camera.fov, width / height, NEAR, FAR);
  camera.updateWorldMatrix(true, false);
  camera.matrixWorld.decompose(eye.position, eye.quaternion, eye.scale);
  eye.updateMatrixWorld();
  const view = new Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
  const depth = new Float32Array(width * height).fill(Infinity);
  const light = new Float32Array(width * height * 3).fill(NIGHT);
  const [face, half] = [new Vector3(), new Vector3()];

  const paints = (mesh: Mesh<BufferGeometry>, material: SceneMaterial): void => {
    const { index, drawRange, attributes: { mat, mask } } = mesh.geometry;
    const { seen, at, faces } = corners(mesh, view, size);
    const book = (material.uniforms['uBook']!.value as { image: { data: Float32Array } }).image.data;
    const scheme = material.uniforms['uScheme']!.value as number;
    const end = Math.min(index!.count, drawRange.start + drawRange.count);
    for (let i = drawRange.start; i + 2 < end; i += 3) {
      const [a, b, c] = [index!.getX(i), index!.getX(i + 1), index!.getX(i + 2)];
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = [seen[a * 3]!, seen[a * 3 + 1]!, seen[a * 3 + 2]!, seen[b * 3]!, seen[b * 3 + 1]!, seen[b * 3 + 2]!, seen[c * 3]!, seen[c * 3 + 1]!, seen[c * 3 + 2]!];
      if (az < NEAR || bz < NEAR || cz < NEAR) continue;
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      const behind = area > 0;
      if (Math.abs(area) < 1e-6 || (behind && material.side !== DoubleSide)) continue;
      const [left, right] = [Math.max(0, Math.floor(Math.min(ax, bx, cx))), Math.min(width - 1, Math.ceil(Math.max(ax, bx, cx)))];
      const [top, bottom] = [Math.max(0, Math.floor(Math.min(ay, by, cy))), Math.min(height - 1, Math.ceil(Math.max(ay, by, cy)))];
      const row = rowOf(mat!.getY(c), scheme);
      const gloss = glitter[mat!.getX(c)] ?? 0;
      for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
        const u = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area;
        const v = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area;
        const w = 1 - u - v;
        if (u < 0 || v < 0 || w < 0) continue;
        const pixel = y * width + x;
        const far = 1 / (u / az + v / bz + w / cz);
        if (far >= depth[pixel]!) continue;
        depth[pixel] = far;
        const between = (of: Float32Array, k: number): number => of[a * 3 + k]! * u + of[b * 3 + k]! * v + of[c * 3 + k]! * w;
        face.set(between(faces, 0), between(faces, 1), between(faces, 2)).normalize().multiplyScalar(behind ? -1 : 1);
        half.set(between(at, 0), between(at, 1), between(at, 2)).sub(eye.position).normalize().negate().add(SUN).normalize();
        const open = mask === undefined ? 1 : mask.getX(a) * u + mask.getX(b) * v + mask.getX(c) * w;
        const dirt = mask === undefined ? 0 : DIRTY * (mask.getZ(a) * u + mask.getZ(b) * v + mask.getZ(c) * w);
        const lit = LIGHT.all + LIGHT.above * (face.y * 0.5 + 0.5) + LIGHT.sun * Math.max(0, face.dot(SUN));
        const spark = Math.max(0, face.dot(half)) ** (30 + 60 * gloss) * gloss * (mat!.getZ(c) / SHINE);
        for (let k = 0; k < 3; k++) light[pixel * 3 + k] = (mix(book[row + k]!, DIRT[k]!, dirt) * lit + spark) * (0.35 + 0.65 * open);
      }
    }
  };
  scene.traverseVisible((mesh) => {
    if (!(mesh instanceof Mesh) || mesh.geometry.index === null || mesh.geometry.getAttribute('mat') === undefined) return;
    const { material } = mesh as Mesh<BufferGeometry>;
    if (material instanceof SceneMaterial && material.kind === 'set' && material.visible) paints(mesh, material);
  });
  return Uint8Array.from(light, (one) => 255 * Math.min(1, one * 1.1) ** (1 / 2.2));
}

/** Pictures side by side, in the order in which they were taken. */
export class Sheet {
  readonly #size: Size;
  readonly #across: number;
  readonly #all: Uint8Array[] = [];

  constructor(size: Size, across = 3) {
    [this.#size, this.#across] = [size, across];
  }

  add(scene: Object3D, camera: PerspectiveCamera): void {
    this.#all.push(draw(scene, camera, this.#size));
  }

  /** A .png or a .jpg, by its name. */
  save(file: string): void {
    const [width, height] = this.#size;
    const across = Math.min(this.#across, this.#all.length);
    const down = Math.ceil(this.#all.length / across);
    const sheet = new Uint8Array(width * across * height * down * 3);
    this.#all.forEach((one, i) => {
      for (let y = 0; y < height; y++) {
        const to = (Math.floor(i / across) * height + y) * width * across + (i % across) * width;
        sheet.set(one.subarray(y * width * 3, (y + 1) * width * 3), to * 3);
      }
    });
    mkdirSync(dirname(file), { recursive: true });
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${width * across}x${height * down}`, '-i', '-', '-frames:v', '1', '-update', '1', '-q:v', '3', file], { input: sheet });
    console.log(file);
  }
}
