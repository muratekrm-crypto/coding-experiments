/**
 * Rain, made of what the rest of the set is made of: cut lengths of clear fishing line that catch the light,
 * strings of glass beads off every edge, and crowns of foil where it hits the ground. All of it is worked
 * out where it is drawn: nothing is counted, moved or thrown away while it rains, and more rain is only
 * more of the same threads.
 *
 *     rain.much = 0.8;                         // 0 none, 1 a cloudburst
 *     rain.view(camera, dt);
 */
import {
  BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Matrix4, Mesh, Vector2, Vector3, Vector4,
} from 'three';
import type { PerspectiveCamera, ShaderMaterial } from 'three';
import { luck } from '../looks/motion/twos.ts';
import type { Stage } from '../render/stage.ts';
import { stuff } from '../fx/stuff.ts';
import { CLEAR, FOIL, THREAD_FRAGMENT, THREAD_VERTEX, knowsPixels, strip } from '../fx/threads.ts';
import { GROUND } from './ground.ts';

/** An edge that water runs off, from one end to the other, metres. */
export interface Edge {
  readonly from: readonly [number, number, number];
  readonly to: readonly [number, number, number];
  /** Strings on a metre in a cloudburst. */
  readonly thick: number;
  /** Metres a second that it leaves with, away from the wall. */
  readonly out?: readonly [number, number];
}

/** What keeps the rain off: a rectangle of the ground and how high above it. */
export interface Cover {
  readonly low: readonly [x: number, z: number];
  readonly high: readonly [x: number, z: number];
  readonly top: number;
}
export const COVERS = 6;

/** How many threads there are at most, and how many crowns stand on the ground. */
const [NEARS, FARS, CROWNS] = [330, 1500, 420];
/** The four kinds of thread, as the program below knows them: near rain, far rain, drops off an edge, strings off an edge. */
const [NEAR, FAR, DROPS, STRING] = [0, 1, 2, 3] as const;
/** Metres that corrugated iron stands above the line from its one edge to the other. */
const WAVY = 0.06;
/** From how high above the ground it is drawn. */
const HIGH = 8;

const VERTEX = /* glsl */ `
attribute vec4 seed;
attribute vec4 origin;    // where from, which kind
attribute vec4 leaves;    // how fast it leaves, seconds until the next one
uniform float uMuch;
uniform float uFall;      // seconds of rain that have gone by
uniform vec2 uGust;
uniform vec4 uMiddle;     // of the rain round whoever looks: x and z near them, and far away
uniform vec4 uCover[${COVERS}];
uniform float uTop[${COVERS}];
${THREAD_VERTEX}
${GROUND}
void none() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }

bool covered(vec3 p) {
  for (int i = 0; i < ${COVERS}; i++) {
    if (p.y < uTop[i] && all(greaterThan(p.xz, uCover[i].xy)) && all(lessThan(p.xz, uCover[i].zw))) return true;
  }
  return false;
}

void main() {
  float kind = origin.w;
  vec3 clear = vec3(0.93, 0.97, 1.0);
  if (kind < 1.5) {
    // Twice as many for the last third: a cloudburst greys out the other side of the street.
    if (seed.w > uMuch * uMuch) { none(); return; }
    bool far = kind > 0.5;
    vec2 wide = far ? vec2(34.0, 13.0) : vec2(8.5, 6.5), middle = far ? uMiddle.zw : uMiddle.xy;
    float pace = 7.2 + 1.6 * seed.z, fallen = uFall * pace + seed.y * ${HIGH.toFixed(1)} * 7.0;
    // Every time it falls it falls somewhere else.
    float time = floor(fallen / ${HIGH.toFixed(1)}), n = time + seed.x * 511.0;
    vec2 at = vec2(luck(n), luck(n + 0.37)) * wide;
    at = middle + mod(at - middle, wide) - wide * 0.5;
    vec3 p = vec3(at.x, ${HIGH.toFixed(1)} - mod(fallen, ${HIGH.toFixed(1)}), at.y);
    p.xz += uGust * (${HIGH.toFixed(1)} - p.y);
    if (covered(p)) { none(); return; }
    vec3 run = normalize(vec3(uGust.x, -1.0, uGust.y));
    // Few of them and thick enough to be picked up, or it is a grey veil and nobody sees that it rains.
    float span = (far ? 0.62 : 0.34) * (0.6 + 0.9 * seed.z), r = far ? 0.0066 : 0.0042;
    // Right before the eye it would be a pole.
    r *= smoothstep(0.7, 2.2, distance(p, cameraPosition));
    thread(p, r, p - run * span, r * 0.8, run, run, 1.0, ${FOIL}.0, seed.x * 7.0, clear);
    return;
  }
  // Water that has gathered somewhere: it swells, lets go, and falls faster and faster.
  float share = seed.w;
  if (share > uMuch * 1.15) { none(); return; }
  float wet = clamp((uMuch * 1.15 - share) * 3.0, 0.0, 1.0);
  if (kind > 2.5) {
    // What runs without a break for a while, before it tears.
    float sway = sin(uFall * (5.0 + 3.0 * seed.x) + seed.y * 40.0) * 0.5 + 0.5, down = (0.10 + 0.42 * wet * uMuch) * (0.55 + 0.6 * sway);
    int piece = int(seed.z * 4.0);
    vec3 v = leaves.xyz + vec3(uGust.x * 0.4, 0.0, uGust.y * 0.4);
    float a = float(piece) / 4.0, b = a + 0.25;
    vec3 hang = vec3(0.004 * sin(uFall * 9.0 + seed.y * 20.0 + a * 9.0), 0.0, 0.0), next = vec3(0.004 * sin(uFall * 9.0 + seed.y * 20.0 + b * 9.0), 0.0, 0.0);
    // By the way fallen and not by time: how fast it goes there gives how far aside.
    float ta = sqrt(2.0 * down * a / 9.8), tb = sqrt(2.0 * down * b / 9.8);
    vec3 pa = origin.xyz + hang + vec3(v.x * ta, -down * a, v.z * ta), pb = origin.xyz + next + vec3(v.x * tb, -down * b, v.z * tb);
    float thick = 0.0052 * (0.5 + 0.5 * wet);
    vec3 run = normalize(pb - pa);
    thread(pa, thick * (1.0 - 0.45 * a), pb, b > 0.9 ? 0.0006 : thick * (1.0 - 0.45 * b), run, run, 0.0, ${CLEAR}.0, 0.0, clear);
    return;
  }
  float period = leaves.w, beat = uFall / period + seed.x, time = floor(beat), age = fract(beat) * period, n = time * 1.7 + seed.y * 97.0;
  float swells = period * 0.18;
  vec3 v = leaves.xyz * (0.8 + 0.4 * luck(n)) + vec3(uGust.x, 0.0, uGust.y) * 1.2;
  vec3 p = origin.xyz + vec3((luck(n + 0.2) - 0.5) * 0.05, 0.0, (luck(n + 0.6) - 0.5) * 0.02);
  float r = 0.0036 + 0.0026 * seed.z;
  if (age < swells) {
    r *= age / swells;
    vec3 down = vec3(0.0, -1.0, 0.0);
    thread(p + down * r * 1.6, r, p, r * 0.7, down, down, 1.0, ${CLEAR}.0, 0.0, clear);
    return;
  }
  float t = age - swells;
  p += v * t + vec3(0.0, -4.9 * t * t, 0.0);
  if (p.y < groundAt(p.z)) { none(); return; }
  vec3 now = v + vec3(0.0, -9.8 * t, 0.0);
  float speed = length(now);
  thread(p, r, p - now * min(0.022, 0.07 / speed), r * 0.7, now / speed, now / speed, 1.0, ${CLEAR}.0, 0.0, clear);
}
`;

const FRAGMENT = /* glsl */ `
${THREAD_FRAGMENT}
void main() {
  oColour = threadColour();
  // Held against a grey door a clear line is dark at its rims and white where it turns the sky round.
  if (oColour.a <= 0.0 && most(oColour.rgb) <= 0.0) discard;
}
`;

const CROWN_VERTEX = /* glsl */ `
attribute vec2 seed;
attribute vec4 origin;    // where it hits; and 0 anywhere on the ground, 1 there on the ground, 2 there on a roof, 3 there on the car
uniform float uMuch;
uniform float uFall;
uniform vec4 uMiddle;
uniform mat4 uCar;         // that stands in it; nothing in it if there is none
uniform vec4 uCover[${COVERS}];
uniform float uTop[${COVERS}];
varying vec3 vNormal;
varying float vHigh;
${GROUND}
const float POSES = 6.0;   // four of them it is there
void main() {
  // On twos like everything that somebody has cut and put there: it stands up, opens and falls over.
  float pose = floor(uFall * 12.0) + floor(seed.x * POSES * 7.0), time = floor(pose / POSES), k = pose - time * POSES;
  float n = time + seed.x * 511.0;
  bool there = k < 4.0 && seed.y < (origin.w < 0.5 ? uMuch * uMuch : uMuch);
  vec2 wide = vec2(9.0, 7.0), at = vec2(luck(n), luck(n + 0.37)) * wide;
  vec3 p = vec3(0.0);
  p.xz = origin.w > 0.5 ? origin.xz + vec2(luck(n) - 0.5, luck(n + 0.5) - 0.5) * 0.08 : uMiddle.xy + mod(at - uMiddle.xy, wide) - wide * 0.5;
  p.y = groundAt(p.z);
  if (origin.w > 1.5) {
    p = origin.xyz + vec3((luck(n) - 0.5) * 0.5, 0.0, 0.0);
    // Nobody sees from below what lands on a roof.
    if (origin.w < 2.5 && p.y > cameraPosition.y) there = false;
    if (origin.w > 2.5) {
      if (uCar[3].w < 0.5) there = false;
      p = (uCar * vec4(p, 1.0)).xyz;
    }
  }
  for (int i = 0; i < ${COVERS} && origin.w < 0.5; i++) if (all(greaterThan(p.xz, uCover[i].xy)) && all(lessThan(p.xz, uCover[i].zw))) there = false;
  if (!there) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float big = (origin.w == 1.0 ? 2.3 : 1.8) * (0.7 + 0.6 * luck(n + 0.71));
  float open = k < 0.5 ? 0.007 : k < 1.5 ? 0.013 : k < 2.5 ? 0.019 : 0.024, high = k < 0.5 ? 0.012 : k < 1.5 ? 0.026 : k < 2.5 ? 0.017 : 0.005;
  float turn = luck(n + 0.13) * 6.28, tip = position.y, jag = 0.55 + 0.9 * luck(position.z + n);
  vec2 way = vec2(cos(position.x + turn), sin(position.x + turn));
  float out_ = open * big * (0.75 + 0.75 * tip * jag);
  vec3 q = p + vec3(way.x * out_, high * big * tip * jag, way.y * out_);
  vNormal = normalize(vec3(way.x, 0.35, way.y));
  vHigh = tip;
  lightUp(q, 0.02);
  gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0);
}
`;

const CROWN_FRAGMENT = /* glsl */ `
varying vec3 vNormal;
varying float vHigh;
void main() {
  vec3 eye = normalize(cameraPosition - vPos), n = normalize(vNormal);
  if (dot(n, eye) < 0.0) n = -n;
  float f = 0.05 + 0.95 * fresnel(dot(n, eye));
  // Cut out of the same foil as what falls: it has to stand out from the ground it stands on.
  vec3 light = surroundings(vPos, reflect(-eye, n), 0.12, vLit.z) * (0.45 + 0.5 * f) + vec3(vRed.w, vGreen.w, vBlue.w) * (0.35 + 0.95 * vHigh);
  float cover = 0.45 + 0.45 * vHigh;
  oColour = vec4(shown(light) * cover, cover);
}
`;

/** Ten teeth standing in a ring. */
function crown(): InstancedBufferGeometry {
  const shape = new InstancedBufferGeometry();
  const [position, index]: [number[], number[]] = [[], []];
  const TEETH = 9;
  for (let i = 0; i < TEETH; i++) {
    const a = (i / TEETH) * Math.PI * 2, step = Math.PI / TEETH, first = i * 3;
    position.push(a - step, 0, i, a + step, 0, i, a, 1, i * 0.37);
    index.push(first, first + 1, first + 2);
  }
  shape.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  shape.setIndex(index);
  return shape;
}

export interface RainOptions {
  edges?: readonly Edge[];
  covers?: readonly Cover[];
  /** Where in front of the house one can stand and look: rain is only drawn beyond this, metres along Z. */
  from?: number;
  /** Roofs that one can see it hit, from one corner to the opposite one: they are level along X. */
  roofs?: readonly { readonly from: readonly [number, number, number]; readonly to: readonly [number, number, number] }[];
  /** Places on a car, in its own metres. It says itself where it stands: `on`. */
  car?: readonly (readonly [number, number, number])[];
}

const NONE = new Matrix4().multiplyScalar(0);

export class Rain {
  much = 0;
  /** Half as much of everything, for a computer that is slow. */
  few = false;
  readonly gust = new Vector2();
  readonly #threads: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly #crowns: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly #from: number;
  readonly #shared: Record<string, { value: unknown }>;
  readonly #middle = new Vector4();
  readonly #car = NONE.clone();
  readonly #way = new Vector3();
  readonly #many: number;
  #time = 0;

  constructor(stage: Stage, { edges = [], covers = [], from = 5.4, roofs = [], car = [] }: RainOptions = {}) {
    this.#from = from;
    /** What belongs together, in one piece: each thread is twelve numbers. */
    const lots: number[][] = [];
    let n = 0;
    const numbers = (kind: number, at: readonly number[], way: readonly number[], share: number, z = luck(n, 3), x = luck(n, 1), y = luck(n, 2)): number[] => {
      n++;
      return [x, y, z, share, at[0]!, at[1]!, at[2]!, kind, way[0]!, way[1]!, way[2]!, way[3]!];
    };
    for (let i = 0; i < NEARS; i++) lots.push(numbers(NEAR, [0, 0, 0], [0, 0, 0, 1], i / NEARS));
    for (let i = 0; i < FARS; i++) lots.push(numbers(FAR, [0, 0, 0], [0, 0, 0, 1], i / FARS));
    const hits: number[] = [];
    for (const { from: a, to: b, thick, out = [0, 0.25] } of edges) {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const strings = Math.max(1, Math.round(long * thick));
      for (let i = 0; i < strings; i++) {
        // Never evenly: an old roof has its places, and between two of them hardly anything comes.
        const t = (i + 0.15 + 0.7 * luck(n, 5)) / strings, share = luck(i * 3 + n, 6) ** 1.4;
        const at = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        const falls = Math.sqrt((2 * at[1]!) / 9.8);
        for (let k = 0; k < 4; k++) lots.push(numbers(DROPS, at, [out[0], 0, out[1], falls * (1.18 + 0.12 * luck(n, 7))], Math.min(0.98, share * 0.6 + k * 0.16)));
        if (share < 0.62) {
          const [x, much] = [luck(n, 8), share * 0.8 + 0.12];
          lots.push([0, 1, 2, 3].flatMap((piece) => numbers(STRING, at, [out[0], 0, out[1], 1], much, (piece + 0.5) / 4, x, x)));
        }
        hits.push(at[0]! + out[0] * falls, 0, at[2]! + out[1] * falls, 1, share);
      }
    }
    for (const { from: a, to: b } of roofs) {
      const spots = Math.min(40, Math.round(Math.abs((b[0] - a[0]) * (b[2] - a[2])) * 4));
      for (let i = 0; i < spots; i++) {
        const down = luck(i, 14);
        hits.push(a[0] + (b[0] - a[0]) * (i + 0.5) / spots, a[1] + (b[1] - a[1]) * down + WAVY, a[2] + (b[2] - a[2]) * down, 2, luck(i, 15));
      }
    }
    car.forEach((at, i) => hits.push(...at, 3, i / car.length));
    // In no order, so that half of them is half of everywhere.
    const all = lots.map((lot, i) => ({ lot, at: luck(i, 12) })).sort((a, b) => a.at - b.at).flatMap(({ lot }) => lot);
    const buffer = new InstancedInterleavedBuffer(new Float32Array(all), 12);
    const shape = strip();
    ['seed', 'origin', 'leaves'].forEach((name, i) => shape.setAttribute(name, new InterleavedBufferAttribute(buffer, 4, i * 4)));
    this.#many = n;

    const nowhere = new Vector4(1e6, 1e6, 1e6, 1e6);
    this.#shared = {
      uMuch: { value: 0 }, uFall: { value: 0 }, uGust: { value: this.gust }, uMiddle: { value: this.#middle }, uCar: { value: this.#car },
      uCover: { value: Array.from({ length: COVERS }, (_, i) => (covers[i] === undefined ? nowhere : new Vector4(...covers[i]!.low, ...covers[i]!.high))) },
      uTop: { value: Array.from({ length: COVERS }, (_, i) => covers[i]?.top ?? 0) },
    };
    const material = stuff(stage, VERTEX, FRAGMENT, this.#shared);
    this.#threads = new Mesh(shape, material);
    this.#threads.renderOrder = 4;
    this.#threads.onBeforeRender = (renderer, _scene, camera) => knowsPixels(renderer, camera as PerspectiveCamera, material);

    const rings = crown();
    const crowns = CROWNS, always = hits.length / 5;
    const [small, where] = [new Float32Array((crowns + always) * 2), new Float32Array((crowns + always) * 4)];
    const order = Array.from({ length: crowns + always }, (_, i) => i).sort((a, b) => luck(a, 13) - luck(b, 13));
    order.forEach((i, to) => {
      small[to * 2] = luck(i, 9);
      small[to * 2 + 1] = i < crowns ? i / crowns : hits[(i - crowns) * 5 + 4]!;
      if (i >= crowns) where.set(hits.slice((i - crowns) * 5, (i - crowns) * 5 + 4), to * 4);
    });
    rings.setAttribute('seed', new InstancedBufferAttribute(small, 2));
    rings.setAttribute('origin', new InstancedBufferAttribute(where, 4));
    this.#crowns = new Mesh(rings, stuff(stage, CROWN_VERTEX, CROWN_FRAGMENT, this.#shared));
    this.#crowns.renderOrder = 3;
    for (const mesh of [this.#threads, this.#crowns]) {
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      stage.join(mesh, { casts: false });
    }
    this.#show();
  }

  get meshes(): readonly Mesh[] {
    return [this.#threads, this.#crowns];
  }

  /** The car that it drums on, as it stands now. */
  set on(car: Matrix4 | null) {
    this.#car.copy(car ?? NONE);
  }

  #show(): void {
    this.#threads.visible = this.#crowns.visible = this.much > 0.005;
  }

  /** Rain hangs round whoever looks, and in front of the house. */
  view(camera: PerspectiveCamera, dt: number): void {
    this.#show();
    if (this.much <= 0.005) return;
    this.#time += dt;
    // Begun again long before a number of this kind gets coarse.
    if (this.#time > 600) this.#time -= 600;
    this.#shared.uFall!.value = this.#time;
    this.#shared.uMuch!.value = this.much;
    this.#threads.geometry.instanceCount = this.few ? this.#many >> 1 : this.#many;
    const crowns = (this.#crowns.geometry.getAttribute('seed') as InstancedBufferAttribute).count;
    this.#crowns.geometry.instanceCount = this.few ? crowns >> 1 : crowns;
    camera.getWorldDirection(this.#way);
    const { x, z } = camera.position, { x: dx, z: dz } = this.#way;
    this.#middle.set(x + dx * 2.6, Math.max(this.#from + 3.3, z + dz * 2.6), x + dx * 9, Math.max(this.#from + 6.6, z + dz * 6));
  }

  dispose(): void {
    for (const mesh of [this.#threads, this.#crowns]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}

