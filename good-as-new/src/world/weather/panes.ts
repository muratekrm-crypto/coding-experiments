/**
 * Drops on glass: on a windscreen, where a wiper takes them off and they come again, and on the skylight,
 * where one sees from below how it drums. A pane is any piece of glass; the drops lie on a second skin of it.
 */
import { DoubleSide, Matrix4, Mesh, Vector4 } from 'three';
import type { BufferGeometry, Object3D, ShaderMaterial } from 'three';
import type { Stage } from '../render/stage.ts';
import { THREAD_FRAGMENT } from '../fx/threads.ts';
import { stuff } from '../fx/stuff.ts';

const VERTEX = /* glsl */ `
uniform mat4 uOnto;       // from the shape to the pane: across, down it, and out of it, in metres
varying vec2 vPane;
varying vec3 vPlain;
flat varying vec3 vRight;
flat varying vec3 vDown;
void main() {
  vec4 p = modelMatrix * vec4(position, 1.0);
  vPane = (uOnto * vec4(position, 1.0)).xy;
  mat3 back = transpose(mat3(uOnto));
  vRight = normalize(mat3(modelMatrix) * back[0]);
  vDown = normalize(mat3(modelMatrix) * back[1]);
  vPlain = normalize(mat3(modelMatrix) * back[2]);
  lightUp(p.xyz, 0.1);
  gl_Position = projectionMatrix * viewMatrix * vec4(p.xyz + vPlain * 0.003 * (dot(vPlain, cameraPosition - p.xyz) > 0.0 ? 1.0 : -1.0), 1.0);
}
`;

const FRAGMENT = /* glsl */ `
#define NO_THREAD
${THREAD_FRAGMENT.split('vec4 threadColour()')[0]!.replace(/^.*varying.*$/gm, '')}
uniform float uMuch;
uniform float uFall;
uniform float uSteep;     // 1 upright, 0 flat: how fast drops run down it
uniform vec4 uWiper[2];   // where it turns, how long it is, seconds from one end to the other and back; 0 for none
varying vec2 vPane;
varying vec3 vPlain;
flat varying vec3 vRight;
flat varying vec3 vDown;

/** Seconds since rubber went over this place, a lot if there is none. */
float wiped(vec2 p) {
  float ago = 9.0;
  for (int i = 0; i < 2; i++) {
    vec4 w = uWiper[i];
    if (w.w <= 0.0) continue;
    vec2 q = p - w.xy;
    float r = length(q);
    if (r > w.z || r < w.z * 0.22) continue;
    // From lying flat to a bit past upright and back, slower at both ends.
    float angle = (2.94 - atan(-q.y, -q.x)) / 1.71;
    if (angle < 0.0 || angle > 1.0) continue;
    float goes = acos(clamp(1.0 - 2.0 * angle, -1.0, 1.0)) / 6.2831, beat = fract(uFall / w.w);
    float a = fract(beat - goes), b = fract(beat + goes);
    ago = min(ago, min(a, b) * w.w);
  }
  return ago;
}

/** Height of the water on the glass there, from drops of one size: one in every field, some of them on their way down. */
void drops(vec2 p, float field, float ago, float salt, inout float high, inout vec2 lean) {
  vec2 of = floor(p / field), in_ = fract(p / field);
  float luck1 = dice(of + salt), beat = uFall * (0.35 + 0.5 * luck1) * (0.4 + uMuch) + luck1 * 9.0, time = floor(beat), age = fract(beat);
  vec2 luck2 = vec2(dice(of + time * 1.7 + salt), dice(of.yx + time * 2.3 + salt + 5.0));
  if (dice(of + time + 11.0 + salt) > 0.35 + 0.6 * uMuch) return;
  float r = field * (0.16 + 0.20 * luck2.x) * smoothstep(0.0, 0.05, age) * (1.0 - 0.7 * smoothstep(0.7, 1.0, age));
  r *= smoothstep(0.02, 1.3, ago);
  vec2 off = (in_ - 0.32 - luck2 * 0.36) * field;
  // Never round: they sag.
  off.y *= off.y > 0.0 ? 1.0 : mix(1.0, 0.7, uSteep);
  float d = length(off) / max(r, 1e-5);
  if (d >= 1.0) return;
  float h = sqrt(1.0 - d * d);
  if (h * r > high) {
    high = h * r;
    lean = off / max(r, 1e-5);
  }
}

/** One that has got too heavy, in every strip a few centimetres wide, and the trail it leaves. */
void runs(vec2 p, float ago, inout float high, inout vec2 lean) {
  float wide = 0.036, of = floor(p.x / wide), luck1 = dice(vec2(of, 3.0));
  float t = uFall * (0.10 + 0.25 * luck1) * uSteep + luck1 * 7.0, time = floor(t), age = fract(t);
  if (dice(vec2(of, time)) > uMuch * 0.8) return;
  float x = (of + 0.5) * wide + 0.010 * sin(p.y * 31.0 + luck1 * 20.0) + 0.004 * sin(p.y * 90.0);
  // It stops, and goes on in jerks.
  float head = (age + 0.03 * sin(age * 40.0)) * 1.1 - 0.25, back = head - p.y;
  float r = 0.0042 * (back > 0.0 ? 0.42 * smoothstep(0.35, 0.0, back) : 1.0) * smoothstep(0.02, 0.5, ago);
  float d = back > 0.0 && back < 0.35 ? abs(p.x - x) / max(r, 1e-5) : length(vec2(p.x - x, back)) / 0.0042;
  if (d >= 1.0 || back > 0.35) return;
  float h = sqrt(1.0 - d * d);
  high = max(high, h * r);
  lean = vec2((p.x - x) / max(r, 1e-5), back > 0.0 ? 0.0 : -back / 0.0042);
}

void main() {
  vec3 eye = normalize(cameraPosition - vPos);
  float ago = wiped(vPane), high = 0.0;
  vec2 lean = vec2(0.0);
  // On a roof they lie flat, get as wide as coins and are looked at from further away.
  float wide = mix(2.6, 1.0, uSteep);
  drops(vPane, 0.0085 * wide, ago, 0.0, high, lean);
  drops(vPane + 0.004, 0.017 * wide, ago, 7.0, high, lean);
  drops(vPane + 0.011, 0.034 * wide, ago, 19.0, high, lean);
  runs(vPane, ago, high, lean);
  // What the rubber leaves is a film that is gone at once.
  float smear = ago < 0.35 ? (0.35 - ago) * 0.5 * smoothstep(0.3, 0.7, texture(uCraft, vec3(length(vPane) * 9.0, 0.3, uGrimeLayer)).r) : 0.0;
  if (high <= 0.0 && smear < 0.01) discard;
  vec3 out_ = dot(vPlain, eye) > 0.0 ? vPlain : -vPlain;
  if (high <= 0.0) {
    vec3 seen = surroundings(vPos, reflect(-eye, out_), 0.25, vLit.z);
    oColour = vec4(shown(seen * 0.25 + vec3(vRed.w, vGreen.w, vBlue.w) * 0.12) * smear, smear * 0.4);
    return;
  }
  vec3 n = normalize(out_ + (vRight * lean.x + vDown * lean.y) * 1.15);
  vec4 c = resin(n, eye, vec3(0.93, 0.97, 1.0), 0.22);
  // Its lower rim holds the light, its upper one the dark of the sky turned round.
  c.rgb += vec3(vRed.w, vGreen.w, vBlue.w) * smoothstep(0.2, 0.9, lean.y) * 0.30;
  c.a = max(c.a, 0.55 * smoothstep(0.55, 1.0, length(lean)));
  // Before a bright sky a drop is a dark ring round a bright spot.
  float ring = smoothstep(0.35, 0.95, length(lean));
  c.rgb *= mix(1.0, 0.30, ring);
  // The sky over a roof is many times brighter than white, so there the ring has to let next to nothing through.
  c.a = max(c.a, 0.18 + mix(0.80, 0.5, uSteep) * ring);
  oColour = vec4(shown(c.rgb), c.a);
}
`;

/** The glass that a node of a model carries: the node by itself is only a place. */
export const glassOf = (model: Object3D, name: string): Mesh<BufferGeometry> | undefined =>
  model.getObjectByName(name)?.children.find((one): one is Mesh<BufferGeometry> => one instanceof Mesh);

/** A wiper on a pane, in the metres of the pane: where it turns, how long it is, seconds there and back. It lies to the right of where it turns. */
export type Wiper = readonly [x: number, y: number, long: number, seconds: number];

export class Pane {
  much = 0;
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  #time = 0;

  /**
   * `onto` leads from the shape to the pane: x across it, y down it, z out of it. Hang `mesh` where the glass hangs.
   */
  constructor(stage: Stage, shape: BufferGeometry, onto: Matrix4, steep: number, wipers: readonly Wiper[] = []) {
    const material = stuff(stage, VERTEX, FRAGMENT, {
      uOnto: { value: onto }, uMuch: { value: 0 }, uFall: { value: 0 }, uSteep: { value: steep },
      uWiper: { value: [0, 1].map((i) => new Vector4(...(wipers[i] ?? [0, 0, 0, 0]))) },
    });
    material.side = DoubleSide;
    this.mesh = new Mesh(shape, material);
    this.mesh.raycast = () => {};
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }

  /** Wipers go or they don't. */
  wipes(i: number, seconds: number): void {
    (this.mesh.material.uniforms.uWiper!.value as Vector4[])[i]!.w = seconds;
  }

  get time(): number {
    return this.#time;
  }

  step(dt: number): void {
    this.mesh.visible = this.much > 0.01;
    this.#time = (this.#time + dt) % 3600;
    this.mesh.material.uniforms.uFall!.value = this.#time;
    this.mesh.material.uniforms.uMuch!.value = this.much;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.material.dispose();
  }
}
