/**
 * Draws tufts of cotton: one call for all there are. A tuft is a card with a relief on it, made of
 * fibres (`assets-src/fx/wool.py`), so it bulges into what stands beside it instead of being cut off by it.
 * It gets thin because less and less of its fibres are shown, never because it fades.
 */
import {
  BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh,
  WebGLRenderTarget,
} from 'three';
import type { PerspectiveCamera, ShaderMaterial } from 'three';
import { UNPACK } from '../render/glsl/lens.ts';
import { Screen, screenMaterial } from '../render/screen.ts';
import type { Stage } from '../render/stage.ts';
import { stuff } from './stuff.ts';

/** Which of the sixteen tufts of the picture are what. */
export const TUFTS = { clump: [0, 8], torn: [8, 4], strand: [12, 4] } as const;

const VERTEX = /* glsl */ `
attribute vec4 at;       // middle, half its width
attribute vec4 pull;     // the way it is drawn out, times how much; and how far it is turned
attribute vec4 looks;    // colour, which tuft, from what height on its fibres are shown, light that is left inside the cloud
varying vec2 vUv;
varying vec4 vCut;       // cut, light left, half its width, mirrored
varying vec3 vTint;
flat varying vec3 vSide;
flat varying vec3 vUp;
flat varying vec3 vOut;
void main() {
  vec3 toEye = normalize(cameraPosition - at.xyz), side, up;
  facing(toEye, side, up);
  float much = length(pull.xyz), turn = pull.w;
  vec2 way = vec2(dot(pull.xyz, side), dot(pull.xyz, up));
  float seen = length(way);
  // Drawn out along its way. Whoever looks along it sees none of that.
  if (much > 0.02) turn = atan(-way.x, way.y) + pull.w * (1.0 - smoothstep(0.0, 0.3, seen / much));
  vec3 u = side * cos(turn) + up * sin(turn), v = up * cos(turn) - side * sin(turn);
  float big = at.w, span = 1.0 + seen;
  vec3 p = at.xyz + (u * position.x / sqrt(span) + v * position.y * span) * big;
  float mirror = luck(looks.y * 7.0 + floor(looks.x)) > 0.5 ? -1.0 : 1.0;
  float tile = floor(looks.y);
  vUv = (vec2(mod(tile, 4.0), floor(tile / 4.0)) + vec2(position.x * mirror, position.y) * 0.496 + 0.5) * 0.25;
  // Whoever walks into a cloud parts it.
  float away = distance(cameraPosition, at.xyz);
  float cut = looks.z + (1.0 - smoothstep(big * 0.5, big * 1.3 + 0.12, away)) * 0.8;
  vCut = vec4(cut, looks.w, big, mirror);
  vTint = tintOf(looks.x, 0.0);
  // Combed out as thin as that, light passes through more of it, and takes its colour along.
  if (tile > 11.5) vTint *= 0.55 + 0.45 * vTint;
  vSide = u;
  vUp = v;
  vOut = toEye;
  lightUp(p, big);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  if (cut >= 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uWool;
uniform mat4 projectionMatrix;
varying vec2 vUv;
varying vec4 vCut;
varying vec3 vTint;
flat varying vec3 vSide;
flat varying vec3 vUp;
flat varying vec3 vOut;
void main() {
  vec4 t = texture(uWool, vUv);
  // The last row of the picture is combed out: a veil, and one sees the wall through it.
  float veil = step(0.75, vUv.y);
  // The less there is left of it the sharper: it falls to pieces, and never gets pale.
  float cover = smoothstep(vCut.x, vCut.x + mix(0.30, 0.45, veil) * clamp(1.4 - 1.4 * vCut.x, 0.12, 1.0), t.a) * mix(1.0, 0.55, veil);
  if (cover < 0.01) discard;
  vec2 lean = t.xy * 2.0 - 1.0;
  lean.x *= vCut.w;
  // The torn rim of a tuft is thin, and where it has been pulled apart all of it is.
  float thick = clamp((t.a - vCut.x) * 1.6 + t.z * 0.7, 0.0, 1.0);
  vec3 n = normalize(vSide * lean.x + vUp * lean.y + vOut * sqrt(max(0.05, 1.0 - dot(lean, lean))));
  float inner = vCut.y * mix(0.70, 1.0, smoothstep(0.02, 0.42, t.z + (1.0 - thick) * 0.3));

  float clearly;
  vec3 to = mainLight(clearly);
  float facingIt = dot(n, to) * clearly;
  vec3 front = fromVolume(n) * mix(vec3(0.92, 0.985, 1.07), vec3(1.10, 1.0, 0.88), smoothstep(-0.6, 0.7, facingIt)) * (1.0 + facingIt * 0.55);
  // Held against the light, cotton glows, and most where there is least of it.
  float against = max(dot(to, -vOut), 0.0) * clearly;
  vec3 behind = fromVolume(-vOut) * (0.30 + 1.5 * against * against);
  // White cotton swallows next to nothing: light that has gone in comes out again somewhere, whichever side it came from.
  vec3 light = front * inner * 1.15 + vec3(vRed.w, vGreen.w, vBlue.w) * 0.45 * vCut.y + behind * exp(-3.2 * thick) * 0.9;

  if (vLit.x > 0.0 && most(uSunColour) > 0.0) {
    float nl = dot(n, uSunTo), into = max(dot(uSunTo, -vOut), 0.0);
    float sun = vLit.x * (vLit.z > 0.0 ? mix(1.0, mix(0.08, 1.0, throughLeaves(vPos)), vLit.z) : 1.0);
    light += uSunColour * sun * (clamp((nl + 0.35) / 1.82, 0.0, 1.0) * inner + (0.12 + into * into * into * 1.4) * exp(-3.5 * thick));
  }
  if (vLit.y > 0.0 && most(uLampColour) > 0.0) {
    vec3 way;
    float far;
    vec3 lamp = lampLight(vPos, way, far) * vLit.y;
    float into = max(dot(way, -vOut), 0.0);
    light += lamp * (clamp((dot(n, way) + 0.35) / 1.82, 0.0, 1.0) * inner + (0.12 + into * into * 1.2) * exp(-3.5 * thick));
  }
  // A few fibres stand up and catch more of it than the rest.
  light *= vTint * (0.88 + 0.24 * smoothstep(0.35, 0.95, t.a));
  oColour = vec4(shown(light) * cover, cover);

  // As high as its relief: a tuft lies against a pipe and isn't sliced by it.
  vec3 p = vPos + vOut * (t.z * 0.8 - 0.12) * vCut.z;
  vec4 q = projectionMatrix * viewMatrix * vec4(p, 1.0);
  gl_FragDepth = clamp(q.z / q.w * 0.5 + 0.5, 0.0, 1.0);
}
`;

/** Two by two fields, because light is gathered at the corners. */
function card(): InstancedBufferGeometry {
  const shape = new InstancedBufferGeometry();
  const [position, index]: [number[], number[]] = [[], []];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) position.push(i - 1, j - 1, 0);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const a = j * 3 + i;
    index.push(a, a + 1, a + 4, a, a + 4, a + 3);
  }
  return shape.setAttribute('position', new BufferAttribute(new Float32Array(position), 3)).setIndex(index) as InstancedBufferGeometry;
}

const loaded = new WeakMap<Stage, Promise<WebGLRenderTarget>>();

/** The picture, with smaller ones for tufts that are far away. Whoever asks gets the same one. */
export function loadWool(stage: Stage): Promise<WebGLRenderTarget> {
  let wool = loaded.get(stage);
  if (wool === undefined) loaded.set(stage, wool = unpackWool(stage));
  return wool;
}

async function unpackWool(stage: Stage): Promise<WebGLRenderTarget> {
  const grey = await stage.pictures.grey('assets/fx/wool.webp');
  const side = (grey.image as { width: number }).width / 2;
  const target = new WebGLRenderTarget(side, side, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  const unpack = screenMaterial(UNPACK, { uPicture: { value: grey }, uTile: { value: [side, side] }, uFrom: { value: [0, 0] }, uShrink: { value: 1 } });
  const screen = new Screen(stage.renderer);
  const before = stage.renderer.getRenderTarget();
  screen.draw(unpack, target);
  stage.renderer.setRenderTarget(before);
  screen.dispose();
  unpack.dispose();
  grey.dispose();
  return target;
}

/** One tuft as it is laid out. Lengths in metres. */
export interface Tuft {
  x: number;
  y: number;
  z: number;
  /** Half its width. */
  big: number;
  /** The way it is drawn out, times how much. */
  px: number;
  py: number;
  pz: number;
  turn: number;
  colour: number;
  tile: number;
  /** 0 all of it, 1 nothing. */
  cut: number;
  /** Light that gets to it through the others. */
  open: number;
}

const HELD = 12;

export class Cloud {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly room: number;
  /** Tufts that are drawn, and how many pictures full they are together, the last time they were laid out. */
  count = 0;
  covers = 0;
  /** So many pictures full it may be. Beyond that every tuft gets a little smaller. */
  most = Infinity;
  readonly #stage: Stage;
  readonly #numbers: Float32Array;
  readonly #far: Float32Array;
  readonly #order: Uint16Array;
  readonly #attributes: InstancedBufferAttribute[];

  constructor(stage: Stage, wool: WebGLRenderTarget, room: number) {
    this.#stage = stage;
    this.room = room;
    this.#numbers = new Float32Array(room * HELD);
    this.#far = new Float32Array(room);
    this.#order = new Uint16Array(room);
    const shape = card();
    this.#attributes = ['at', 'pull', 'looks'].map((name) => {
      const attribute = new InstancedBufferAttribute(new Float32Array(room * 4), 4);
      attribute.setUsage(DynamicDrawUsage);
      shape.setAttribute(name, attribute);
      return attribute;
    });
    shape.instanceCount = 0;
    this.mesh = new Mesh(shape, stuff(stage, VERTEX, FRAGMENT, { uWool: { value: wool.texture } }));
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => {};
    this.mesh.renderOrder = 6;
    stage.join(this.mesh, { casts: false });
  }

  begin(): void {
    this.count = 0;
  }

  add(t: Tuft): void {
    if (this.count >= this.room || t.cut >= 1 || t.big <= 0) return;
    const n = this.#numbers;
    const i = this.count++ * HELD;
    n[i] = t.x; n[i + 1] = t.y; n[i + 2] = t.z; n[i + 3] = t.big;
    n[i + 4] = t.px; n[i + 5] = t.py; n[i + 6] = t.pz; n[i + 7] = t.turn;
    n[i + 8] = t.colour; n[i + 9] = t.tile; n[i + 10] = t.cut; n[i + 11] = t.open;
  }

  /** Puts the furthest first, as one has to with things one can see through. */
  end(): void {
    const { count } = this;
    const camera: PerspectiveCamera = this.#stage.camera;
    const [n, far, order] = [this.#numbers, this.#far, this.#order];
    const e = camera.position;
    for (let k = 0; k < count; k++) {
      const i = k * HELD;
      const d = Math.hypot(n[i]! - e.x, n[i + 1]! - e.y, n[i + 2]! - e.z);
      far[k] = d;
      let at = k;
      while (at > 0 && far[order[at - 1]!]! < d) {
        order[at] = order[at - 1]!;
        at--;
      }
      order[at] = k;
    }
    let size = 1;
    this.covers = this.#measure(size);
    // What hangs over the edge of the picture doesn't shrink in step with the rest, so it takes a few goes.
    for (let i = 0; i < 6 && this.covers > this.most; i++) {
      size *= Math.sqrt(this.most / this.covers) * 0.99;
      this.covers = this.#measure(size);
    }
    if (size < 1) for (let k = 0; k < count; k++) n[k * HELD + 3]! *= size;
    for (let part = 0; part < 3; part++) {
      const attribute = this.#attributes[part]!;
      const to = attribute.array as Float32Array;
      for (let k = 0; k < count; k++) {
        const from = order[k]! * HELD + part * 4;
        for (let c = 0; c < 4; c++) to[k * 4 + c] = n[from + c]!;
      }
      attribute.needsUpdate = true;
    }
    this.mesh.geometry.instanceCount = count;
    this.mesh.visible = count > 0;
  }

  /** How many pictures full the cards are, if each is `size` times as big: only what is in the picture counts. */
  #measure(size: number): number {
    const camera: PerspectiveCamera = this.#stage.camera;
    const n = this.#numbers, m = camera.matrixWorld.elements, e = camera.position;
    const focal = 1 / Math.tan((camera.fov * Math.PI) / 360);
    let sum = 0;
    for (let k = 0; k < this.count; k++) {
      const i = k * HELD;
      const x = n[i]! - e.x, y = n[i + 1]! - e.y, z = n[i + 2]! - e.z, big = n[i + 3]! * size;
      const deep = -(x * m[8]! + y * m[9]! + z * m[10]!), away = Math.hypot(x, y, z);
      // As in the shader: whoever walks into a cloud parts it.
      const near = Math.min(1, Math.max(0, (away - big * 0.5) / (big * 0.8 + 0.12)));
      if (deep <= 0.02 || n[i + 10]! + (1 - near * near * (3 - 2 * near)) * 0.8 >= 1) continue;
      // Drawn out it is longer than it gets narrower.
      const half = (big * focal * (1 + Math.hypot(n[i + 4]!, n[i + 5]!, n[i + 6]!)) ** 0.25) / deep;
      const u = ((x * m[0]! + y * m[1]! + z * m[2]!) * focal) / deep, v = ((x * m[4]! + y * m[5]! + z * m[6]!) * focal) / deep;
      const wide = Math.min(camera.aspect, u + half) - Math.max(-camera.aspect, u - half), high = Math.min(1, v + half) - Math.max(-1, v - half);
      if (wide > 0 && high > 0) sum += (wide * high) / (4 * camera.aspect);
    }
    return sum;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
