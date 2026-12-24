/**
 * The eyes of everybody in the shop: from each pair of them a soft beam to what they look at, with a pool of light there; a
 * thin thread through the places they have just come from; and a small ring that opens like an iris where something was
 * noticed. All of it is made of flat pieces that turn towards whoever looks, in one draw call.
 */
import {
  AddEquation, BufferAttribute, CustomBlending, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor,
  OneMinusSrcAlphaFactor, RawShaderMaterial, Sphere, type IUniform, type Scene,
} from 'three';
import { exposure } from '../finish';
import { inkColour } from '../material/inks';

export interface Spot {
  x: number;
  y: number;
  z: number;
}

export interface Gaze {
  /** Before the first piece of a picture. */
  begin(): void;
  /** From the eyes to what they look at. */
  beam(from: Spot, to: Spot, strength: number): void;
  /** Where they look, on a front that looks along (outX, outZ). `lands`: 1 when the eyes have just come there, soon 0. */
  pool(at: Spot, outX: number, outZ: number, radius: number, strength: number, lands: number): void;
  thread(from: Spot, to: Spot, strength: number, lands: number): void;
  /** The eyes rested here for a moment. */
  dot(at: Spot, strength: number): void;
  /** `age` from 0, when it was noticed, to 1, when it goes. */
  ring(at: Spot, outX: number, outZ: number, age: number, isWanted: boolean): void;
  /** After the last piece. `up`: 0 to 1, how far the glasses are. */
  end(up: number): void;
  dispose(): void;
}

const [BEAM, POOL, THREAD, DOT, RING] = [0, 1, 2, 3, 4];
/** How far a thread bows, against its length. */
const BOW = 0.13;
/** Numbers per piece: from and kind, to and strength, sizes. */
const SIZE = 4;

const vec3 = (rgb: readonly number[]) => `vec3(${rgb.map((part) => part.toFixed(4)).join(', ')})`;

const vertexShader = /* glsl */ `
precision highp float;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform vec3 uEye;
in vec2 position;  // −1 to 1
in vec4 iFrom;     // x, y, z, what it is
in vec4 iTo;       // for beams and threads the other end, for flat things where they face; strength
in vec4 iMore;     // width at the beginning, at the end, or radius; age; more
out vec2 vAt;
flat out vec4 vMore;
flat out float vKind;
flat out float vStrength;
void main() {
  vAt = position;
  vKind = iFrom.w;
  vStrength = iTo.w;
  vMore = iMore;
  vec3 world;
  if (vKind == ${BEAM}.0 || vKind == ${THREAD}.0) {
    float t = position.y * 0.5 + 0.5;
    vec3 way = iTo.xyz - iFrom.xyz;
    vec3 on = iFrom.xyz + way * t;
    vec3 side = cross(way, uEye - on);
    side /= max(length(side), 1e-4);
    // A thread has room for its bow, which always goes up.
    float wide = vKind == ${THREAD}.0 ? iMore.x : mix(iMore.x, iMore.y, t);
    if (vKind == ${THREAD}.0 && (abs(side.y) > 0.02 ? side.y < 0.0 : side.x < 0.0)) side = -side;
    world = on + side * position.x * wide;
  } else if (vKind == ${DOT}.0) {
    vec3 to = normalize(uEye - iFrom.xyz);
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), to));
    float wide = max(iMore.x, 0.003 * distance(uEye, iFrom.xyz));
    world = iFrom.xyz + (side * position.x + cross(to, side) * position.y) * wide;
  } else {
    vec3 side = vec3(iTo.z, 0.0, -iTo.x);
    world = iFrom.xyz + (side * position.x + vec3(0.0, 1.0, 0.0) * position.y) * iMore.x;
  }
  gl_Position = projectionMatrix * (viewMatrix * vec4(world, 1.0));
}
`;

const fragmentShader = /* glsl */ `
precision highp float;
in vec2 vAt;
flat in vec4 vMore;
flat in float vKind;
flat in float vStrength;
uniform float uUp;
uniform float uExposure;
layout(location = 0) out vec4 oLight;
layout(location = 1) out vec4 oShape;
void main() {
  vec3 light = ${vec3(inkColour('butter'))};
  // What it adds, and how much of what is behind it the light uncovers.
  float add = 0.0;
  float seen = 0.0;
  float across = abs(vAt.x);
  if (vKind == ${BEAM}.0) {
    // At the very edge of the piece it can lie a little beyond, and less than nothing has no root.
    float t = clamp(vAt.y * 0.5 + 0.5, 0.0, 1.0);
    float ends = smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.95, 1.0, t));
    float soft = exp(-across * across * 3.2) - 0.0408;
    // A cone that keeps a brighter heart, and thins out as it widens.
    float heart = exp(-across * across * 16.0);
    float along = ends * mix(1.0, 0.36, sqrt(t));
    add = (soft * 0.36 + heart * 0.2) * along;
    seen = (soft * 0.36 + heart * 0.2) * along;
  } else if (vKind == ${POOL}.0) {
    float far = length(vAt);
    float soft = 1.0 - smoothstep(0.1, 1.0, far);
    // Where a look has just arrived it glows for a moment.
    float lands = vMore.y * exp(-far * far * 7.0) * soft;
    add = soft * 0.24 + lands * 0.62;
    seen = soft * 1.25 + lands * 0.3;
  } else if (vKind == ${THREAD}.0) {
    // It leaps from place to place in a flat bow, and is thinner where it began.
    float t = clamp(vAt.y * 0.5 + 0.5, 0.0, 1.0);
    float x = vAt.x * vMore.x;
    float bow = vMore.y * 4.0 * t * (1.0 - t);
    float px = max(fwidth(x), 1e-6);
    float slope = vMore.y * 4.0 * (1.0 - 2.0 * t) / vMore.z;
    float lands = vMore.w * smoothstep(0.35, 1.0, t);
    float wide = max(mix(0.0012, 0.0028, t), px * 0.75) * (1.0 + 0.6 * lands);
    float line = 1.0 - smoothstep(wide - px * 0.5, wide + px * 0.5, abs(x - bow) / sqrt(1.0 + slope * slope));
    line *= mix(0.3, 1.0, t) * smoothstep(0.0, 0.02, t) * (1.0 - smoothstep(0.98, 1.0, t));
    light = ${vec3(inkColour('butter'))};
    add = line * (0.4 + 0.5 * lands);
    seen = line * 0.6;
  } else if (vKind == ${DOT}.0) {
    float disc = 1.0 - smoothstep(0.4, 1.0, length(vAt));
    add = disc * 0.36;
    seen = disc * 0.6;
  } else {
    float far = length(vAt);
    float px = fwidth(far);
    float opens = 1.0 - pow(1.0 - clamp(vMore.z * 14.0, 0.0, 1.0), 3.0);
    float radius = mix(0.95, 0.5, opens);
    float wide = max(0.07, px);
    float ring = 1.0 - smoothstep(wide, wide + px * 1.5, abs(far - radius));
    // What was on the list has a full stop in its middle.
    float stop = vMore.w * (1.0 - smoothstep(0.17, 0.17 + px * 1.5, far));
    light = mix(${vec3(inkColour('lamp'))}, ${vec3(inkColour('milk'))}, 0.25);
    float all = max(ring, stop) * (1.0 - smoothstep(0.8, 1.0, vMore.z));
    add = all * 0.95;
    seen = all;
  }
  float strength = vStrength * uUp;
  oLight = vec4(light * add * strength / uExposure, seen * strength);
  oShape = vec4(0.0);
}
`;

export function createGaze(scene: Scene, uEye: IUniform): Gaze {
  const uniforms = { uUp: { value: 0 }, uEye, uExposure: exposure };
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.instanceCount = 0;
  geometry.boundingSphere = new Sphere();
  let rows = make(256);
  function make(room: number) {
    const made = [0, 1, 2].map(() => new InstancedBufferAttribute(new Float32Array(room * SIZE), SIZE).setUsage(DynamicDrawUsage) as InstancedBufferAttribute);
    ['iFrom', 'iTo', 'iMore'].forEach((name, i) => geometry.setAttribute(name, made[i] as InstancedBufferAttribute));
    return made as [InstancedBufferAttribute, InstancedBufferAttribute, InstancedBufferAttribute];
  }
  const mesh = new Mesh(geometry, new RawShaderMaterial({
    name: 'gaze', glslVersion: GLSL3, vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, side: 2,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor,
  }));
  mesh.name = 'gaze';
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 306;
  scene.add(mesh);
  let count = 0;

  function add(kind: number, a: Spot, bx: number, by: number, bz: number, strength: number, m0: number, m1 = 0, m2 = 0, m3 = 0): void {
    if (strength <= 0.004) return;
    if (count >= rows[0].count) {
      const old = rows;
      geometry.dispose();
      rows = make(count * 2);
      rows.forEach((row, i) => (row.array as Float32Array).set((old[i] as InstancedBufferAttribute).array));
    }
    rows[0].setXYZW(count, a.x, a.y, a.z, kind);
    rows[1].setXYZW(count, bx, by, bz, strength);
    rows[2].setXYZW(count, m0, m1, m2, m3);
    count++;
  }

  return {
    begin() {
      count = 0;
    },
    beam: (from, { x, y, z }, strength) => add(BEAM, from, x, y, z, strength, 0.02, 0.14),
    pool: (at, outX, outZ, radius, strength, lands) => add(POOL, at, outX, 0, outZ, strength, radius, lands),
    thread(from, { x, y, z }, strength, lands) {
      const long = Math.hypot(x - from.x, y - from.y, z - from.z);
      if (long > 0.02) add(THREAD, from, x, y, z, strength, long * BOW + 0.02, long * BOW, long, lands);
    },
    dot: (at, strength) => add(DOT, at, 0, 0, 0, strength, 0.008),
    ring: (at, outX, outZ, age, isWanted) => add(RING, at, outX, 0, outZ, 1, 0.075, 0, age, isWanted ? 1 : 0),
    end(up) {
      uniforms.uUp.value = up;
      geometry.instanceCount = count;
      for (const row of rows) {
        row.clearUpdateRanges();
        row.addUpdateRange(0, count * SIZE);
        row.needsUpdate = true;
      }
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      mesh.material.dispose();
    },
  };
}
