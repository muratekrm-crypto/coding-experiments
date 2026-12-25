/**
 * Draws everything that is thin or falls: strings of water, drops, crumbs, sparks, bubbles. One call for
 * all of it. Water on this set is clear resin pulled into strings, so a string is a round rod that shows
 * the room twice: mirrored at its rim, and upside down through its middle.
 */
import { BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Vector2 } from 'three';
import type { PerspectiveCamera, ShaderMaterial, WebGLRenderer } from 'three';
import type { Stage } from '../render/stage.ts';
import { stuff } from './stuff.ts';

/** What a thread is made of. */
export const CLEAR = 0;
/** Gives light: a spark, an arc. */
export const GLOWING = 1;
/** Something one can't see through: soot, rust, a bead of oil. */
export const CRUMB = 2;
export const BUBBLE = 3;
/** A soft light round a spark, on what is in the air there. */
export const HALO = 4;
/** Rain: a ribbon of silver foil. */
export const FOIL = 5;

export const THREAD_VERTEX = /* glsl */ `
varying vec4 vThread;    // across, along, how much of a pixel it fills, made of
varying vec3 vStain;
flat varying vec4 vRod;  // half its width, half its length, light it gives, closed ends
flat varying vec3 vAcross;
flat varying vec3 vToEye;
varying vec3 vAlong;

/**
 * A corner of a card along a thread from a to b. runA and runB are the ways the thread goes there, so
 * that the next one goes on where this one ends. A closed one is a drop: as long again as it is thick.
 */
void thread(vec3 a, float ra, vec3 b, float rb, vec3 runA, vec3 runB, float closed, float madeOf, float glow, vec3 stain) {
  float end = position.y * 0.5 + 0.5;
  vec3 mid = (a + b) * 0.5, toEye = normalize(cameraPosition - mid);
  float r = mix(ra, rb, end), widest = max(ra, rb);
  vec3 run = mix(runA, runB, end), axis = b - a;
  // A drop seen along its way is a ball, so there is always some direction across.
  vec3 across = cross(run, toEye);
  float flat_ = length(across);
  vec3 side, up;
  facing(toEye, side, up);
  across = flat_ > 0.08 ? across / flat_ : side;
  vec3 along = cross(toEye, across);
  float thin = distance(cameraPosition, mid) * uPixel * 0.75;
  float drawn = max(r, thin), caps = closed * max(widest, thin);
  vec3 p = mix(a, b, end) + across * position.x * drawn + along * position.y * caps;
  float half_ = length(axis - toEye * dot(axis, toEye)) * 0.5;
  // Less than a pixel wide it fills only a part of it. Glass would vanish long before that, but nobody would miss it.
  vThread = vec4(position.xy, clamp(r / drawn, 0.0, 1.0), madeOf);
  vStain = stain;
  vRod = vec4(max(widest, thin), half_ + caps, glow, closed);
  vAcross = across;
  vToEye = toEye;
  vAlong = along;
  lightUp(p, 0.02);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const VERTEX = /* glsl */ `
attribute vec4 from;     // end, half its thickness there
attribute vec4 to;
attribute vec3 runFrom;
attribute vec3 runTo;
attribute vec4 looks;    // colour, made of, light it gives, closed ends
${THREAD_VERTEX}
void main() {
  thread(from.xyz, from.w, to.xyz, to.w, runFrom, runTo, looks.w, looks.y, looks.z, tintOf(looks.x, 0.0));
}
`;

export const THREAD_FRAGMENT = /* glsl */ `
varying vec4 vThread;
varying vec3 vStain;
flat varying vec4 vRod;
flat varying vec3 vAcross;
flat varying vec3 vToEye;
varying vec3 vAlong;

/** Light through and off clear resin. stain is white for water. */
vec4 resin(vec3 n, vec3 eye, vec3 stain, float body) {
  float nv = max(dot(n, eye), 0.0);
  float f = 0.04 + 0.96 * fresnel(nv);
  vec3 off = surroundings(vPos, reflect(-eye, n), 0.06, vLit.z);
  // A rod turns the room upside down: its middle shows the floor above and the light of the door below.
  vec3 past = surroundings(vPos, refract(-eye, n, 0.75), 0.16, vLit.z);
  vec3 level = vec3(vRed.w, vGreen.w, vBlue.w);
  vec3 glint = vec3(0.0);
  float clearly;
  vec3 to = mainLight(clearly);
  // The main light of the room is no lamp, but on resin it is a long bright line all the same.
  glint += level * clearly * (pow(max(dot(n, normalize(to + eye)), 0.0), 60.0) * 9.0 + pow(max(dot(n, normalize(-to * 0.6 + eye)), 0.0), 40.0) * 2.0);
  if (vLit.x > 0.0) glint += uSunColour * vLit.x * (pow(max(dot(n, normalize(uSunTo + eye)), 0.0), 220.0) * 14.0 + pow(max(dot(-n, normalize(uSunTo - eye * 0.4)), 0.0), 24.0) * 0.5);
  if (vLit.y > 0.0 && most(uLampColour) > 0.0) {
    vec3 way;
    float far;
    vec3 lamp = lampLight(vPos, way, far) * vLit.y;
    glint += lamp * (pow(max(dot(n, normalize(way + eye)), 0.0), 90.0) * 9.0 + stain * 0.10);
  }
  float dyed = 1.0 - min(stain.r, min(stain.g, stain.b)) / most(stain);
  vec3 through = past * mix(vec3(1.0), stain, 0.35 + 0.65 * dyed) * 0.9 + stain * level * (0.30 + 0.40 * dyed);
  float cover = clamp(body + (1.0 - body) * f + dyed * 0.35, 0.0, 1.0);
  // Old oil lets nothing through.
  cover = mix(cover, 0.97, smoothstep(0.35, 0.03, most(stain)));
  return vec4(through * (cover - f * cover) + off * f + glint, cover);
}

/** A ring for each colour that a skin this thin throws back. */
vec3 filmed(float x) { return 0.5 + 0.5 * cos(6.2831 * (x + vec3(0.0, 0.33, 0.67))); }

vec4 threadColour() {
  vec2 q = vThread.xy;
  float half_ = vRod.y, r = vRod.x, off = abs(q.x), end = 0.0, ropy = 0.0;
  if (vRod.w > 0.5) {
    // Round at both ends, thinner behind: what falls has a tail.
    float along = q.y * half_, straight = max(half_ - r, 0.0);
    end = clamp((abs(along) - straight) / r, 0.0, 1.0) * sign(along);
    float tail = 1.0 - 0.75 * smoothstep(-0.2, 1.0, q.y) * smoothstep(0.4, 1.5, straight / r);
    off = length(vec2(q.x / tail, end));
    q.x /= tail;
  } else {
    // What runs is never as even as a tube: it is wrung like a rope, and the twist runs along with it.
    float s = dot(vPos, normalize(vAlong)) - uClock * 2.3;
    ropy = 0.55 * sin(s * 290.0 + q.x * 1.6) + 0.35 * sin(s * 610.0 - q.x * 2.4 + 1.0);
    off /= 0.78 + 0.22 * sin(s * 170.0 + 0.7);
    q.x = clamp(q.x / (0.78 + 0.22 * sin(s * 170.0 + 0.7)), -1.0, 1.0);
  }
  float edge = fwidth(off) + 1e-4, fills = vThread.z * (1.0 - smoothstep(1.0 - min(edge, 0.7), 1.0, off));
  if (fills < 0.01) return vec4(0.0);
  float deep = sqrt(max(0.0, 1.0 - min(off * off, 1.0)));
  vec3 eye = vToEye, n = normalize(vAcross * q.x + vAlong * (end + ropy * 0.55) + eye * (deep + 0.05));
  int madeOf = int(vThread.w + 0.5);
  if (madeOf == ${GLOWING}) {
    // White where it is hottest.
    vec3 light = mix(vStain, vec3(1.0), 0.75 * deep * deep) * vRod.z * (0.35 + 0.65 * deep);
    return vec4(shown(light) * fills, fills * 0.6);
  }
  if (madeOf == ${HALO}) {
    float soft = max(0.0, 1.0 - off);
    return vec4(shown(vStain * vRod.z * soft * soft * soft), 0.0);
  }
  if (madeOf == ${FOIL}) {
    // A narrow ribbon of foil, wrung round itself: here it shows the sky, a finger further down the dark of a gate.
    float turn = vRod.z * 6.28 + q.y * half_ * 21.0;
    vec3 flat_ = normalize(vAcross * sin(turn) + eye * abs(cos(turn)) + vAlong * 0.25 * sin(turn * 2.0 + 1.0));
    vec3 light = surroundings(vPos, reflect(-eye, flat_), 0.12, vLit.z) * 0.80 + vec3(vRed.w, vGreen.w, vBlue.w) * (0.22 + 0.75 * pow(abs(cos(turn)), 6.0));
    if (vLit.y > 0.0 && most(uLampColour) > 0.0) {
      vec3 way;
      float far;
      light += lampLight(vPos, way, far) * vLit.y * (0.2 + pow(max(dot(flat_, normalize(way + eye)), 0.0), 20.0) * 3.0);
    }
    // Its dark side is what one sees of it before a bright wall, its bright side before a dark gate.
    light *= mix(0.30, 1.15, smoothstep(0.15, 0.75, abs(cos(turn)))) * mix(0.35, 1.0, smoothstep(-1.0, -0.15, q.x));
    return vec4(shown(light * vStain) * fills * 0.88, fills * 0.88);
  }
  if (madeOf == ${CRUMB}) {
    vec3 light = fromVolume(n);
    if (vLit.x > 0.0) light += uSunColour * vLit.x * max(dot(n, uSunTo), 0.0);
    if (vLit.y > 0.0 && most(uLampColour) > 0.0) {
      vec3 way;
      float far;
      vec3 lamp = lampLight(vPos, way, far) * vLit.y;
      light += lamp * max(dot(n, way), 0.0);
    }
    light = light * vStain + surroundings(vPos, reflect(-eye, n), 0.3, vLit.z) * (0.04 + 0.4 * fresnel(dot(n, eye))) + vStain * vRod.z;
    return vec4(shown(light) * fills, fills);
  }
  if (madeOf == ${BUBBLE}) {
    // Cellophane: nearly nothing in the middle, all colours at the rim, and the window twice.
    float rim = 1.0 - deep;
    vec3 seen = surroundings(vPos, reflect(-eye, n), 0.03, vLit.z) + 0.6 * surroundings(vPos, reflect(-eye, normalize(eye * 2.0 * dot(n, eye) - n)), 0.08, vLit.z);
    vec3 light = seen * mix(vec3(1.0), filmed(rim * 1.7 + vRod.z + q.y * 0.3) * 1.6, 0.55) * (0.10 + 0.95 * rim * rim);
    return vec4(shown(light) * fills, (0.06 + 0.5 * rim * rim * rim) * fills);
  }
  vec4 c = resin(n, eye, vStain, 0.20 + 0.45 * (1.0 - deep));
  // Water before a bright wall is dark at its rims.
  c.rgb *= mix(0.55, 1.0, smoothstep(0.20, 0.75, deep));
  // Finer than a pixel only its glints are left, so rain far away is drawn in light.
  return vec4(shown(c.rgb) * fills, c.a * fills);
}
`;

const FRAGMENT = /* glsl */ `
${THREAD_FRAGMENT}
void main() {
  oColour = threadColour();
  if (oColour.a <= 0.0 && most(oColour.rgb) <= 0.0) discard;
}
`;

/** One card, to be laid along a thread. */
export function strip(): InstancedBufferGeometry {
  const shape = new InstancedBufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  shape.setIndex([0, 1, 2, 0, 2, 3]);
  return shape;
}

const size = new Vector2();
/** Tells a material how wide a pixel is a metre away, whatever it is drawn into. */
export function knowsPixels(renderer: WebGLRenderer, camera: PerspectiveCamera, material: ShaderMaterial): void {
  const height = renderer.getRenderTarget()?.height ?? renderer.getSize(size).y;
  material.uniforms.uPixel!.value = 2 / (camera.projectionMatrix.elements[5]! * Math.max(1, height));
}

type P = { readonly x: number; readonly y: number; readonly z: number };

export class Threads {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly room: number;
  count = 0;
  readonly #attributes: InstancedBufferAttribute[] = [];
  readonly #from: Float32Array;
  readonly #to: Float32Array;
  readonly #runFrom: Float32Array;
  readonly #runTo: Float32Array;
  readonly #looks: Float32Array;

  constructor(stage: Stage, room: number) {
    this.room = room;
    const shape = strip();
    const attribute = (name: string, items: number): Float32Array => {
      const numbers = new Float32Array(room * items), made = new InstancedBufferAttribute(numbers, items);
      made.setUsage(DynamicDrawUsage);
      shape.setAttribute(name, made);
      this.#attributes.push(made);
      return numbers;
    };
    this.#from = attribute('from', 4);
    this.#to = attribute('to', 4);
    this.#runFrom = attribute('runFrom', 3);
    this.#runTo = attribute('runTo', 3);
    this.#looks = attribute('looks', 4);
    shape.instanceCount = 0;
    const material = stuff(stage, VERTEX, FRAGMENT);
    this.mesh = new Mesh(shape, material);
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => {};
    this.mesh.renderOrder = 5;
    this.mesh.onBeforeRender = (renderer, _scene, camera) => knowsPixels(renderer, camera as PerspectiveCamera, material);
    stage.join(this.mesh, { casts: false });
  }

  begin(): void {
    this.count = 0;
  }

  /** A piece of a string from a to b that goes on at both ends, in the directions `runA` and `runB` (one long). */
  span(a: P, ra: number, b: P, rb: number, runA: P, runB: P, colour: number, madeOf = CLEAR, glow = 0): void {
    this.#put(a, ra, b, rb, runA, runB, colour, madeOf, glow, 0);
  }

  /** Something with an end: `tail` metres of it hang behind, against `run`. */
  drop(at: P, r: number, run: P, tail: number, colour: number, madeOf = CLEAR, glow = 0): void {
    behind.x = at.x - run.x * tail;
    behind.y = at.y - run.y * tail;
    behind.z = at.z - run.z * tail;
    this.#put(at, r, behind, r, run, run, colour, madeOf, glow, 1);
  }

  #put(a: P, ra: number, b: P, rb: number, runA: P, runB: P, colour: number, madeOf: number, glow: number, closed: number): void {
    if (this.count >= this.room) return;
    const i = this.count++;
    const f = this.#from, t = this.#to, p = this.#runFrom, q = this.#runTo, l = this.#looks;
    f[i * 4] = a.x; f[i * 4 + 1] = a.y; f[i * 4 + 2] = a.z; f[i * 4 + 3] = ra;
    t[i * 4] = b.x; t[i * 4 + 1] = b.y; t[i * 4 + 2] = b.z; t[i * 4 + 3] = rb;
    p[i * 3] = runA.x; p[i * 3 + 1] = runA.y; p[i * 3 + 2] = runA.z;
    q[i * 3] = runB.x; q[i * 3 + 1] = runB.y; q[i * 3 + 2] = runB.z;
    l[i * 4] = colour; l[i * 4 + 1] = madeOf; l[i * 4 + 2] = glow; l[i * 4 + 3] = closed;
  }

  end(): void {
    this.mesh.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (this.count === 0) return;
    for (const attribute of this.#attributes) attribute.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

const behind = { x: 0, y: 0, z: 0 };
