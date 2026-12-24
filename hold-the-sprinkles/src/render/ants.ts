// The ants on their way between a colony and its tile (placed.ts): the ribbon they are painted on from farther off, and
// the ants themselves, models, near the eye. Both work out from the same few numbers where each ant is, so that one
// takes over from the other where it stands: `uNear` metres from the eye.
//
// Two lanes, each two files wide: on the left (across < 0) they walk out to the tile, on the right they come home, each
// with a piece over its head, in a colour of what lies where they work (the palette's row of that zone, worldtex.ts). At
// every point of a lane `speed / gap` ants pass a second, whatever the files: the files go by turns, so that ants longer
// than the closest spacing do not walk through each other.

import { BufferAttribute, DoubleSide, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, RawShaderMaterial, Vector3, type BufferGeometry, type IUniform } from 'three';
import { TOPPINGS } from '../content/toppings.ts';
import { ZONES } from '../content/zones.ts';
import { linearRgb } from './build.ts';
import { antModel } from './crewmodel.ts';
import { HEADER, LIGHTING, TORUS } from './glsl.ts';
import type { Making } from './making.ts';

/** A trail's half width, metres, and where its files walk: the inner and the outer one of a lane. */
export const TRAIL_HALF = 0.1;
const FILE_IN = 0.028;
const FILE_OUT = 0.074;
/** Where a trail leaves the box: this far from the colony's centre. */
export const TRAIL_START = 0.23;
/** The files come out of one door: they are this narrow at it, and at their full width this far on, metres. */
const DOOR = { width: 0.3, over: 0.4 } as const;
/** How far an ant goes in one stride, metres. */
const STRIDE = 0.055;
/** Ants drawn as models at most, the finest and the plainer ones, and as far from the eye as either goes, metres. */
export const ANTS_FINE = 48;
export const ANTS_PLAIN = 300;
const FINE_TO = 3.4;
const PLAIN_TO = 14;
/** How many colours a zone's topping comes in, by the zone's number: the ants carry any of them. */
export const COLOURS_IN: readonly number[] = [1, ...ZONES.map((z) => TOPPINGS[z.topping].variants.length)];
const ANT = '#3A2018';

/** Numbers that look like chance, from an ant's number: the same here and in the shader. */
const chance = (k: number, step: number): number => {
  const x = (((k % 1024) + 1024) % 1024) * step;
  return x - Math.floor(x);
};
const JITTER = 0.6180339;
const COLOUR = 0.7548777;

const glsl = (x: number): string => x.toFixed(5);

const TRAIL_VERT = /* glsl */ `
${HEADER}
in vec3 position;
in vec4 aTrail;     // metres from the box along the trail, across (-1..1), gap between ants, speed
in vec2 aPile;      // what they carry: the zone's row in the palette, and how many colours it has there
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
out vec4 vTrail;
out vec2 vPile;
out vec3 vWorld;
void main() {
  vTrail = aTrail;
  vPile = aPile;
  vWorld = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;

const TRAIL_FRAG = /* glsl */ `
${HEADER}
${TORUS}
${LIGHTING}
in vec4 vTrail;
in vec2 vPile;
in vec3 vWorld;
uniform vec3 uAntCol;
uniform sampler2D uPalette;
uniform float uNear;
out vec4 fragColor;

float chance(float k, float s) { return fract(mod(k, 1024.0) * s); }
// signed distance to an ellipse-ish blob with half axes r (approximate, fine at this size)
float blob(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
// ... to a line from a to b, r thick
float line(vec2 p, vec2 a, vec2 b, float r) {
  vec2 d = b - a;
  return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)) - r;
}

void main() {
  float s = vTrail.x;
  float w = vTrail.y;
  float pitch = 2.0 * vTrail.z;
  float px = max(fwidth(s), 1e-5);
  // lane 1 (w < 0) walks out to the tile, lane 2 (w > 0) comes home with a piece over its head
  bool home = w > 0.0;
  float y = abs(w) * ${glsl(TRAIL_HALF)} / mix(${glsl(DOOR.width)}, 1.0, smoothstep(0.0, ${glsl(DOOR.over)}, s - ${glsl(TRAIL_START)}));
  float file = step(${glsl((FILE_IN + FILE_OUT) / 2)}, y);
  y -= mix(${glsl(FILE_IN)}, ${glsl(FILE_OUT)}, file);
  float q = (home ? s + uTime * vTrail.w : s - uTime * vTrail.w) / pitch + file * 0.5;
  float k = floor(q) * 2.0 + file + (home ? 71.0 : 13.0);
  float x = (q - floor(q) - 0.5) * pitch - (chance(k, ${glsl(JITTER)}) - 0.5) * pitch * 0.2;
  // forward is the way the ant walks
  vec2 p = vec2(home ? -x : x, y);
  float body = blob(p + vec2(0.0165, 0.0), vec2(0.0135, 0.0102));
  if (length(uCamPos - vWorld) < uNear) {
    // the ants themselves stand here: their shadow
    float d = min(body, blob(p - vec2(0.008, 0.0), vec2(0.018, 0.011)));
    float a = 0.42 * (1.0 - smoothstep(-0.006, 0.012, d));
    if (a < 0.01) discard;
    fragColor = vec4(finalize(applyFog(uAntCol * 0.1, 3.0)).rgb, a);
    return;
  }
  vec2 m = vec2(p.x, abs(p.y));
  body = min(body, blob(p - vec2(0.0025, 0.0), vec2(0.0088, 0.0055)));
  body = min(body, blob(p - vec2(0.0175, 0.0), vec2(0.0075, 0.0075)));
  float legs = min(line(m, vec2(0.006, 0.003), vec2(0.018, 0.018), 0.0011), min(line(m, vec2(0.002, 0.003), vec2(0.0027, 0.0217), 0.0011), line(m, vec2(-0.002, 0.003), vec2(-0.0156, 0.0194), 0.0011)));
  float d = min(body, legs);
  float piece = home ? blob(p - vec2(0.0195, 0.0), vec2(0.0235, 0.0072)) : 1.0;
  // from farther off an ant is drawn a little stouter, so that it stays a dot on the way and its piece a dash of colour
  float stout = min(0.45 * px, 0.009);
  d -= stout;
  piece -= stout;
  float a = 1.0 - smoothstep(-px * 0.5, px * 0.5, min(d, piece));
  vec3 sugar = texelFetch(uPalette, ivec2(int(chance(k, ${glsl(COLOUR)}) * (vPile.y - 0.01)), int(vPile.x + 0.5)), 0).rgb;
  vec3 col = piece < 0.0 ? sugar : uAntCol;
  // far away the single ants are smaller than a pixel: a faint line in place of shimmer
  float far = smoothstep(0.009, 0.03, px);
  a = mix(a, clamp(0.02 / pitch, 0.04, 0.42), far);
  col = mix(col, home ? vec3(0.36, 0.2, 0.17) : uAntCol, far);
  if (a < 0.01) discard;
  // the surface normal: from the centre line of the tube through this point
  vec2 rxz = normalize(vWorld.xz);
  vec3 N = normalize(vWorld - vec3(rxz.x, 0.0, rxz.y) * R_MAJOR);
  vec3 lit = col * diffuseLight(N) * spotAt(vWorld);
  vec4 o = finalize(applyFog(lit, length(uCamPos - vWorld)));
  o.a = a;
  fragColor = o;
}
`;

const ANT_VERT = /* glsl */ `
${HEADER}
in vec3 position;
in vec3 normal;
in vec4 color;
in vec2 aMove;      // what moves on an ant (crewmodel.ts, antModel)
in vec4 aAt;        // where it is, and how far through its stride (a whole number is a stride)
in vec4 aAhead;     // the way it walks, and what it carries: the palette's row times eight, and which in it (-1: nothing)
in vec4 aUp;        // up from the glaze, and its size
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform sampler2D uPalette;
out vec3 vN;
out vec3 vWorld;
out vec4 vCol;
void main() {
  vec3 at = position;
  bool piece = aMove.x > 1.5;
  vCol = color;
  if (piece) {
    if (aAhead.w < -0.5) at = vec3(0.0, 0.0, 0.01);
    int kind = int(max(aAhead.w, 0.0) + 0.5);
    vCol.rgb = texelFetch(uPalette, ivec2(kind & 7, kind >> 3), 0).rgb;
  }
  float t = 6.2831853 * (aAt.w + aMove.x);
  if (aMove.y > 0.0) at += aMove.y * vec3(0.0085 * sin(t), 0.0, 0.005 * max(cos(t), 0.0));
  // the body rides on them, a little up and down, and what it carries sways with it
  else at += vec3(0.0, piece ? 0.0025 * sin(6.2831853 * aAt.w) : 0.0, 0.0009 * sin(12.566371 * aAt.w));
  vec3 across = cross(aUp.xyz, aAhead.xyz);
  vec3 w = aAt.xyz + (aAhead.xyz * at.x + across * at.y + aUp.xyz * at.z) * aUp.w;
  vWorld = w;
  vN = aAhead.xyz * normal.x + across * normal.y + aUp.xyz * normal.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;

const ANT_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
in vec3 vN;
in vec3 vWorld;
in vec4 vCol;
out vec4 fragColor;
void main() {
  vec3 V = uCamPos - vWorld;
  float dist = length(V);
  V /= dist;
  vec3 n = normalize(vN);
  if (dot(n, V) < 0.0) n = -n;
  // a hard shell, as the sugar's is: a sheen from the lamp, and the light of the room round its edge
  vec3 col = vCol.rgb * diffuseLight(n) + uKeyCol * (0.05 * specTerm(n, V, uKeyDir, 34.0)) + uSkyCol * (0.18 * pow5(1.0 - max(dot(n, V), 0.0)));
  fragColor = finalize(applyFog(col * spotAt(vWorld), dist));
}
`;

/** The material of the trails' ribbons. */
export function makeTrailMaterial(shared: Record<string, IUniform>, near: IUniform<number>, hdr: boolean): RawShaderMaterial {
  return new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: TRAIL_VERT,
    fragmentShader: TRAIL_FRAG,
    uniforms: { ...shared, uNear: near, uAntCol: { value: new Vector3(...linearRgb(ANT)) } },
    defines: hdr ? { HDR_TARGET: 1 } : {},
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
}

/** One level of detail: a mesh of as many ants as are there now. */
class Files {
  readonly mesh: Mesh;
  readonly at: Float32Array;
  readonly ahead: Float32Array;
  readonly up: Float32Array;
  readonly most: number;
  n = 0;
  private readonly geo = new InstancedBufferGeometry();
  private readonly parts: InstancedBufferAttribute[];

  constructor(model: BufferGeometry, material: RawShaderMaterial, most: number) {
    this.most = most;
    this.at = new Float32Array(most * 4);
    this.ahead = new Float32Array(most * 4);
    this.up = new Float32Array(most * 4);
    this.parts = [this.at, this.ahead, this.up].map((a) => new InstancedBufferAttribute(a, 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute);
    this.geo.setAttribute('aAt', this.parts[0]);
    this.geo.setAttribute('aAhead', this.parts[1]);
    this.geo.setAttribute('aUp', this.parts[2]);
    this.mesh = new Mesh(this.geo, material);
    this.mesh.visible = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.frustumCulled = false;
    this.model = model;
  }

  private readonly model: BufferGeometry;

  /** Send this frame's ants; the model is taken up once it has been made. */
  send(): void {
    this.mesh.visible = this.n > 0;
    if (this.n === 0) return;
    if (this.geo.index === null && this.model.index !== null) {
      for (const name in this.model.attributes) this.geo.setAttribute(name, this.model.attributes[name]);
      this.geo.setIndex(this.model.index);
    }
    this.geo.instanceCount = this.n;
    for (let i = 0; i < 3; i++) {
      this.parts[i].clearUpdateRanges();
      this.parts[i].addUpdateRange(0, this.n * 4);
      this.parts[i].needsUpdate = true;
    }
  }

  dispose(): void {
    this.geo.dispose();
  }
}

/** Steps of the count of what is how near, a fifth of a metre each. */
const BIN = 0.2;
const BINS = Math.ceil(PLAIN_TO / BIN);

export class AntFiles {
  readonly meshes: readonly Mesh[];
  /** From this near on ants are models (the ribbons' uniform). */
  readonly near: IUniform<number> = { value: 0 };
  private readonly shared: Record<string, IUniform>;
  private fineTo = 0;
  private readonly fine: Files;
  private readonly plain: Files;
  private readonly models: readonly BufferGeometry[];
  private readonly count = new Float32Array(BINS);
  private eyeX = 0;
  private eyeY = 0;
  private eyeZ = 0;
  private time = 0;

  constructor(shared: Record<string, IUniform>, making: Making, hdr: boolean) {
    this.shared = shared;
    const material = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: ANT_VERT,
      fragmentShader: ANT_FRAG,
      uniforms: { ...shared },
      defines: hdr ? { HDR_TARGET: 1 } : {},
      side: DoubleSide,
    });
    this.models = [true, false].map((fine) =>
      making.geo(() => {
        const { b, move } = antModel(fine);
        const g = b.geometry();
        g.deleteAttribute('surf');
        g.deleteAttribute('tan');
        return g.setAttribute('aMove', new BufferAttribute(move, 2));
      }),
    );
    this.fine = new Files(this.models[0], material, ANTS_FINE);
    this.plain = new Files(this.models[1], material, ANTS_PLAIN);
    this.meshes = [this.fine.mesh, this.plain.mesh];
  }

  /** For tests: ants drawn as models, the finest and the others. */
  get drawn(): readonly [number, number] {
    return [this.fine.n, this.plain.n];
  }

  /** A frame starts: nothing counted, nobody on the way. */
  begin(): void {
    this.count.fill(0);
    this.fine.n = 0;
    this.plain.n = 0;
    const eye = this.shared.uCamPos?.value as Vector3 | undefined;
    this.eyeX = eye ? eye.x : 1e6;
    this.eyeY = eye ? eye.y : 0;
    this.eyeZ = eye ? eye.z : 0;
    this.time = (this.shared.uTime?.value as number | undefined) ?? 0;
  }

  /** How far from the eye the middle of the piece of ribbon from corner `c` on is, metres. */
  private far(pos: Float32Array, c: number): number {
    const o = c * 3;
    const x = (pos[o] + pos[o + 3] + pos[o + 6] + pos[o + 9]) / 4 - this.eyeX;
    const y = (pos[o + 1] + pos[o + 4] + pos[o + 7] + pos[o + 10]) / 4 - this.eyeY;
    const z = (pos[o + 2] + pos[o + 5] + pos[o + 8] + pos[o + 11]) / 4 - this.eyeZ;
    return Math.sqrt(x * x + y * y + z * z);
  }

  /** First every ribbon is counted, by how near its pieces are (its corners from `from` on, two and two, `segs` pieces; aTrail beside them) ... */
  tally(pos: Float32Array, trail: Float32Array, from: number, segs: number): void {
    for (let j = 0; j < segs; j++) {
      const c = from + j * 2;
      const bin = Math.floor(this.far(pos, c) / BIN);
      if (bin < BINS) this.count[bin] += (Math.abs(trail[c * 4 + 9] - trail[c * 4 + 13]) * (trail[c * 4 + 8] - trail[c * 4])) / trail[c * 4 + 2];
    }
  }

  /** ... then it is settled how far out there are models enough ... */
  settle(): void {
    let n = 0;
    let bin = 0;
    this.fineTo = 0;
    for (; bin < BINS; bin++) {
      n += this.count[bin];
      if (n <= ANTS_FINE * 0.94 && (bin + 1) * BIN <= FINE_TO) this.fineTo = (bin + 1) * BIN;
      if (n > ANTS_PLAIN * 0.94) break;
    }
    this.near.value = n > 0 ? bin * BIN : 0;
    if (this.fineTo > this.near.value) this.fineTo = this.near.value;
  }

  /** ... and the ants of each are put where they walk, with pieces of that zone. */
  walk(pos: Float32Array, trail: Float32Array, from: number, segs: number, zone: number): void {
    const near = this.near.value;
    if (near <= 0) return;
    for (let j = 0; j < segs; j++) {
      const c = from + j * 2;
      if (this.far(pos, c) < near + 0.3) this.along(pos, trail, c, zone);
    }
  }

  /** The ants on one piece of ribbon. */
  private along(pos: Float32Array, trail: Float32Array, c: number, zone: number): void {
    const o = c * 3;
    const t = c * 4;
    const s0 = trail[t];
    const s1 = trail[t + 8];
    const w0 = trail[t + 1];
    const w1 = trail[t + 5];
    const pitch = trail[t + 2] * 2;
    const run = this.time * trail[t + 3];
    // along it, across it (from its first side to its second), up from it
    const len = s1 - s0;
    const wide = w1 - w0;
    if (len <= 0) return;
    let ax = (pos[o + 6] + pos[o + 9] - pos[o] - pos[o + 3]) / 2;
    let ay = (pos[o + 7] + pos[o + 10] - pos[o + 1] - pos[o + 4]) / 2;
    let az = (pos[o + 8] + pos[o + 11] - pos[o + 2] - pos[o + 5]) / 2;
    const al = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
    ax /= al;
    ay /= al;
    az /= al;
    // up is square to both
    const cx = pos[o + 3] - pos[o];
    const cy = pos[o + 4] - pos[o + 1];
    const cz = pos[o + 5] - pos[o + 2];
    let ux = ay * cz - az * cy;
    let uy = az * cx - ax * cz;
    let uz = ax * cy - ay * cx;
    const ul = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1;
    ux /= ul;
    uy /= ul;
    uz /= ul;
    const near = this.near.value;
    const colours = COLOURS_IN[zone] - 0.01;
    for (let lane = w0 < 0 ? 0 : 1; lane < 2; lane++) {
      const home = lane === 1;
      const way = home ? -1 : 1;
      for (let file = 0; file < 2; file++) {
        const lead = home ? run : -run;
        // their numbers: those whose middle is on this piece
        let n = Math.ceil((s0 + lead) / pitch + file * 0.5 - 0.5);
        for (; ; n++) {
          const mid = (n + 0.5 - file * 0.5) * pitch - lead;
          if (mid >= s1) break;
          const k = n * 2 + file + (home ? 71 : 13);
          const s = mid + (chance(k, JITTER) - 0.5) * pitch * 0.2;
          const open = Math.min(1, Math.max(0, (s - TRAIL_START) / DOOR.over));
          const y = (file === 0 ? FILE_IN : FILE_OUT) * (DOOR.width + (1 - DOOR.width) * open * open * (3 - 2 * open));
          // where that is between the ribbon's sides
          const f = (s - s0) / len;
          const g = ((home ? y : -y) / TRAIL_HALF - w0) / wide;
          const lx = pos[o] + (pos[o + 6] - pos[o]) * f;
          const ly = pos[o + 1] + (pos[o + 7] - pos[o + 1]) * f;
          const lz = pos[o + 2] + (pos[o + 8] - pos[o + 2]) * f;
          const rx = pos[o + 3] + (pos[o + 9] - pos[o + 3]) * f;
          const ry = pos[o + 4] + (pos[o + 10] - pos[o + 4]) * f;
          const rz = pos[o + 5] + (pos[o + 11] - pos[o + 5]) * f;
          const x = lx + (rx - lx) * g;
          const yy = ly + (ry - ly) * g;
          const z = lz + (rz - lz) * g;
          const d = Math.sqrt((x - this.eyeX) * (x - this.eyeX) + (yy - this.eyeY) * (yy - this.eyeY) + (z - this.eyeZ) * (z - this.eyeZ));
          if (d > near) continue;
          const to = d < this.fineTo && this.fine.n < ANTS_FINE ? this.fine : this.plain;
          if (to.n >= to.most) return;
          const i = to.n++ * 4;
          to.at[i] = x;
          to.at[i + 1] = yy;
          to.at[i + 2] = z;
          to.at[i + 3] = (way * s) / STRIDE + chance(k, COLOUR);
          to.ahead[i] = ax * way;
          to.ahead[i + 1] = ay * way;
          to.ahead[i + 2] = az * way;
          to.ahead[i + 3] = home ? zone * 8 + Math.floor(chance(k, COLOUR) * colours) : -1;
          to.up[i] = ux;
          to.up[i + 1] = uy;
          to.up[i + 2] = uz;
          to.up[i + 3] = 0.92 + 0.16 * chance(k, JITTER);
        }
      }
    }
  }

  /** Everyone is on the way: send them. */
  end(making: Making): void {
    if (this.fine.n > 0) making.need(this.models[0]);
    if (this.plain.n > 0) making.need(this.models[1]);
    this.fine.send();
    this.plain.send();
  }

  dispose(): void {
    this.fine.dispose();
    this.plain.dispose();
  }
}
