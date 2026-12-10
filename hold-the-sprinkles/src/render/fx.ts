// Short-lived pooled effects. Nothing here accumulates: every effect lives in a
// fixed ring buffer and is animated entirely in its vertex shader from a birth
// time, so the cost per frame does not depend on how many have ever been made.
//
//   Flyers  a plucked sprinkle pops off the glaze, spins and arcs into the pouch
//   Pours   while pouring, sprinkles leave the pouch and arc into the inlet's
//           mouth, one piece per sprinkle poured, in a stream as wide as the rate
//   Pulls   the vac and the suction posts: a sprinkle skids a little way over
//           the glaze toward the mouth, lifts, and is drawn in, faster and faster
//   Shines  the small glint left on the glaze where it sat

import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  GLSL3,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  RawShaderMaterial,
  Vector3,
  type IUniform,
} from 'three';
import { TOPPINGS } from '../content/toppings.ts';
import { PLACE, type ToppingAssets } from './field.ts';
import { HASH, HEADER, LIGHTING, TORUS } from './glsl.ts';

const FLYER_CAP = 160;
/** Mouths that pulled pieces fly to: 0 is the vac's nozzle, 1..8 the suction posts. */
export const SUCK_SLOTS = 9;
const SHINE_CAP = 48;

/** Seconds for a plucked sprinkle to reach the pouch (the brief asks for under 180 ms). */
export const PLUCK_FLIGHT = 0.165;
/** Seconds for a poured sprinkle to reach the mouth of the inlet. */
export const POUR_FLIGHT = 0.42;
/** Poured pieces drawn per display frame at most; a faster pour widens the stream instead. */
export const POUR_PIECES_PER_FRAME = 6;
/** Seconds for a pulled sprinkle to reach the vac's nozzle, and a post's mouth. */
export const VAC_FLIGHT = 0.26;
export const POST_FLIGHT = 0.6;

const FLYER_VERT = /* glsl */ `
${HEADER}
${TORUS}
${HASH}
${PLACE}
in vec3 position;
in vec3 normal;
in uint aSlot;
in vec4 aAnim;            // birth time, duration, kind (0 pluck, 1 + half-width for a pour, -1 - mouth for a pull), seed
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform vec3 uVar[6];
uniform float uVarPattern[6];
uniform float uVarCount;
uniform float uFxTime;
uniform vec3 uPouch;      // world position plucked pieces fly to
uniform vec3 uPourFrom;   // where poured pieces come into view: the pouch held out, at the bottom of the view
uniform vec3 uFunnel;     // world position of the mouth being poured into
uniform vec3 uFunnelN;    // surface normal there
uniform vec3 uSuckTo[${SUCK_SLOTS}]; // mouths that pull: the vac's nozzle, then the posts
uniform vec2 uSize;
out vec3 vN;
out vec3 vWorld;
out vec3 vCol;
out vec3 vLocal;
out float vPattern;

vec3 rotY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
vec3 rotZ(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }

void main() {
  float t = (uFxTime - aAnim.x) / aAnim.y;
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  Placed pl = placeSlot(aSlot);
  float seed = aAnim.w;
  float size = (0.9 + 0.2 * float(pl.h2 & 255u) / 255.0) * mix(1.0, 0.4, t * t);
  float tumble = t * (7.0 + 5.0 * seed);
  vec3 centreL = vec3(0.0, 0.0, uSize.y * 0.5);
  vec3 lp = rotZ(rotY((position - centreL) * size, tumble), pl.rot + tumble * 0.6);
  vec3 ln = rotZ(rotY(normal, tumble), pl.rot + tumble * 0.6);
  vec3 centre;
  if (aAnim.z <= -0.5) {
    // Pulled: a short skid over the glaze toward the mouth, then up and in,
    // faster and faster, shrinking as it goes in.
    vec3 target = uSuckTo[clamp(int(-aAnim.z - 0.5), 0, ${SUCK_SLOTS - 1})];
    vec3 start = pl.P + pl.N * (uSize.y * 0.5);
    vec3 dir = target - start;
    float up = dot(dir, pl.N);
    vec3 skid = dir - pl.N * up;
    float e = t * t * (0.35 + 0.65 * t);
    float lift = smoothstep(0.18, 0.55, t);
    vec3 side = normalize(cross(pl.N, skid) + vec3(1e-5, 0.0, 0.0));
    float wob = sin(t * 34.0 + seed * 20.0) * 0.012 * (1.0 - lift);
    centre = start + skid * (e + 0.06 * (1.0 - lift) * smoothstep(0.0, 0.18, t) / max(1.0, length(skid))) + pl.N * (up * e * lift) + side * wob;
    size = (0.9 + 0.2 * float(pl.h2 & 255u) / 255.0) * mix(1.0, 0.45, t * t);
    tumble = t * (11.0 + 7.0 * seed);
    lp = rotZ(rotY((position - centreL) * size, tumble), pl.rot + tumble * 0.6);
    ln = rotZ(rotY(normal, tumble), pl.rot + tumble * 0.6);
  } else if (aAnim.z >= 1.0) {
    // Poured: from the pouch, over a low arc, down into the mouth. The pieces
    // leave from a disc as wide as the stream and narrow into the funnel.
    float w = aAnim.z - 1.0;
    vec3 travel = uFunnel - uPourFrom;
    vec3 side = normalize(cross(travel, uFunnelN) + vec3(1e-5, 0.0, 0.0));
    vec3 lift = normalize(cross(side, travel) + vec3(0.0, 1e-5, 0.0));
    float a = seed * 39.47;
    float rr = w * sqrt(fract(seed * 17.31));
    vec3 off = (side * cos(a) + lift * sin(a)) * rr;
    vec3 start = uPourFrom + off;
    vec3 end = uFunnel + off * 0.35 - uFunnelN * 0.12;
    float arc = 0.16 + 0.08 * fract(seed * 5.3);
    centre = mix(start, end, t) + uFunnelN * (arc * 4.0 * t * (1.0 - t));
    size = (0.9 + 0.2 * float(pl.h2 & 255u) / 255.0) * mix(1.0, 0.7, t);
    lp = rotZ(rotY((position - centreL) * size, tumble), pl.rot + tumble * 0.6);
  } else {
    // Plucked: pop straight up first, then arc to the pouch.
    float e = smoothstep(0.18, 1.0, t);
    e = e * e * (3.0 - 2.0 * e) * 0.35 + e * 0.65;
    float pop = (0.03 + 0.11 * smoothstep(0.0, 0.3, t)) * (1.0 - e);
    vec3 start = pl.P + pl.N * (uSize.y * 0.5);
    centre = mix(start, uPouch, e) + pl.N * pop;
  }
  vec3 world = centre + pl.Tu * lp.x + pl.Tv * lp.y + pl.N * lp.z;
  vN = pl.Tu * ln.x + pl.Tv * ln.y + pl.N * ln.z;
  vWorld = world;
  int variant = int((slotRoll(pl.h) * uint(uVarCount + 0.5)) >> 8u);
  vCol = uVar[variant];
  vPattern = uVarPattern[variant];
  vLocal = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const SHINE_VERT = /* glsl */ `
${HEADER}
${TORUS}
${HASH}
${PLACE}
in vec3 position;
in uint aSlot;
in vec4 aAnim;            // birth, duration, size in metres, seed
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform float uFxTime;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
out vec2 vP;
out float vLife;
void main() {
  float t = (uFxTime - aAnim.x) / aAnim.y;
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  Placed pl = placeSlot(aSlot);
  float grow = smoothstep(0.0, 0.18, t);
  float s = aAnim.z * (0.4 + 0.6 * grow);
  vec3 world = pl.P + pl.N * 0.012 + (uCamRight * position.x + uCamUp * position.y) * s;
  vP = position.xy;
  vLife = t;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const SHINE_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
in vec2 vP;
in float vLife;
out vec4 fragColor;
void main() {
  // A four-pointed glint: two thin crossed rays and a soft core.
  vec2 p = abs(vP);
  float ray = max(0.0, 1.0 - p.x) * exp(-p.y * 26.0) + max(0.0, 1.0 - p.y) * exp(-p.x * 26.0);
  float core = exp(-dot(vP, vP) * 22.0);
  float fade = (1.0 - vLife) * (1.0 - vLife) * smoothstep(0.0, 0.12, vLife);
  float a = (ray * 0.7 + core) * fade;
  vec3 col = mix(uKeyCol, vec3(1.0), 0.6) * a * 1.6;
#ifdef HDR_TARGET
  fragColor = vec4(col, 1.0);
#else
  fragColor = vec4(linearToSrgb(col * uExposure * uBrightness), 1.0);
#endif
}
`;

interface Ring {
  geo: InstancedBufferGeometry;
  slot: InstancedBufferAttribute;
  anim: InstancedBufferAttribute;
  head: number;
  cap: number;
  mesh: Mesh;
  /** Latest death time in the buffer, so idle pools can be skipped. */
  until: number;
}

function ring(cap: number, base: BufferGeometry, material: RawShaderMaterial, order: number): Ring {
  const geo = new InstancedBufferGeometry();
  geo.setAttribute('position', base.getAttribute('position'));
  const nrm = base.getAttribute('normal');
  if (nrm) geo.setAttribute('normal', nrm);
  geo.setIndex(base.getIndex());
  const slot = new InstancedBufferAttribute(new Uint32Array(cap), 1);
  slot.setUsage(DynamicDrawUsage);
  const animData = new Float32Array(cap * 4);
  for (let i = 0; i < cap; i++) animData[i * 4] = -1e6;
  const anim = new InstancedBufferAttribute(animData, 4);
  anim.setUsage(DynamicDrawUsage);
  geo.setAttribute('aSlot', slot);
  geo.setAttribute('aAnim', anim);
  geo.instanceCount = cap;
  const mesh = new Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = order;
  mesh.visible = false;
  return { geo, slot, anim, head: 0, cap, mesh, until: -1 };
}

function emit(r: Ring, id: number, birth: number, dur: number, a: number, b: number): void {
  const i = r.head;
  r.head = (r.head + 1) % r.cap;
  (r.slot.array as Uint32Array)[i] = id;
  const an = r.anim.array as Float32Array;
  an[i * 4] = birth;
  an[i * 4 + 1] = dur;
  an[i * 4 + 2] = a;
  an[i * 4 + 3] = b;
  r.slot.needsUpdate = true;
  r.anim.needsUpdate = true;
  if (birth + dur > r.until) r.until = birth + dur;
  r.mesh.visible = true;
}

export class Effects {
  readonly group = new Group();
  /** The effects clock, seconds. It restarts from zero when everything has died down, so it stays precise. */
  time = 0;
  /** Counters for the feedback tests: how many of each cue have fired. */
  readonly fired = { flyer: 0, shine: 0, pour: 0, pull: 0 };
  private readonly flyers: (Ring | null)[] = TOPPINGS.map(() => null);
  private readonly shine: Ring;
  private readonly assets: ToppingAssets[];
  private readonly uFxTime: IUniform = { value: 0 };
  readonly uPouch: IUniform = { value: new Vector3() };
  readonly uPourFrom: IUniform = { value: new Vector3() };
  readonly uFunnel: IUniform = { value: new Vector3() };
  readonly uFunnelN: IUniform = { value: new Vector3(0, 1, 0) };
  /** World positions of the mouths that pull: 0 the vac's nozzle, 1..8 the suction posts. */
  readonly uSuckTo: IUniform<Vector3[]> = { value: Array.from({ length: SUCK_SLOTS }, () => new Vector3()) };
  readonly uCamRight: IUniform = { value: new Vector3(1, 0, 0) };
  readonly uCamUp: IUniform = { value: new Vector3(0, 1, 0) };
  private readonly shared: Record<string, IUniform>;
  private readonly hdr: boolean;
  private seed = 1;

  constructor(assets: ToppingAssets[], shared: Record<string, IUniform>, hdr: boolean) {
    this.assets = assets;
    this.shared = shared;
    this.hdr = hdr;
    this.group.matrixAutoUpdate = false;
    const quad = new BufferGeometry();
    quad.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    const mat = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: SHINE_VERT,
      fragmentShader: SHINE_FRAG,
      uniforms: { ...shared, uFxTime: this.uFxTime, uCamRight: this.uCamRight, uCamUp: this.uCamUp },
      blending: AdditiveBlending,
      depthWrite: false,
      transparent: true,
      defines: hdr ? { HDR_TARGET: 1 } : {},
    });
    this.shine = ring(SHINE_CAP, quad, mat, 6);
    this.group.add(this.shine.mesh);
  }

  private flyerRing(topping: number): Ring {
    let r = this.flyers[topping];
    if (!r) {
      const a = this.assets[topping];
      const mat = new RawShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: FLYER_VERT,
        fragmentShader: a.material.fragmentShader,
        uniforms: {
          ...a.uniforms,
          uFxTime: this.uFxTime,
          uPouch: this.uPouch,
          uPourFrom: this.uPourFrom,
          uFunnel: this.uFunnel,
          uFunnelN: this.uFunnelN,
          uSuckTo: this.uSuckTo,
        },
        side: a.material.side,
        defines: this.hdr ? { HDR_TARGET: 1 } : {},
      });
      r = ring(FLYER_CAP, a.lods[0], mat, 5);
      this.flyers[topping] = r;
      this.group.add(r.mesh);
    }
    return r;
  }

  private rnd(): number {
    // Effects have their own random source so that they can never disturb the game's.
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  /** A sprinkle leaves the glaze for the pouch. delay staggers the pieces of a multi-pluck. */
  pluck(topping: number, id: number, delay: number): void {
    emit(this.flyerRing(topping), id, this.time + delay, PLUCK_FLIGHT, 0, this.rnd());
    emit(this.shine, id, this.time + delay + 0.03, 0.5, 0.07 + this.rnd() * 0.03, this.rnd());
    this.fired.flyer++;
    this.fired.shine++;
  }

  /**
   * One poured sprinkle leaves the pouch for the inlet's mouth (uFunnel). Its
   * colour is one of the topping's variants; width is the stream's half-width
   * in metres.
   */
  pour(topping: number, width: number, delay = 0): void {
    // any slot of the grid will do: only its variant (colour) and spin are used
    const id = (Math.floor(this.rnd() * 4096 * 1024) << 4) | Math.floor(this.rnd() * 16);
    emit(this.flyerRing(topping), id >>> 0, this.time + delay, POUR_FLIGHT, 1 + Math.min(0.9, Math.max(0, width)), this.rnd());
    this.fired.pour++;
  }

  /**
   * A sprinkle is pulled off the glaze into a mouth: 0 the vac's nozzle, 1..8 a
   * suction post (uSuckTo). id is the sprinkle's slot ((cell << 4) | slot).
   */
  pull(topping: number, id: number, mouth: number, flight: number, delay = 0): void {
    emit(this.flyerRing(topping), id, this.time + delay, flight, -1 - mouth, this.rnd());
    this.fired.pull++;
  }

  update(dt: number): void {
    let alive = this.shine.until > this.time;
    for (const r of this.flyers) if (r && r.until > this.time) alive = true;
    if (!alive) {
      // Everything has finished: hide the pools and rewind the clock.
      if (this.time !== 0) {
        this.time = 0;
        const rewind = (r: Ring): void => {
          r.mesh.visible = false;
          r.until = -1;
          const an = r.anim.array as Float32Array;
          for (let i = 0; i < r.cap; i++) an[i * 4] = -1e6;
          r.anim.needsUpdate = true;
        };
        rewind(this.shine);
        for (const r of this.flyers) if (r) rewind(r);
      }
    } else {
      this.time += dt;
    }
    this.uFxTime.value = this.time;
    void this.shared;
  }
}
