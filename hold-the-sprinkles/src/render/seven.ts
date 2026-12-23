// Table 7 as the game shows it: the customer, the mug, the napkin dispenser and the bottles (person.ts) drawn into a
// small picture of their own, blurred as the room behind them is, and laid over it where they stand (glsl.ts,
// tableSeven): by the backdrop, and by whatever is near enough a mirror to show them.
//
// They are nearer than the walls (the table is 1.2 km from the donut's middle, the wall behind it 4), and the player
// walks over 450 m of donut, so they slide against the room as one goes: the picture is drawn from where the eye is,
// onto an upright sheet through the table, and drawn again when the eye has moved a step (STEP), when the customer
// moves, or when the light does; and only when the player looks that way. It costs a small fraction of a frame then,
// and nothing while the player stands or looks elsewhere. The eye and the light are taken to the nearest step, so what
// is drawn hangs on where the player stands and never on the way there (tests/e2e/paint.spec.ts counts on it).

import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  GLSL3,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  NoBlending,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  RawShaderMaterial,
  RGBAFormat,
  Scene,
  UnsignedByteType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type IUniform,
  type WebGLRenderer,
} from 'three';
import { SEAT, poseAt, rightShoulder, seatFrame, type CustomerClock } from './customer.ts';
import { blankLight, mixLight, type DaylightClock, type Light } from './daylight.ts';
import { AXIS_A, AXIS_W, toRoom, type V3 } from './diner.ts';
import { HASH, HEADER, PACKING } from './glsl.ts';
import { NECK, PARTS, buildPerson } from './person.ts';
import { QUAD_VERT, ROOM_FRAG, lightUniforms, setRoomLight } from './room.ts';

/** How large the picture of Table 7 is, and its blur's taps. */
export interface SevenQuality {
  width: number;
  height: number;
  taps: number;
}

/** The blur's radius, radians: half as much again as the room's behind it (diner.ts BLUR). An outline, never a portrait. */
export const SEVEN_BLUR = (1.1 * Math.PI) / 180;
/** How far the customer's head is turned toward the window when nothing is going on, radians. */
const GAZE = (44 * Math.PI) / 180;
/** The sheet they are drawn onto stands this far from the donut's middle: between the mug and the chest. */
const SHEET = 1010;
/** The eye's steps, metres: they are drawn as seen from the nearest one (less than half a pixel of the mug's place against the table). */
const STEP = 0.8;
/** ... and the light's: this much of its ease. */
const LIGHT_STEP = 0.02;
/** They are drawn when the eye looks within this angle of them, round the horizon (cosine). */
const LOOKS = Math.cos((85 * Math.PI) / 180);

const VERT = /* glsl */ `
${HEADER}
in vec3 position;
in vec4 normal;
in vec4 color;
in float number;
uniform mat4 uPart[${PARTS}];
uniform vec3 uEye;
uniform vec4 uSheetN;     // the sheet's normal (x, z), how far it stands along it, and how far the eye does
uniform vec4 uSheetTo;    // from across and up on the sheet to the picture: x = s * x + y, y = t * z + w
out vec3 vAt;
out vec3 vNormal;
out vec3 vColour;
out float vOpen;
out float vNumber;
out float vStuff;
out float vPart;
void main() {
  int code = int(color.a * 255.0 + 0.5);
  int part = code >> 5;
  vPart = float(part);
  vStuff = float(code & 31);
  mat4 m = uPart[part];
  vAt = (m * vec4(position, 1.0)).xyz;
  vNormal = mat3(m) * normal.xyz;
  vOpen = max(normal.w, 0.0);
  vColour = power(color.rgb, vec3(2.2));
  vNumber = number;
  vec3 q = vAt - uEye;
  float w = dot(q.xz, uSheetN.xy);
  // where the line from the eye goes through the sheet, times w
  float k = uSheetN.z - uSheetN.w;
  float s = (uEye.z * uSheetN.x - uEye.x * uSheetN.y) * w + (q.z * uSheetN.x - q.x * uSheetN.y) * k;
  float t = uEye.y * w + q.y * k;
  const float n = 60.0;
  const float fa = 4000.0;
  gl_Position = vec4(s * uSheetTo.x + uSheetTo.y * w, t * uSheetTo.z + uSheetTo.w * w, (w * (fa + n) - 2.0 * fa * n) / (fa - n), w);
}
`;

const BLUR_FRAG = /* glsl */ `
${HEADER}
${HASH}
${PACKING}
in vec2 vAt;
out vec4 fragColor;
uniform sampler2D uSrc;
uniform int uTaps;
uniform vec2 uRadius;
const float MOST = 0.9;   // no light on the figure is stronger than this (packed: four times white)
void main() {
  vec2 st = vAt * 0.5 + 0.5;
  vec4 sum = vec4(0.0);
  float wsum = 0.0;
  // (each tap is read from a copy as coarse as the taps lie apart: room.ts BLUR_FRAG)
  float lod = clamp(log2(uRadius.y * sqrt(3.14159 / float(uTaps)) * float(textureSize(uSrc, 0).y)) + 0.35, 0.0, 4.0);
  for (int i = 0; i < uTaps; i++) {
    float k = (float(i) + 0.5) / float(uTaps);
    float a = float(i) * 2.39996323;
    vec4 c = textureLod(uSrc, st + vec2(cos(a), sin(a)) * sqrt(k) * uRadius, lod);
    float w = 0.9 + 0.2 * k;
    // (Where hardly anything covers a texel, its colour is a step or two of the eight bits over another step or two: how
    // those are rounded is the browser's own and the graphics chip's, and a colour rounded up to white and past it came
    // out hundreds of times as bright as the figure, a rim of sparks round the head.)
    sum += vec4(unpacked(min(c.rgb / max(c.a, 1e-3), MOST)) * c.a, c.a) * w;
    wsum += w;
  }
  fragColor = vec4(packed(sum.rgb / max(sum.a, 1e-4)), sum.a / wsum);
}
`;

/** Boxes round what is drawn (the giant's frame, f, r, y), for how much of the sheet the picture has to cover: the figure at rest with the things on the table, where the mug and the arm go, and the figure leaning in (tests/rules/room.test.ts: nothing they do is cut off). */
const AT_REST: readonly (readonly number[])[] = [
  [-135, 130, -262, 262, 0, 700],
  [0, 470, -300, 262, 0, 330],
  [280, 420, 330, 760, 0, 192],
  [300, 470, 0, 200, 0, 110],
];
const LIFTED: readonly (readonly number[])[] = [[120, 480, -60, 300, 0, 520]];
const REACHED: readonly (readonly number[])[] = [[0, 640, 60, 330, 0, 500]];
const LEANT: readonly (readonly number[])[] = [[0, 345, -262, 262, 0, 590]];

/** To the nearest step of the eye's. */
const near = (x: number): number => Math.round(x / STEP) * STEP;

const _m = new Matrix4();
const _x = new Vector3();
const _y = new Vector3();
const _z = new Vector3();
const _in = new Vector3();
const _clear = new Color();
const _pose = poseAt(0);
const POINTS = ['elbow', 'wrist', 'tip', 'mugAt', 'mugAxis', 'mugSide'] as const;
const SHOULDER = toRoom(rightShoulder());
/** How far along the sheet and up it they reach: least and most of each. */
const _span = new Float64Array(4);
const NOTHING = [Infinity, -Infinity, Infinity, -Infinity] as const;

/** A bone's frame: y along it from one end to the other, x as near `side` as that allows. */
function bone(m: Matrix4, from: readonly number[], to: readonly number[], side: Vector3): void {
  _y.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
  _z.crossVectors(side, _y).normalize();
  _x.crossVectors(_y, _z);
  m.makeBasis(_x, _y, _z).setPosition(from[0], from[1], from[2]);
}

export class TableSeven {
  /** What the shaders read (glsl.ts tableSeven): the picture, the sheet it stands on (its normal and distance in the room's axes), and which part of the sheet it covers. */
  readonly uniforms: { uSeven: IUniform; uSevenN: IUniform<Vector3>; uSevenBox: IUniform<Vector4> };
  /** For the tests and the report: times drawn, the bytes of its targets, the figure's triangles. */
  readonly stats = { drawn: 0, bytes: 0, triangles: 0 };
  private readonly gl: WebGLRenderer;
  private quality: SevenQuality = { width: 320, height: 224, taps: 20 };
  private capture: WebGLRenderTarget | null = null;
  private picture: WebGLRenderTarget | null = null;
  private readonly blank = new WebGLRenderTarget(1, 1);
  private readonly scene = new Scene();
  private readonly quadScene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly mat: RawShaderMaterial;
  private readonly blurMat: RawShaderMaterial;
  private readonly mesh: Mesh;
  /** The figure's share of the geometry: its first indices. */
  private readonly figureEnd: number;
  private readonly quad: Mesh;
  private readonly parts: Matrix4[] = Array.from({ length: PARTS }, () => new Matrix4());
  /** The giant's frame (person.ts: x to its left, y up, z toward the donut) in the room's axes. */
  private readonly seat = new Matrix4();
  private readonly n: V3;
  /** The part of the sheet the picture covers (uSevenBox, while the player looks that way). */
  private readonly box = new Vector4(0, 0, 0, 0);
  /** What the picture was last drawn for. */
  private readonly eye = new Vector3(1e9, 0, 0);
  private lift = -1;
  private out = -1;
  private mug = -1;
  private figure = -1;
  private turn = -1;
  private eased = -1;
  private readonly light: Light = blankLight();
  private fresh = false;

  constructor(gl: WebGLRenderer) {
    this.gl = gl;
    const { o, f, r } = seatFrame();
    const F = toRoom(f);
    const L = toRoom([-r[0], -r[1], -r[2]]);
    this.seat.makeBasis(new Vector3(...L), new Vector3(0, 1, 0), new Vector3(...F)).setPosition(new Vector3(...toRoom(o)));
    this.n = [-F[0], 0, -F[2]];
    this.uniforms = { uSeven: { value: null }, uSevenN: { value: new Vector3(this.n[0], this.n[2], SHEET) }, uSevenBox: { value: new Vector4(0, 0, 0, 0) } };
    const { model: b, figure } = buildPerson();
    this.figureEnd = figure;
    this.stats.triangles = b.triangles;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(b.pos.slice(0, b.verts * 3), 3));
    g.setAttribute('normal', new BufferAttribute(b.nor.slice(0, b.verts * 4), 4, true));
    g.setAttribute('color', new BufferAttribute(b.col.slice(0, b.verts * 4), 4, true));
    g.setAttribute('number', new BufferAttribute(b.num.slice(0, b.verts), 1));
    g.setIndex(new BufferAttribute(b.idx.slice(0, b.indices), 1));
    this.mat = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: VERT,
      fragmentShader: ROOM_FRAG,
      defines: { FIGURE: 1 },
      side: 2,
      // (the shadows on the table are black, and lie over one another and over what is behind them)
      transparent: true,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      uniforms: { ...lightUniforms(), uPart: { value: this.parts }, uEye: { value: new Vector3() }, uSheetN: { value: new Vector4(this.n[0], this.n[2], SHEET, 0) }, uSheetTo: { value: new Vector4() }, uHere: { value: new Vector3(1, 1, 1) } },
    });
    this.mesh = new Mesh(g, this.mat);
    this.blurMat = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: QUAD_VERT, fragmentShader: BLUR_FRAG, depthTest: false, depthWrite: false, blending: NoBlending, uniforms: { uSrc: { value: null }, uTaps: { value: 20 }, uRadius: { value: new Vector2() } } });
    const quad = new BufferGeometry();
    quad.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new Mesh(quad, this.blurMat);
    this.scene.add(this.mesh);
    this.quadScene.add(this.quad);
    for (const m of [this.mesh, this.quad]) {
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
    }
    for (const s of [this.scene, this.quadScene]) {
      s.matrixAutoUpdate = false;
      s.matrixWorldAutoUpdate = false;
    }
    this.uniforms.uSeven.value = this.blank.texture;
  }

  /** What it draws with, for the renderer to compile with everything else (renderer.ts, compileAhead). */
  drawsWith(): Mesh[] {
    return [this.mesh, this.quad];
  }

  configure(q: SevenQuality): void {
    if (q.width === this.quality.width && q.height === this.quality.height && q.taps === this.quality.taps) return;
    this.quality = q;
    this.letTargetsGo();
  }

  /** Drawn again when next looked at (what was drawn was not painted, or was lost). */
  stale(): void {
    this.fresh = false;
  }

  /**
   * The picture right for the frame about to be drawn: from the eye at `eye` looking along `fwd` (the world's axes, as
   * the room stands to the plate), the customer as `c` says, in the light of `day`. Draws nothing when what is there
   * will do; while the player looks away from the table there is none to see.
   */
  ready(eye: Vector3, fwd: Vector3, c: CustomerClock, day: DaylightClock): void {
    // looking up or down steeply, anything round the horizon may be in view
    const flat = Math.sqrt(fwd.x * fwd.x + fwd.z * fwd.z);
    const cos = (fwd.x * Math.cos(SEAT.az) + fwd.z * Math.sin(SEAT.az)) / (flat || 1);
    const box = this.uniforms.uSevenBox.value;
    if (flat > 0.6 && cos < LOOKS) {
      box.set(0, 0, 0, 0);
      return;
    }
    // (toRoom, written out: every frame comes this way, and makes nothing for the collector to pick up)
    const a = near(eye.x * AXIS_A[0] + eye.z * AXIS_A[1]);
    const y = near(eye.y);
    const w = near(eye.x * AXIS_W[0] + eye.z * AXIS_W[1]);
    const eased = day.eased >= 1 ? 1 : Math.round(day.eased / LIGHT_STEP) * LIGHT_STEP;
    const moved = this.lift !== c.lift || this.out !== c.out || this.figure !== c.figure;
    if (!this.fresh || moved || this.mug !== c.mug || this.turn !== day.turn || this.eased !== eased || this.eye.x !== a || this.eye.y !== y || this.eye.z !== w) {
      this.eye.set(a, y, w);
      if (moved || !this.fresh) this.pose(c);
      this.turn = day.turn;
      this.eased = eased;
      this.mug = c.mug;
      (this.mat.uniforms.uHere.value as Vector3).set(c.figure, c.mug, c.mug * (1 - Math.min(1, c.lift * 2.5)));
      mixLight(eased >= 1 ? day.to : day.from, day.to, eased, this.light);
      setRoomLight(this.mat.uniforms, this.light);
      this.draw(c);
      this.fresh = true;
    }
    box.copy(this.box);
  }

  /** The parts where the pose has them (worked out in points that are kept: while the mug moves this is every frame's). */
  private pose(c: CustomerClock): void {
    this.lift = c.lift;
    this.out = c.out;
    this.figure = c.figure;
    const p = poseAt(c.lift, c.out, _pose);
    for (let i = 0; i < POINTS.length; i++) toRoom(p[POINTS[i]], p[POINTS[i]]);
    const seat = this.seat;
    // leaning in for the plate: the figure bends forward from the table's edge as it goes
    const lean = (1 - c.figure) * 0.5;
    const M = this.parts;
    M[0].copy(seat).multiply(_m.makeRotationX(lean));
    // the hand's x toward the mug's handle: against the way the handle points
    _in.set(-p.mugSide[0], -p.mugSide[1], -p.mugSide[2]);
    bone(M[1], SHOULDER, p.elbow, _in);
    bone(M[2], p.elbow, p.wrist, _in);
    bone(M[3], p.wrist, p.tip, _in);
    const foot = p.mugAt;
    _x.fromArray(p.mugSide);
    _y.fromArray(p.mugAxis);
    _z.crossVectors(_x, _y);
    M[4].makeBasis(_x, _y, _z).setPosition(foot[0], foot[1], foot[2]);
    // the head: toward the window at rest, round to the front as the mug comes up, or as they reach out
    const away = Math.max(0, 1 - 1.6 * Math.max(c.lift, c.out));
    M[7].copy(M[0]).multiply(_m.makeTranslation(NECK[0], NECK[1], NECK[2])).multiply(_m.makeRotationY(GAZE * away * away * (3 - 2 * away))).multiply(_m.makeTranslation(-NECK[0], -NECK[1], -NECK[2]));
    M[5].copy(seat);
    M[6].makeTranslation(foot[0], seat.elements[13], foot[2]);
  }

  private draw(c: CustomerClock): void {
    const q = this.quality;
    const gl = this.gl;
    if (!this.capture) {
      // (the capture has smaller copies of itself, for the blur)
      const make = (capture: boolean): WebGLRenderTarget =>
        new WebGLRenderTarget(q.width, q.height, { type: UnsignedByteType, format: RGBAFormat, minFilter: capture ? LinearMipmapLinearFilter : LinearFilter, magFilter: LinearFilter, depthBuffer: capture, stencilBuffer: false, generateMipmaps: capture });
      this.capture = make(true);
      this.picture = make(false);
      this.stats.bytes = Math.round(q.width * q.height * 4 * (1 + 1 + 1 / 3 + 1));
    }
    // the part of the sheet they cover, seen from here
    const e = this.eye;
    const en = e.x * this.n[0] + e.z * this.n[2];
    const k = SHEET - en;
    _span.set(NOTHING);
    this.cover(AT_REST, k);
    if (c.lift > 0) this.cover(LIFTED, k);
    if (c.out > 0) this.cover(REACHED, k);
    if (c.figure < 1) this.cover(LEANT, k);
    const soft = SEVEN_BLUR * k;
    const s0 = _span[0] - soft * 2;
    const s1 = _span[1] + soft * 2;
    const t0 = _span[2] - soft * 2;
    const t1 = _span[3] + soft * 2;
    const u = this.mat.uniforms;
    (u.uEye.value as Vector3).copy(e);
    (u.uSheetN.value as Vector4).w = en;
    (u.uSheetTo.value as Vector4).set(2 / (s1 - s0), -(s1 + s0) / (s1 - s0), 2 / (t1 - t0), -(t1 + t0) / (t1 - t0));
    this.box.set(s0, t0, 1 / (s1 - s0), 1 / (t1 - t0));
    const was = gl.getRenderTarget();
    gl.getClearColor(_clear);
    const alpha = gl.getClearAlpha();
    gl.setRenderTarget(this.capture);
    gl.setClearColor(0x000000, 0);
    gl.clear(true, true, false);
    if (c.figure > 0 && c.figure < 1) {
      // Half gone, the figure thins as one thing: how near it is goes in first, so that only its nearest side is drawn
      // and its far side and what is inside a sleeve do not show through it.
      const g = this.mesh.geometry;
      this.mat.colorWrite = false;
      g.setDrawRange(0, this.figureEnd);
      gl.render(this.scene, this.camera);
      this.mat.colorWrite = true;
      g.setDrawRange(0, Infinity);
    }
    gl.render(this.scene, this.camera);
    this.blurMat.uniforms.uSrc.value = this.capture.texture;
    this.blurMat.uniforms.uTaps.value = q.taps;
    (this.blurMat.uniforms.uRadius.value as Vector2).set(soft / (s1 - s0), soft / (t1 - t0));
    gl.setRenderTarget(this.picture);
    gl.render(this.quadScene, this.camera);
    gl.setRenderTarget(was);
    gl.setClearColor(_clear, alpha);
    this.uniforms.uSeven.value = this.picture!.texture;
    this.stats.drawn++;
  }

  /** Widen _span to what these boxes (the figure's frame) cover of the sheet, k in front of the eye. */
  private cover(boxes: readonly (readonly number[])[], k: number): void {
    const e = this.eye;
    const nx = this.n[0];
    const nz = this.n[2];
    const m = this.seat.elements;
    for (let n = 0; n < boxes.length; n++) {
      const b = boxes[n];
      for (let i = 0; i < 8; i++) {
        const f = b[i & 1];
        const x = -b[2 + ((i >> 1) & 1)];
        const y = b[4 + (i >> 2)];
        const a = m[0] * x + m[8] * f + m[12] - e.x;
        const w = m[2] * x + m[10] * f + m[14] - e.z;
        const d = (a * nx + w * nz) / k;
        const s = e.z * nx - e.x * nz + (w * nx - a * nz) / d;
        const t = e.y + (y + m[13] - e.y) / d;
        if (s < _span[0]) _span[0] = s;
        if (s > _span[1]) _span[1] = s;
        if (t < _span[2]) _span[2] = t;
        if (t > _span[3]) _span[3] = t;
      }
    }
  }

  private letTargetsGo(): void {
    this.capture?.dispose();
    this.capture = null;
    this.picture?.dispose();
    this.picture = null;
    this.stats.bytes = 0;
    this.uniforms.uSeven.value = this.blank.texture;
    this.fresh = false;
  }

  /** Let everything go that the graphics context holds (a lost picture, or the page is done with it). */
  letGo(): void {
    this.letTargetsGo();
    this.blank.dispose();
    this.mesh.geometry.dispose();
    this.quad.geometry.dispose();
    this.mat.dispose();
    this.blurMat.dispose();
  }
}
