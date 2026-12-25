// The ants on their way between a colony and its tile (placed.ts): models, plainer the farther off they are, and under
// them a ribbon on the glaze with their shadows. Both work out from the same few numbers where each ant is.
//
// An ant is five centimetres long: ten metres off it is three pixels, and a column of them a thread. So from
// `LARGER_FROM` metres on they are drawn larger than they are, by less than the distance makes them smaller, and fewer of
// them, so that there is glaze to be seen between two. Which of them stay is told by their numbers: every second one,
// every fourth and so on, so that an ant that goes shrinks away where it walks and the others keep their places.
//
// Two lanes, each two files wide: on the left (across < 0) they walk out to the tile, on the right they come home, each
// with a piece over its head, in a colour of what lies where they work (the palette's row of that zone, worldtex.ts). At
// every point of a lane `speed / gap` ants pass a second, whatever the files: the files go by turns, so that ants longer
// than the closest spacing do not walk through each other.

import { BufferAttribute, DoubleSide, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, RawShaderMaterial, Vector3, type BufferGeometry, type IUniform } from 'three';
import { PLATE_DONUT } from '../content/plates.ts';
import { TOPPINGS } from '../content/toppings.ts';
import { ZONES } from '../content/zones.ts';
import { kindOf, kindOn } from './bits.ts';
import { linearRgb, type MeshBuilder } from './build.ts';
import { antFar, antHolds, antModel, antPiece } from './crewmodel.ts';
import { HEADER, LIGHTING } from './glsl.ts';
import type { Making } from './making.ts';
import { CREAM, modelsOf } from './shapes.ts';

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
/** Ants drawn at most, the finest, the plainer ones and those far off, and as far from the eye as each goes, metres. */
export const ANTS_FINE = 48;
export const ANTS_PLAIN = 136;
export const ANTS_FAR = 450;
const FINE_TO = 3.4;
const PLAIN_TO = 9;
const FAR_TO = 60;
/** They end by growing small over the last of it, metres. */
const FAR_OUT = 8;
/** From here on an ant is drawn larger than it is, and with which power of the distance. */
const LARGER_FROM = 7;
const LARGER = 0.6;
/** From how near to how far off there come to be fewer of them, metres; and how far apart they then are in a lane, times their size. */
const FEWER_FROM = 4;
const FEWER_AT = 11;
const APART = 0.15;
/** Where there are too many in all (columns side by side round the player), there come to be fewer from here to here already, metres. */
const CROWD_FROM = 0.5;
const CROWD_AT = 3.5;
/** One that goes has shrunk away this far on toward half as many of them. (Later, and more would be on their way out at once.) */
const GOES = 0.5;
/** In the second file those whose numbers end in these bits stay: midway between the ones that stay in the first, however few do. */
const OTHER_FILE = 0x2aaaaaab;
/** How many colours a zone's topping comes in, by the zone's number: the ants carry any of them. */
const COLOURS_IN: readonly number[] = [1, ...ZONES.map((z) => TOPPINGS[z.topping].variants.length)];
/** Their shadow's colour (linear). */
const SHADOW = linearRgb('#3A2018').map((c) => c * 0.1);
/** What `aMove` says on a corner of a piece: this for any zone's (the ants far off), this and the zone it is of for one zone's. */
const PIECE = 2;

/** Numbers that look like chance, from an ant's number: the same here and in the shader. */
const chance = (k: number, step: number): number => {
  const x = (((k % 1024) + 1024) % 1024) * step;
  return x - Math.floor(x);
};
const JITTER = 0.6180339;
const COLOUR = 0.7548777;

const glsl = (x: number): string => x.toFixed(5);

const smooth01 = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** How much larger than it is an ant is drawn, `d` metres from the eye. */
export const antSize = (d: number): number => (d > LARGER_FROM ? (d / LARGER_FROM) ** LARGER : 1);

/** How many times over their number is halved there, for ants `gap` metres apart; `more` where there would still be too many in all. */
export function antsFewer(d: number, gap: number, more: number): number {
  const k = smooth01((d - FEWER_FROM) / (FEWER_AT - FEWER_FROM));
  const far = k <= 0 ? 0 : k * Math.max(0, Math.log2((APART * antSize(d)) / gap));
  return more > 0 ? far + smooth01((d - CROWD_FROM) / (CROWD_AT - CROWD_FROM)) * more : far;
}

/** How much of the ant numbered `n` of a file there is where they are halved `fewer` times over: 1 all of it, 0 none. */
export function antStays(n: number, file: number, fewer: number): number {
  const k = file === 0 ? n : n ^ OTHER_FILE;
  // how often its number can be halved
  const rank = k === 0 ? 31 : 31 - Math.clz32(k & -k);
  return smooth01((rank + GOES - fewer) / GOES);
}

const TRAIL_VERT = /* glsl */ `
${HEADER}
in vec3 position;
in vec4 aTrail;     // metres from the box along the trail, across (-1..1), gap between ants, speed
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
out vec4 vTrail;
out vec3 vWorld;
void main() {
  vTrail = aTrail;
  vWorld = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;

/** The ribbon: the ants' shadows on the glaze, and farther off, where fewer and larger ones walk for them all, one of the whole column. */
const TRAIL_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
in vec4 vTrail;
in vec3 vWorld;
uniform float uMore;  // how many times more than their distance asks for their number is halved (AntFiles.settle)
out vec4 fragColor;

float chance(float k, float s) { return fract(mod(k, 1024.0) * s); }
// signed distance to an ellipse-ish blob with half axes r (approximate, fine at this size)
float blob(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }

void main() {
  float s = vTrail.x;
  float w = vTrail.y;
  float pitch = 2.0 * vTrail.z;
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
  float d = min(blob(p + vec2(0.0165, 0.0), vec2(0.0135, 0.0102)), blob(p - vec2(0.008, 0.0), vec2(0.018, 0.011)));
  float one = 0.42 * (1.0 - smoothstep(-0.006, 0.012, d));
  float all = 0.24 * min(1.0, 0.09 / pitch) * (1.0 - smoothstep(0.5, 1.0, abs(w)));
  float off = length(uCamPos - vWorld);
  float few = max(smoothstep(${glsl(FEWER_FROM)}, ${glsl(FEWER_AT)}, off), min(1.0, uMore * smoothstep(${glsl(CROWD_FROM)}, ${glsl(CROWD_AT)}, off)));
  float a = mix(one, all, few);
  if (a < 0.01) discard;
  fragColor = vec4(finalize(applyFog(vec3(${SHADOW.map(glsl).join(', ')}), 3.0)).rgb, a);
}
`;

/** How each zone's piece is held (crewmodel.ts, `antHolds`), for the ants far off, whose piece is a ball drawn out to its size: its half sizes and how it is tipped, and where its middle is. */
type Hold = ReturnType<typeof antHolds>;
const holdsOn = (plate: number): Hold[] => ZONES.map((z) => antHolds(kindOn(plate, z.topping)));
/** A shader's list with one of these for each zone, by its number (the first stands for no zone). */
const byZone = (holds: Hold[], vec: string, name: string, of: (h: Hold) => readonly number[]): string =>
  `const ${vec} ${name}[${holds.length + 1}] = ${vec}[${holds.length + 1}](${[holds[0], ...holds].map((h) => `${vec}(${of(h).map(glsl).join(', ')})`).join(', ')});`;

/** The ants' shader, with how they hold what lies on this plate. */
const antVert = (holds: Hold[]): string => /* glsl */ `
${HEADER}
in vec3 position;
in vec3 normal;
in vec4 color;
in vec2 aMove;      // what moves on an ant (crewmodel.ts, antModel); on what it carries: PIECE
in vec4 aAt;        // where it is, and how far through its stride (a whole number is a stride)
in vec4 aAhead;     // the way it walks, and what it carries: the palette's row times eight, and which in it (-1: nothing)
in vec4 aUp;        // up from the glaze, and its size
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform sampler2D uPalette;
out vec3 vN;
out vec3 vWorld;
out vec4 vCol;
${byZone(holds, 'vec4', 'HALF', (h) => [...h.half, h.tip])}
${byZone(holds, 'vec3', 'HELD', (h) => h.at)}
void main() {
  vec3 at = position;
  vec3 n = normal;
  bool piece = aMove.x > ${glsl(PIECE - 0.5)};
  vCol = color;
  if (piece) {
    int kind = int(max(aAhead.w, 0.0) + 0.5);
    int zone = kind >> 3;
    int of = int(aMove.x + 0.5) - ${PIECE};
    vCol.rgb *= texelFetch(uPalette, ivec2(kind & 7, zone), 0).rgb;
#ifdef BAGEL
    // (some faces are paler than the piece, whatever its colour: a stripe, a rib; and of a zone whose colours have a model each only one is there)
    vCol.rgb = mix(vCol.rgb, vec3(${CREAM.map(glsl).join(', ')}), vCol.a);
    if (aMove.y < -0.5 && int(-aMove.y - 0.5) != (kind & 7)) zone = -1;
#endif
    if (aAhead.w < -0.5 || (of > 0 && of != zone)) at = vec3(0.0, 0.0, 0.01);
    else if (of <= 0) {
      vec4 h = HALF[zone];
      at *= h.xyz;
      float c = cos(h.w);
      float s = sin(h.w);
      at = HELD[zone] + vec3(at.x * c - at.z * s, at.y, at.x * s + at.z * c);
      n = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
    }
  }
  float t = 6.2831853 * (aAt.w + aMove.x);
  if (aMove.y > 0.0) at += aMove.y * vec3(0.0085 * sin(t), 0.0, 0.005 * max(cos(t), 0.0));
  // the body rides on them, a little up and down, and what it carries sways with it
  else at += vec3(0.0, piece ? 0.0025 * sin(6.2831853 * aAt.w) : 0.0, 0.0009 * sin(12.566371 * aAt.w));
  vec3 across = cross(aUp.xyz, aAhead.xyz);
  vec3 w = aAt.xyz + (aAhead.xyz * at.x + across * at.y + aUp.xyz * at.z) * aUp.w;
  vWorld = w;
  vN = aAhead.xyz * n.x + across * n.y + aUp.xyz * n.z;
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
  // (where a leg is thinner than a pixel, the pixel's middle lies beside it, and what comes between its corners runs on past them)
  vec3 col = max(vCol.rgb, 0.0) * diffuseLight(n) + uKeyCol * (0.05 * specTerm(n, V, uKeyDir, 34.0)) + uSkyCol * (0.18 * pow5(1.0 - max(dot(n, V), 0.0)));
  fragColor = finalize(applyFog(col * spotAt(vWorld), dist));
}
`;

/** The material of the ribbons under them; `more` is theirs (`AntFiles.uMore`). */
export function makeTrailMaterial(shared: Record<string, IUniform>, more: IUniform<number>, hdr: boolean): RawShaderMaterial {
  return new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: TRAIL_VERT,
    fragmentShader: TRAIL_FRAG,
    uniforms: { ...shared, uMore: more },
    defines: hdr ? { HDR_TARGET: 1 } : {},
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
}

/** A model for the ants' material: what moves on it beside it. */
function ready(b: MeshBuilder, move: Float32Array): BufferGeometry {
  const g = b.geometry();
  g.deleteAttribute('surf');
  g.deleteAttribute('tan');
  return g.setAttribute('aMove', new BufferAttribute(move, 2));
}

/** One level of detail: as many ants as are there now, and for each zone they carry something from the model of it, which shows over its own carriers only. */
class Files {
  readonly mesh: Mesh;
  /** What they carry, by zone (0: none). None on the ants far off, who have it on them. */
  readonly pieces: readonly Mesh[];
  readonly at: Float32Array;
  readonly ahead: Float32Array;
  readonly up: Float32Array;
  readonly most: number;
  /** Whether anything from a zone is on its way at this level, this frame. */
  readonly from = new Uint8Array(ZONES.length + 1);
  /** The plate on screen, and the pieces' geometries on each that has been. */
  private plate: number = PLATE_DONUT;
  private readonly platefuls = new Map<number, BufferGeometry[]>();
  /** How many there are, and how many of them carry something: these come first in the lists. */
  n = 0;
  carriers = 0;
  private readonly model: BufferGeometry;
  private readonly fine: boolean;
  private readonly parts: InstancedBufferAttribute[];

  constructor(model: BufferGeometry, material: RawShaderMaterial, most: number, carry: 'fine' | 'plain' | 'on them') {
    this.most = most;
    this.model = model;
    this.fine = carry === 'fine';
    this.at = new Float32Array(most * 4);
    this.ahead = new Float32Array(most * 4);
    this.up = new Float32Array(most * 4);
    this.parts = [this.at, this.ahead, this.up].map((a) => new InstancedBufferAttribute(a, 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute);
    const mesh = (): Mesh => {
      const m = new Mesh(this.blank(), material);
      m.visible = false;
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      return m;
    };
    this.mesh = mesh();
    this.pieces = carry === 'on them' ? [] : [undefined, ...ZONES].map(mesh);
    this.platefuls.set(this.plate, this.pieces.map((m) => m.geometry));
  }

  /** The ants there are this frame, with no model yet. */
  private blank(): InstancedBufferGeometry {
    const g = new InstancedBufferGeometry();
    ['aAt', 'aAhead', 'aUp'].forEach((name, i) => g.setAttribute(name, this.parts[i]));
    return g;
  }

  /** Another plate is on screen: what they carry from here on is its. */
  serve(plate: number, material: RawShaderMaterial): void {
    this.plate = plate;
    this.mesh.material = material;
    let its = this.platefuls.get(plate);
    if (its === undefined) this.platefuls.set(plate, (its = this.pieces.map(() => this.blank())));
    this.pieces.forEach((m, i) => {
      m.visible = false;
      m.geometry = its[i];
      m.material = material;
    });
  }

  /** The piece carried from a zone, as this plate has it: of a kind whose colours have a model each, all of them, each marked with its own. */
  private piece(zone: number): BufferGeometry {
    const kind = kindOn(this.plate, ZONES[zone - 1].topping);
    const b = antPiece(kind, this.fine);
    const colours = modelsOf(kindOf(kind));
    const ends = [b.pos.length / 3];
    for (let v = 1; v < colours; v++) ends.push(b.append(antPiece(kind, this.fine, v)).pos.length / 3);
    const move = new Float32Array((b.pos.length / 3) * 2);
    for (let i = 0; i < move.length; i += 2) move[i] = PIECE + zone;
    if (colours > 1) for (let i = 0, v = 0; i < move.length / 2; i++) move[i * 2 + 1] = -1 - (i < ends[v] ? v : ++v);
    if (this.plate !== PLATE_DONUT) {
      // how much of a face's colour is cream, not the piece's own (shapes.ts, toned), in the place of its gloss, which no ant shows
      const c = b.col;
      for (let i = 0; i < c.length; i += 4) {
        c[i + 3] = 0;
        if (kindOf(kind).finish.tones !== 3 || c[i] - c[i + 2] < 1e-4) continue;
        c[i + 3] = (1 - c[i + 2]) / (1 - CREAM[2]);
        c[i] = c[i + 1] = c[i + 2] = 1;
      }
    }
    return ready(b, move);
  }

  /** Nobody on the way. */
  begin(): void {
    this.n = 0;
    this.carriers = 0;
    this.from.fill(0);
  }

  /** One more, with something from this zone (0: with nothing): where in the lists it goes. */
  next(zone: number): number {
    const end = this.n++ * 4;
    if (zone === 0) return end;
    this.from[zone] = 1;
    // those who carry nothing go behind those who do: only so many pieces are drawn
    const i = this.carriers++ * 4;
    if (i < end) {
      this.at.copyWithin(end, i, i + 4);
      this.ahead.copyWithin(end, i, i + 4);
      this.up.copyWithin(end, i, i + 4);
    }
    return i;
  }

  /** Send this frame's ants; a model is taken up once it has been made, a piece's when the first is carried. */
  send(): void {
    this.show(this.mesh, this.n, this.model);
    for (let zone = 1; zone < this.pieces.length; zone++) {
      const m = this.pieces[zone];
      const many = this.from[zone] === 1 ? this.carriers : 0;
      if (many > 0 && m.geometry.index === null) {
        this.show(m, many, this.piece(zone));
      } else this.show(m, many);
    }
    if (this.n === 0) return;
    for (let i = 0; i < 3; i++) {
      this.parts[i].clearUpdateRanges();
      this.parts[i].addUpdateRange(0, this.n * 4);
      this.parts[i].needsUpdate = true;
    }
  }

  private show(m: Mesh, many: number, model?: BufferGeometry): void {
    m.visible = many > 0;
    if (many === 0) return;
    const g = m.geometry as InstancedBufferGeometry;
    if (g.index === null && model && model.index !== null) {
      for (const name in model.attributes) g.setAttribute(name, model.attributes[name]);
      g.setIndex(model.index);
    }
    g.instanceCount = many;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    for (const its of this.platefuls.values()) for (const g of its) g.dispose();
  }
}

/** Steps of the count of what is how near, a quarter of a metre each. */
const BIN = 0.25;
const BINS = Math.ceil(FAR_TO / BIN);
/** So much of the room there is for them is given out: how many of a file fall to a stretch of it is a matter of one more or less. */
const ROOM = 0.94;
const NEAR_ROOM = (ANTS_FINE + ANTS_PLAIN) * ROOM;
const FAR_ROOM = ANTS_FAR * ROOM;

export class AntFiles {
  readonly meshes: readonly Mesh[];
  private readonly shared: Record<string, IUniform>;
  private fineTo = 0;
  private plainTo = 0;
  readonly fine: Files;
  readonly plain: Files;
  readonly far: Files;
  private readonly models: readonly BufferGeometry[];
  /** What they are drawn with, by the plate. */
  private readonly materials = new Map<number, RawShaderMaterial>();
  private readonly hdr: boolean;
  private readonly count = new Float32Array(BINS);
  /** The closest any of them walk, metres, and how often more than their distance asks for their number is halved. */
  private gap = 1;
  readonly uMore: IUniform<number> = { value: 0 };
  private eyeX = 0;
  private eyeY = 0;
  private eyeZ = 0;
  private time = 0;

  constructor(shared: Record<string, IUniform>, making: Making, hdr: boolean) {
    this.shared = shared;
    this.hdr = hdr;
    const material = this.materialOn(PLATE_DONUT);
    const near = [true, false].map((fine) =>
      making.geo(() => {
        const { b, move } = antModel(fine);
        return ready(b, move);
      }),
    );
    this.models = [
      ...near,
      making.geo(() => {
        const { b, piece } = antFar();
        const move = new Float32Array((b.pos.length / 3) * 2);
        for (let i = piece; i < move.length / 2; i++) move[i * 2] = PIECE;
        return ready(b, move);
      }),
    ];
    this.fine = new Files(this.models[0], material, ANTS_FINE, 'fine');
    this.plain = new Files(this.models[1], material, ANTS_PLAIN, 'plain');
    this.far = new Files(this.models[2], material, ANTS_FAR, 'on them');
    this.meshes = [this.fine, this.plain, this.far].flatMap((f) => [f.mesh, ...f.pieces]);
  }

  private materialOn(plate: number): RawShaderMaterial {
    let its = this.materials.get(plate);
    if (its === undefined) {
      its = new RawShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: antVert(holdsOn(plate)),
        fragmentShader: ANT_FRAG,
        uniforms: { ...this.shared },
        defines: { ...(this.hdr ? { HDR_TARGET: 1 } : {}), ...(plate === PLATE_DONUT ? {} : { BAGEL: 1 }) },
        side: DoubleSide,
      });
      this.materials.set(plate, its);
    }
    return its;
  }

  /** Another plate is on screen (content/plates.ts): its pieces are what they carry, made as they come to carry one. */
  serve(plate: number): void {
    const material = this.materialOn(plate);
    for (const f of [this.fine, this.plain, this.far]) f.serve(plate, material);
  }

  /** For tests: ants drawn, the finest, the plainer ones and those far off. */
  get drawn(): readonly [number, number, number] {
    return [this.fine.n, this.plain.n, this.far.n];
  }

  /** A frame starts: nothing counted, nobody on the way. */
  begin(): void {
    this.count.fill(0);
    this.gap = 1;
    this.fine.begin();
    this.plain.begin();
    this.far.begin();
    const eye = this.shared.uCamPos?.value as Vector3 | undefined;
    this.eyeX = eye ? eye.x : 1e6;
    this.eyeY = eye ? eye.y : 0;
    this.eyeZ = eye ? eye.z : 0;
    this.time = (this.shared.uTime?.value as number | undefined) ?? 0;
  }

  /** How far from the eye a place is, metres. */
  private eye(x: number, y: number, z: number): number {
    const dx = x - this.eyeX;
    const dy = y - this.eyeY;
    const dz = z - this.eyeZ;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  /** How far from the eye the middle of the piece of ribbon from corner `c` on is, metres. */
  private away(pos: Float32Array, c: number): number {
    const o = c * 3;
    return this.eye((pos[o] + pos[o + 3] + pos[o + 6] + pos[o + 9]) / 4, (pos[o + 1] + pos[o + 4] + pos[o + 7] + pos[o + 10]) / 4, (pos[o + 2] + pos[o + 5] + pos[o + 8] + pos[o + 11]) / 4);
  }

  /** First every ribbon is counted, by how near its pieces are (its corners from `from` on, two and two, `segs` pieces; aTrail beside them) ... */
  tally(pos: Float32Array, trail: Float32Array, from: number, segs: number): void {
    for (let j = 0; j < segs; j++) {
      const c = from + j * 2;
      const bin = Math.floor(this.away(pos, c) / BIN);
      if (bin >= BINS) continue;
      const gap = trail[c * 4 + 2];
      this.count[bin] += (Math.abs(trail[c * 4 + 9] - trail[c * 4 + 13]) * (trail[c * 4 + 8] - trail[c * 4])) / gap;
      if (gap < this.gap) this.gap = gap;
    }
  }

  /**
   * How many of those counted there would be drawn, at most, were their number halved `more` times over besides. (One on its way out
   * is drawn too. That is allowed for all along, not only where it comes to that: so what is settled below changes as little by little
   * as the player walks.)
   */
  private most(bin: number, more: number): number {
    return this.count[bin] === 0 ? 0 : this.count[bin] * Math.min(1, 2 ** (GOES - antsFewer(bin * BIN, this.gap, more)));
  }

  /** ... and how many of them all would be left to those far off: all but the nearest, who are drawn as such, though perhaps not as many as `most` says. */
  private rest(more: number): number {
    let near = 0;
    let all = 0;
    for (let i = 0; i < BINS; i++) {
      const n = this.most(i, more);
      all += n;
      if ((i + 1) * BIN <= PLAIN_TO) near += n;
    }
    return all - Math.min(near, NEAR_ROOM) * 2 ** -GOES;
  }

  /** ... then it is settled how many of them there may be, how far out they are the finest and how far out the plainer ones ... */
  settle(): void {
    let more = 0;
    if (this.rest(0) > FAR_ROOM) {
      let lo = 0;
      let hi = 8;
      for (let k = 0; k < 9; k++) {
        const mid = (lo + hi) / 2;
        if (this.rest(mid) > FAR_ROOM) lo = mid;
        else hi = mid;
      }
      more = hi;
    }
    this.uMore.value = more;
    this.fineTo = this.reach(ANTS_FINE * ROOM, FINE_TO);
    this.plainTo = this.reach(NEAR_ROOM, PLAIN_TO);
  }

  /** How far out the nearest `many` go, `end` metres at most. */
  private reach(many: number, end: number): number {
    let n = 0;
    for (let i = 0; i * BIN < end; i++) {
      const here = this.most(i, this.uMore.value);
      if (n + here > many) return Math.min(end, (i + (many - n) / here) * BIN);
      n += here;
    }
    return end;
  }

  /** ... and the ants of each are put where they walk, with pieces of that zone. */
  walk(pos: Float32Array, trail: Float32Array, from: number, segs: number, zone: number): void {
    for (let j = 0; j < segs; j++) {
      const c = from + j * 2;
      const d = this.away(pos, c);
      if (d < FAR_TO) this.along(pos, trail, c, zone, d);
    }
  }

  /** The ants on one piece of ribbon, `d` metres off. */
  private along(pos: Float32Array, trail: Float32Array, c: number, zone: number, d: number): void {
    const o = c * 3;
    const t = c * 4;
    const s0 = trail[t];
    const s1 = trail[t + 8];
    const w0 = trail[t + 1];
    const w1 = trail[t + 5];
    const gap = trail[t + 2];
    const pitch = gap * 2;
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
    const colours = COLOURS_IN[zone] - 0.01;
    // of those whose numbers are not looked at none stays anywhere on this piece
    const more = this.uMore.value;
    const step = 2 ** Math.max(0, Math.floor(antsFewer(Math.max(0, d - len), gap, more) - GOES) + 1);
    for (let lane = w0 < 0 ? 0 : 1; lane < 2; lane++) {
      const home = lane === 1;
      const way = home ? -1 : 1;
      for (let file = 0; file < 2; file++) {
        const lead = home ? run : -run;
        // their numbers: those whose middle is on this piece
        const first = Math.ceil((s0 + lead) / pitch + file * 0.5 - 0.5);
        const off = file === 0 ? 0 : OTHER_FILE & (step - 1);
        for (let n = off + Math.ceil((first - off) / step) * step; ; n += step) {
          const mid = (n + 0.5 - file * 0.5) * pitch - lead;
          if (mid >= s1) break;
          const k = n * 2 + file + (home ? 71 : 13);
          const s = mid + (chance(k, JITTER) - 0.5) * pitch * 0.2;
          // on the ribbon's middle line first: how far off that is says how large it is, and so how far to the side it walks
          const f = (s - s0) / len;
          const lx = pos[o] + (pos[o + 6] - pos[o]) * f;
          const ly = pos[o + 1] + (pos[o + 7] - pos[o + 1]) * f;
          const lz = pos[o + 2] + (pos[o + 8] - pos[o + 2]) * f;
          const rx = pos[o + 3] + (pos[o + 9] - pos[o + 3]) * f - lx;
          const ry = pos[o + 4] + (pos[o + 10] - pos[o + 4]) * f - ly;
          const rz = pos[o + 5] + (pos[o + 11] - pos[o + 5]) * f - lz;
          const to0 = -w0 / wide;
          const at = this.eye(lx + rx * to0, ly + ry * to0, lz + rz * to0);
          const stays = antStays(n, file, antsFewer(at, gap, more)) * smooth01((FAR_TO - at) / FAR_OUT);
          if (stays <= 0) continue;
          const size = antSize(at);
          const open = Math.min(1, Math.max(0, (s - TRAIL_START) / DOOR.over));
          const y = size * (file === 0 ? FILE_IN : FILE_OUT) * (DOOR.width + (1 - DOOR.width) * open * open * (3 - 2 * open));
          const g = to0 + (home ? y : -y) / TRAIL_HALF / wide;
          const to = at < this.fineTo && this.fine.n < ANTS_FINE ? this.fine : at < this.plainTo && this.plain.n < ANTS_PLAIN ? this.plain : this.far;
          if (to.n >= to.most) continue;
          const i = to.next(home ? zone : 0);
          to.at[i] = lx + rx * g;
          to.at[i + 1] = ly + ry * g;
          to.at[i + 2] = lz + rz * g;
          to.at[i + 3] = (way * s) / STRIDE + chance(k, COLOUR);
          to.ahead[i] = ax * way;
          to.ahead[i + 1] = ay * way;
          to.ahead[i + 2] = az * way;
          to.ahead[i + 3] = home ? zone * 8 + Math.floor(chance(k, COLOUR) * colours) : -1;
          to.up[i] = ux;
          to.up[i + 1] = uy;
          to.up[i + 2] = uz;
          to.up[i + 3] = (0.92 + 0.16 * chance(k, JITTER)) * size * stays;
        }
      }
    }
  }

  /** Everyone is on the way: send them. */
  end(making: Making): void {
    if (this.fine.n > 0) making.need(this.models[0]);
    if (this.plain.n > 0) making.need(this.models[1]);
    if (this.far.n > 0) making.need(this.models[2]);
    this.fine.send();
    this.plain.send();
    this.far.send();
  }

  dispose(): void {
    this.fine.dispose();
    this.plain.dispose();
    this.far.dispose();
  }
}
