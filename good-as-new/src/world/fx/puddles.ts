/**
 * What has dripped and run together on the floor. A puddle grows drop by drop, its shore follows the
 * floor and not a circle, and a drop that falls into it leaves a ring. Whoever comes in the morning sees
 * under which car, and under which end of it, something leaks.
 */
import { DynamicDrawUsage, InstancedBufferAttribute, Mesh } from 'three';
import type { InstancedBufferGeometry, ShaderMaterial } from 'three';
import type { ColourName } from '../render/palette.ts';
import type { Stage } from '../render/stage.ts';
import { colourIndex } from '../render/vertex.ts';
import { stuff } from './stuff.ts';
import { strip } from './threads.ts';

const VERTEX = /* glsl */ `
attribute vec4 at;       // middle, how far it reaches
attribute vec4 looks;    // colour, seconds since the last drop, which it is, how much its colour hides
varying vec2 vOut;
varying vec3 vDye;
flat varying vec4 vPool;
void main() {
  // A little wider than it is, for the wet rim.
  vec3 p = at.xyz + vec3(position.x, 0.0, -position.y) * at.w * 1.5;
  vOut = position.xy * 1.5;
  vDye = tintOf(looks.x, 0.0);
  vPool = vec4(looks.yzw, at.w);
  lightUp(p, 0.02);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  gl_Position.z -= 0.0002 * gl_Position.w;
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vOut;
varying vec3 vDye;
flat varying vec4 vPool;
/** Water has a smooth shore, so the floor is read from one of its small pictures. */
float ground(vec2 p) { return textureLod(uCraft, vec3(p, uGrimeLayer), 4.5).r; }
/** Above 0 where it is wet. */
float depthAt(vec2 off, vec2 pos) {
  float far = length(off);
  float bumps = ground(pos * 0.9 + vPool.y) - 0.5, fine = ground(pos * 2.6 + vPool.y * 2.0) - 0.5;
  return 1.0 - far + bumps * 0.8 + fine * 0.5;
}
void main() {
  vec2 pos = vec2(vPos.x, vPos.z);
  float r = vPool.w, deep = depthAt(vOut, pos);
  float soft = clamp(0.004 / r, 0.02, 0.3);
  float in_ = smoothstep(0.0, max(soft, fwidth(deep)), deep);
  // The floor has drunk some of it: a dark rim that doesn't shine.
  float damp = smoothstep(-0.28, -0.02, deep) * 0.38;
  if (max(in_, damp) < 0.01) discard;
  vec3 eye = normalize(cameraPosition - vPos);
  // Water stands round at its shore, about three millimetres wide.
  float e = 0.12;
  vec2 slope = vec2(depthAt(vOut + vec2(e, 0.0), pos + vec2(e, 0.0) * r) - deep, depthAt(vOut + vec2(0.0, e), pos - vec2(0.0, e) * r) - deep) / e;
  float shore = 1.0 - smoothstep(0.0, soft * 2.5, deep);
  vec3 n = vec3(-slope.x, 0.0, slope.y) * shore * 0.55;
  // The ring of the last drop runs out to the shore.
  float age = vPool.x, far = length(vOut) * r;
  float off = (far - age * 0.16) * 260.0;
  n.xz += vOut * vec2(1.0, -1.0) / max(length(vOut), 1e-3) * sin(off) * exp(-off * off * 0.05) * 0.35 * exp(-age * 5.0);
  n = normalize(n + vec3(0.0, 1.0, 0.0));
  float f = 0.04 + 0.96 * fresnel(max(dot(n, eye), 0.0));
  vec3 seen = surroundings(vPos, reflect(-eye, n), 0.05, vLit.z);
  vec3 level = fromVolume(vec3(0.0, 1.0, 0.0));
  float clearly;
  vec3 to = mainLight(clearly);
  vec3 glint = level * clearly * pow(max(dot(n, normalize(to + eye)), 0.0), 90.0) * 4.0;
  if (vLit.x > 0.0) {
    level += uSunColour * vLit.x * uSunTo.y;
    glint += uSunColour * vLit.x * pow(max(dot(n, normalize(uSunTo + eye)), 0.0), 300.0) * 12.0;
  }
  if (vLit.y > 0.0 && most(uLampColour) > 0.0) {
    vec3 way;
    float distance_;
    vec3 lamp = lampLight(vPos, way, distance_) * vLit.y;
    level += lamp * max(way.y, 0.0);
    glint += lamp * pow(max(dot(n, normalize(way + eye)), 0.0), 120.0) * 8.0;
  }
  // As flat as a sheet of coloured film: it is thinner only right at its rim.
  float hides = vPool.z * smoothstep(0.0, 0.10, deep);
  float film = smoothstep(0.35, 0.0, deep) * step(lum(vDye), 0.03);
  vec3 sheen = (0.5 + 0.5 * cos(6.2831 * (deep * 3.0 + vec3(0.0, 0.33, 0.67)))) * film * 0.5;
  vec3 light = vDye * level * hides + seen * f * (1.0 + sheen * 3.0) + glint;
  float cover = mix(0.42, 1.0, hides);
  cover = f + cover * (1.0 - f);
  oColour = vec4(shown(light) * in_, mix(damp, cover, in_));
}
`;

export interface Pool {
  x: number;
  y: number;
  z: number;
  litres: number;
  colour: ColourName;
}
interface Known extends Pool {
  index: number;
  /** What one sees of it: it takes a moment to spread. */
  shown: number;
  ring: number;
}

/** Litres on a square metre before it runs on. Less than in the world, so that a drip leaves something to be found. */
const LAYER = 0.7;
const reach = (litres: number): number => Math.sqrt(litres / (Math.PI * LAYER)) + 0.004;
/** How much what lies in it hides the floor. Water hides nothing. */
const HIDES: Partial<Record<ColourName, number>> = { coolant: 0.62, oil_old: 0.985, oil_fresh: 0.8, petrol: 0.12 };
/** Share of a puddle that dries in a second. Half of it is gone after twenty minutes. */
const DRIES = Math.LN2 / 1200;
const MOST = 1.6;

export class Puddles {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly #pools: Known[] = [];
  readonly #at: InstancedBufferAttribute;
  readonly #looks: InstancedBufferAttribute;

  constructor(stage: Stage, room = 28) {
    const shape = strip();
    this.#at = new InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    this.#looks = new InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    shape.setAttribute('at', this.#at).setAttribute('looks', this.#looks);
    shape.instanceCount = 0;
    this.mesh = new Mesh(shape, stuff(stage, VERTEX, FRAGMENT));
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => {};
    this.mesh.renderOrder = 2;
    stage.join(this.mesh, { casts: false });
    for (let i = 0; i < room; i++) this.#pools.push({ x: 0, y: 0, z: 0, litres: 0, colour: 'white', index: 0, shown: 0, ring: 9 });
  }

  /** So much has landed there. It joins what already lies there. */
  pour(x: number, y: number, z: number, litres: number, colour: ColourName): void {
    let into: Known | null = null;
    let least = this.#pools[0]!;
    for (const pool of this.#pools) {
      if (pool.litres < least.litres) least = pool;
      if (pool.litres <= 0 || pool.colour !== colour || Math.abs(pool.y - y) > 0.05) continue;
      if (Math.hypot(pool.x - x, pool.z - z) < reach(pool.litres) * 0.8 + 0.05) into = pool;
    }
    if (into === null) {
      into = least;
      into.x = x; into.y = y; into.z = z;
      into.litres = into.shown = 0;
      into.colour = colour;
      into.index = colourIndex(colour);
    }
    // It moves a little towards where more comes from.
    const share = litres / (into.litres + litres) * 0.5;
    into.x += (x - into.x) * share;
    into.z += (z - into.z) * share;
    into.litres = Math.min(MOST, into.litres + litres);
    if (into.ring > 0.12) into.ring = 0;
  }

  step(dt: number): void {
    let count = 0;
    for (const pool of this.#pools) {
      if (pool.litres <= 0) continue;
      pool.litres *= 1 - DRIES * dt;
      if (pool.litres < 0.00002) pool.litres = 0;
      pool.shown += (pool.litres - pool.shown) * Math.min(1, dt * 2.5);
      pool.ring += dt;
      this.#at.setXYZW(count, pool.x, pool.y + 0.002, pool.z, reach(pool.shown));
      this.#looks.setXYZW(count, pool.index, pool.ring, (Math.abs(pool.x * 13.7 + pool.z * 7.3)) % 10, HIDES[pool.colour] ?? 0);
      count++;
    }
    this.mesh.geometry.instanceCount = count;
    this.mesh.visible = count > 0;
    this.#at.needsUpdate = this.#looks.needsUpdate = true;
  }

  get all(): readonly Readonly<Pool>[] {
    return this.#pools.filter(({ litres }) => litres > 0);
  }

  /** What a save has to know. */
  keep(): Pool[] {
    return this.all.map(({ x, y, z, litres, colour }) => ({ x, y, z, litres, colour }));
  }

  stand(kept: readonly Pool[]): void {
    this.#pools.forEach((pool, i) => {
      const one = kept[i];
      pool.litres = pool.shown = one?.litres ?? 0;
      if (one !== undefined) Object.assign(pool, one, { shown: one.litres, index: colourIndex(one.colour), ring: 9 });
    });
    this.step(0);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
