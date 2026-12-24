/**
 * What the glasses show of the shelves. Every slot is a small stage: the more it was looked at, the more light and colour
 * its goods keep, and what nobody has eyes for lies in the dark. Along its front edge hangs a string of small lamps: none
 * where nobody looks, a few cold ones for few looks, a dense warm row for many. Two draw calls for the whole shop.
 */
import {
  AddEquation, BoxGeometry, BufferAttribute, CustomBlending, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor,
  OneMinusSrcAlphaFactor, RawShaderMaterial, Sphere, ZeroFactor, type IUniform, type Scene,
} from 'three';
import { furniture } from '../../data/index';
import type { SimContext } from '../../sim/types';
import { slotAt } from '../../sim/state/displays';
import { headingOfTurn } from '../../shared/heading';
import { exposure } from '../finish';
import { inkColour } from '../material/inks';
import type { Ink } from '../../data/types';
import { lampsFor } from '../../game/glasses/levels';

type World = Pick<SimContext, 'state' | 'derived'>;

/** What a slot shows, 0 to 1 each; `lamps` counts. */
export interface Stage {
  /** Below 0 it is darker than the house. */
  light: number;
  lamps: number;
}

export interface Shelves {
  /** All slots, after furniture was moved or another shop was loaded. */
  build(world: World): void;
  /** What everybody has looked at so far on this day. */
  show(world: World, looks: Readonly<Record<string, { looks: number }>>): void;
  /** Instead of that: how much light each slot gets. Those that are not named get `rest`. */
  light(of: ReadonlyMap<string, number>, rest: number): void;
  /** The one that is pointed at, and where the same goods would do better. */
  point(slot: string | null, better: string | null): void;
  /** `up`: 0 to 1, how far the glasses are, for so many seconds. `lamps`: how bright the footlights are. */
  frame(dt: number, up: number, seconds: number, lamps: number): void;
  dispose(): void;
}

/** Light for nobody and for one to five lamps. */
const LIGHTS = [-1, 0.1, 0.26, 0.46, 0.72, 1] as const;
/** Few looks are cold, many are warm. */
const GELS: readonly Ink[] = ['bulk_blue', 'bulk_blue', 'sky', 'butter', 'lamp', 'apricot'];
const POINTED = 0.3;
const BETTER = 0.45;
/** Metres between two lamps where only one look in a while falls; with five times the light it is a fifth of that. */
const APART = 0.25;
/** Per second: stage lights are dimmed, not switched. */
const FADES = 9;
/** Metres around the goods, so that nothing pokes out of its light. */
const ROOM = 0.012;

const vec3 = (ink: Ink) => `vec3(${inkColour(ink).map((part) => part.toFixed(4)).join(', ')})`;
const list = (name: string, colours: readonly Ink[]) => `const vec3 ${name}[${colours.length}] = vec3[](${colours.map(vec3).join(', ')});`;

const head = /* glsl */ `
precision highp float;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform vec3 uEye;
in vec4 iAt;       // x, y, z of the middle of its front edge, heading
in vec4 iSize;     // width, height, depth, 1: open to the left, 2: to the right, 4: to the top
in vec4 iShow;     // light, lamps, pointed at, better than what is pointed at; 0 to 1 all of them but the lamps
uniform float uUp;
uniform float uSeconds;

/** Somebody walks down the row and turns them up, one after the other, the nearest first. */
float turnedUp() {
  return uUp * smoothstep(0.0, 0.22, uSeconds - 0.12 - 0.045 * distance(uEye, iAt.xyz));
}
`;

const lightVertex = /* glsl */ `${head}
in vec3 position;
in vec3 normal;
flat out float vLight;
void main() {
  int open = int(iSize.w + 0.5);
  bool isShut = (normal.x < -0.5 && (open & 1) == 0) || (normal.x > 0.5 && (open & 2) == 0) || (normal.y > 0.5 && (open & 4) == 0) || normal.y < -0.5 || normal.z < -0.5;
  vLight = (iShow.x + iShow.z * ${POINTED.toFixed(2)} + iShow.w * ${BETTER.toFixed(2)}) * turnedUp();
  vec3 p = vec3(position.x * iSize.x, position.y * iSize.y, (position.z - 0.5) * iSize.z + ${ROOM.toFixed(3)});
  float c = cos(iAt.w);
  float s = sin(iAt.w);
  vec3 world = iAt.xyz + vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x);
  gl_Position = isShut || abs(vLight) < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * (viewMatrix * vec4(world, 1.0));
}
`;

const lightFragment = /* glsl */ `
precision highp float;
flat in float vLight;
layout(location = 0) out vec4 oLight;
layout(location = 1) out vec4 oShape;
void main() {
  oLight = vec4(0.0, 0.0, 0.0, vLight);
  oShape = vec4(0.0);
}
`;

const lampVertex = /* glsl */ `${head}
in vec2 position;
out vec2 vAt;      // metres from the middle of the edge
flat out vec4 vShow;
flat out float vWidth;
flat out float vUp;
void main() {
  vShow = iShow;
  vWidth = iSize.x;
  vUp = turnedUp();
  float c = cos(iAt.w);
  float s = sin(iAt.w);
  vec3 along = vec3(c, 0.0, -s);
  vec3 out_ = vec3(s, 0.0, c);
  // They turn round the edge towards whoever looks, so they are as bright from above as from in front.
  vec3 middle = iAt.xyz + out_ * 0.02 + vec3(0.0, 0.004, 0.0);
  vec3 to = uEye - middle;
  to = normalize(to - along * dot(to, along));
  vec3 up = cross(to, along);
  vAt = position * vec2(iSize.x * 0.5, 0.07);
  vec3 world = middle + along * vAt.x + up * vAt.y;
  gl_Position = (iShow.y < 0.02 && iShow.z < 0.02 && iShow.w < 0.02) || vUp <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * (viewMatrix * vec4(world, 1.0));
}
`;

const lampFragment = /* glsl */ `
precision highp float;
in vec2 vAt;
flat in vec4 vShow;
flat in float vWidth;
flat in float vUp;
uniform float uExposure;
layout(location = 0) out vec4 oLight;
layout(location = 1) out vec4 oShape;
${list('GELS', GELS)}
void main() {
  float pixel = length(vec2(dFdx(vAt.x), dFdy(vAt.x)));
  float lamps = vShow.y;
  float count = ceil(lamps - 0.02);
  vec3 gel = mix(GELS[int(clamp(floor(lamps), 0.0, 5.0))], GELS[int(clamp(ceil(lamps), 0.0, 5.0))], fract(lamps));
  float lit = min(lamps, 1.0);
  float ends = smoothstep(0.0, 0.012, vWidth * 0.5 - 0.004 - abs(vAt.x));
  // A string of small lamps along the whole edge. The more looks, the closer together, and the thicker what they hang on.
  float many = max(1.0, floor(vWidth * count / ${APART.toFixed(3)} + 0.5));
  float gap = vWidth / many;
  float n = clamp(floor(vAt.x / gap + many * 0.5), 0.0, many - 1.0);
  float far = length(vec2(vAt.x - (n + 0.5 - many * 0.5) * gap, vAt.y - 0.006));
  float size = max(0.0088 + 0.0006 * lamps, pixel * 1.15);
  float bulb = 1.0 - smoothstep(size - pixel, size + pixel, far);
  float glow = 0.42 * exp(-far * far / (0.026 * 0.026));
  float rail = max(0.0010 + 0.0012 * lamps, pixel * 0.6);
  float line = (1.0 - smoothstep(rail, rail + pixel, abs(vAt.y + 0.01))) * ends;
  float strength = (0.5 + 0.1 * lamps) * lit;
  vec3 light = gel * (glow * strength + line * (0.25 + 0.05 * lamps) * lit) + mix(gel, vec3(1.0), 0.45) * bulb * strength;
  float cover = max(bulb, line * 0.8) * lit;
  // What one points at has a bright edge, also where nobody has looked.
  float edge = (1.0 - smoothstep(0.0018, 0.0018 + pixel, abs(vAt.y + 0.01))) * ends * vShow.z;
  light = mix(light, ${vec3('milk')} * 0.8, edge * 0.85);
  cover = max(cover, edge);
  // And there it would do better: a dotted line, as on a pattern for sewing.
  float dash = smoothstep(0.0, pixel, 0.013 - abs(mod(vAt.x, 0.04) - 0.02));
  float there = (1.0 - smoothstep(0.0032, 0.0032 + pixel, abs(vAt.y + 0.01))) * dash * ends * vShow.w;
  light = mix(light, ${vec3('milk')}, there);
  cover = max(cover, there);
  oLight = vec4(light * vUp / uExposure, cover * vUp);
  oShape = vec4(0.0);
}
`;

interface Room {
  ids: string[];
  at: Map<string, number>;
  iAt: InstancedBufferAttribute;
  iSize: InstancedBufferAttribute;
  iShow: InstancedBufferAttribute;
  goal: Float32Array;
}

export function createShelves(scene: Scene, uEye: IUniform): Shelves {
  const uniforms = { uUp: { value: 0 }, uSeconds: { value: 0 }, uEye, uExposure: exposure };
  const lights = new Mesh(new InstancedBufferGeometry(), new RawShaderMaterial({
    name: 'stages', glslVersion: GLSL3, vertexShader: lightVertex, fragmentShader: lightFragment, uniforms, transparent: true, depthWrite: false,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: ZeroFactor, blendDst: OneFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor,
  }));
  const lamps = new Mesh(new InstancedBufferGeometry(), new RawShaderMaterial({
    name: 'footlights', glslVersion: GLSL3, vertexShader: lampVertex, fragmentShader: lampFragment, uniforms, transparent: true, depthWrite: false,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor,
  }));
  const box = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  lights.geometry.setIndex(box.index);
  for (const name of ['position', 'normal']) lights.geometry.setAttribute(name, box.getAttribute(name));
  lamps.geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
  lamps.geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const meshes = [lights, lamps];
  meshes.forEach((mesh, i) => {
    mesh.name = ['stages', 'footlights'][i] as string;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.geometry.boundingSphere = new Sphere();
    mesh.geometry.instanceCount = 0;
    // After glass, which knows nothing of all this.
    mesh.renderOrder = 300 + 3 * i;
    scene.add(mesh);
  });
  let room: Room | null = null;
  let pointed = -1;
  let better = -1;

  return {
    build({ state, derived }) {
      const places = [...derived.slots.values()];
      const count = places.length;
      const row = () => new InstancedBufferAttribute(new Float32Array(Math.max(1, count) * 4), 4);
      const next: Room = { ids: places.map(({ id }) => id), at: new Map(places.map(({ id }, i) => [id, i])), iAt: row(), iSize: row(), iShow: row(), goal: new Float32Array(count * 4) };
      next.iShow.setUsage(DynamicDrawUsage);
      places.forEach(({ piece, level, front, w, left, right }, i) => {
        const kind = state.shop.furniture[piece]?.kind;
        const levels = kind ? furniture.get(kind).levels : undefined;
        const board = levels?.[level];
        const isTop = level === (levels?.length ?? 0) - 1;
        next.iAt.setXYZW(i, front.x, front.y, front.z, headingOfTurn(front.rot));
        next.iSize.setXYZW(i, w, (board?.h ?? 0.3) - (isTop ? 0 : 0.004), (board?.d ?? 0.4) + ROOM, (left === null ? 1 : 0) + (right === null ? 2 : 0) + (isTop ? 4 : 0));
      });
      for (const { geometry } of meshes) {
        geometry.dispose();
        for (const key of ['iAt', 'iSize', 'iShow'] as const) geometry.setAttribute(key, next[key]);
        geometry.instanceCount = count;
      }
      room = next;
      [pointed, better] = [-1, -1];
    },
    show({ state, derived }, looks) {
      if (!room) return;
      const { ids, goal } = room;
      let most = 0;
      for (const id of ids) most = Math.max(most, looks[id]?.looks ?? 0);
      ids.forEach((id, i) => {
        const place = derived.slots.get(id);
        const slot = place && slotAt(state.shop, place);
        const lit = lampsFor(looks[id]?.looks ?? 0, most);
        // A free place is no stage: nobody can overlook what is not there.
        goal[4 * i] = lit === 0 && !slot?.product ? 0 : (LIGHTS[lit] as number);
        goal[4 * i + 1] = lit;
      });
    },
    light(of, rest) {
      if (!room) return;
      const { ids, goal } = room;
      ids.forEach((id, i) => {
        goal[4 * i] = of.get(id) ?? rest;
        goal[4 * i + 1] = 0;
      });
    },
    point(slot, there) {
      if (!room) return;
      const { at, goal } = room;
      const numberOf = (id: string | null) => (id === null ? -1 : (at.get(id) ?? -1));
      if (pointed >= 0) goal[4 * pointed + 2] = 0;
      if (better >= 0) goal[4 * better + 3] = 0;
      [pointed, better] = [numberOf(slot), numberOf(there)];
      if (pointed >= 0) goal[4 * pointed + 2] = 1;
      if (better >= 0) goal[4 * better + 3] = 1;
    },
    frame(dt, up, seconds, bright) {
      if (!room) return;
      uniforms.uUp.value = up;
      uniforms.uSeconds.value = seconds;
      const now = room.iShow.array as Float32Array;
      const { goal } = room;
      const share = 1 - Math.exp(-FADES * dt);
      let hasChanged = false;
      for (let i = 0; i < goal.length; i++) {
        const wish = i % 4 === 1 ? (goal[i] as number) * bright : (goal[i] as number);
        const off = wish - (now[i] as number);
        if (off === 0) continue;
        now[i] = Math.abs(off) < 0.003 ? wish : (now[i] as number) + off * share;
        hasChanged = true;
      }
      if (hasChanged) room.iShow.needsUpdate = true;
    },
    dispose() {
      for (const mesh of meshes) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
