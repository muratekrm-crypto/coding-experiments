// The photo booth (M7-29): what the Supply Locker sells and what the donut gives back, photographed from the game's
// own models for the menus (ui/photos.ts shows them). Each thing stands on the counter under the lamp, is drawn once
// into a small target of the booth's own, read back when the graphics card has it ready, and handed to the page as
// a picture with a clear background and its shadow under it. After the last one the booth lets everything go.
//
// - The light is the booth's own and always the same: a copy of the scene's uniforms with fixed values, so a picture is
//   the same at any time of day, on any preset and wherever the player stands, and nothing of the scene changes.
// - No shader of its own: it draws with the props' material (solid.ts), which writes screen colours as long as the
//   post pass is not asking for light (uPost 0, as on Low). The room's own picture changes with the time of day, so
//   chrome shows the room's outline here, not the picture (the booth's own table of ways, uWays).
// - The shadow is the same model pressed flat along the light, in the lower half of the target; the page's processor
//   softens it and lays the thing over it.
// - No waiting: the read-back goes through a pixel buffer and a fence. Making a model takes some ten milliseconds, so
//   the booth never works while the player does: only behind the title or under an open menu, a picture every few
//   frames, and what the menu is showing first (`BoothHours`).

import {
  Color,
  LinearFilter,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  RGBAFormat,
  Scene,
  UnsignedByteType,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type BufferGeometry,
  type IUniform,
  type RawShaderMaterial,
  type WebGLRenderer,
} from 'three';
import { DAYLIGHT } from '../content/daylight.ts';
import { served } from './bits.ts';
import { MeshBuilder } from './build.ts';
import { STAGE_LIGHT } from './daylight.ts';
import { roomHarmonics } from './harmonics.ts';
import { standAt } from './placed.ts';
import { calmWays, makeGlassMaterial, makeSolidMaterial } from './solid.ts';

/** A thing to photograph: it stands on z = 0, x ahead, y to its left, z up; any size, the camera steps back as far as it takes. */
export interface Photo {
  solid: (b: MeshBuilder) => void;
  /** Its clear glass, drawn last. */
  glass?: (b: MeshBuilder) => void;
  /** Turned about its upright axis, radians: at 0 it looks at the camera, at a quarter turn to the picture's left. */
  turn?: number;
  /** How far the camera looks down on it, radians. */
  high?: number;
  /** It hangs before the page instead of standing on the counter: no shadow under it. */
  hangs?: boolean;
}

/**
 * A picture's side in pixels as the page gets it; how much larger it is drawn; samples a pixel on top of that; the clear rim, a share of
 * the side. One that a menu shows large comes as it is drawn, `over` times the side.
 */
export const PHOTO = { side: 192, over: 2, samples: 4, rim: 0.045 } as const;
/** From how high the camera looks when a photo does not say, radians, and through how long a lens (its view's half angle). */
const HIGH = 0.52;
const LENS = 0.11;
/** Which way the camera stands from the thing: the lamp is then over the photographer's left shoulder. (An angle round the donut's top, from its outer side.) */
const FROM = -0.066;
/** The booth's lamp and window: the light at lunch, the crispest there is, with a little more from the window side. */
const LIGHT = 1;
/** The shadow: its colour (the menu's chocolate, screen values), how dark, and how soft, a share of the picture's side. */
const SHADOW = { ink: [59, 34, 24], dark: 0.42, soft: 0.028 } as const;
/** How much of the way its shadow runs past the thing is kept in the picture, and over what share of the half side it fades out toward the picture's edge. */
const SHADOW_IN = 0.7;
const SHADOW_OUT = 0.34;
/** How light the room is that chrome and glass mirror, against the diner: a photographer keeps it dim, or steel is white on a white page. */
const ROOM = 0.72;
/** Pictures on their way from the graphics card at once. */
const IN_FLIGHT = 2;

/** The booth rests this many frames between two pictures that nobody is looking for yet. */
const REST = 3;

/** What the booth may do in a frame: take the next picture, only one that a menu on screen is waiting for, or nothing. */
export type BoothHours = 'all' | 'wanted' | 'none';

export interface BoothOrders {
  /** What it may do now, asked every frame. */
  hours: () => BoothHours;
  /** Whether a menu on screen is waiting for this picture. */
  wanted: (id: string) => boolean;
  /** Whether a menu shows this one large. */
  large: (id: string) => boolean;
  taken: PhotoTaken;
}

/** What a picture comes back as: straight colour and cover, `side` x `side`, from the top row down. */
export type PhotoTaken = (id: string, side: number, rgba: Uint8ClampedArray<ArrayBuffer>) => void;

const UP = new Vector3(0, 1, 0);

export class PhotoBooth {
  private readonly gl: WebGLRenderer;
  private readonly orders: BoothOrders;
  private readonly waiting: [string, Photo][];
  private readonly shared: Record<string, IUniform>;
  private readonly solid: RawShaderMaterial;
  private readonly glass: RawShaderMaterial;
  private readonly scene = new Scene();
  private readonly solidMesh: Mesh;
  private readonly glassMesh: Mesh;
  private readonly camera = new PerspectiveCamera();
  private readonly stand = new Matrix4();
  private target: WebGLRenderTarget | null = null;
  private flying = 0;
  private rested = REST;

  /** The pictures that show some of what lies on the plate: added to as they are taken. */
  private readonly ofPieces: Set<string>;

  constructor(gl: WebGLRenderer, scene: Record<string, IUniform>, photos: Iterable<[string, Photo]>, orders: BoothOrders, ofPieces: Set<string>) {
    this.ofPieces = ofPieces;
    this.gl = gl;
    this.orders = orders;
    this.waiting = [...photos];
    const light = STAGE_LIGHT[LIGHT];
    const day = DAYLIGHT[LIGHT];
    const v3 = (c: readonly number[]): Vector3 => new Vector3(c[0], c[1], c[2]);
    const harmonics = { reflect: new Float32Array(27), light: new Float32Array(12) };
    roomHarmonics(light, harmonics);
    for (let i = 0; i < harmonics.reflect.length; i++) harmonics.reflect[i] *= ROOM;
    this.shared = {
      ...scene,
      uCamPos: { value: new Vector3() },
      uKeyCol: { value: v3(light.key) },
      uFillCol: { value: v3(light.fill) },
      uSkyCol: { value: v3(light.sky) },
      uRoomLight: { value: harmonics.light },
      uRoomShine: { value: harmonics.reflect },
      uFogDensity: { value: 0 },
      uExposure: { value: day.exposure },
      uBrightness: { value: 1 },
      uPost: { value: 0 },
      uNeon: { value: new Vector3() },
      uShadeK: { value: 0 },
      uSpotK: { value: 0 },
      uRoomMix: { value: 0 },
      // the counter it stands on
      uUnder: { value: new Vector3(0.62, 0.6, 0.55) },
    };
    this.solid = makeSolidMaterial(this.shared, false);
    this.glass = makeGlassMaterial(this.shared, false);
    for (const m of [this.solid, this.glass]) m.uniforms.uWays = calmWays();
    this.solidMesh = new Mesh(undefined, this.solid);
    this.glassMesh = new Mesh(undefined, this.glass);
    this.glassMesh.renderOrder = 1;
    for (const m of [this.solidMesh, this.glassMesh]) {
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      this.scene.add(m);
    }
    this.scene.matrixWorldAutoUpdate = false;
    this.camera.matrixAutoUpdate = false;
  }

  /** Every picture is taken and handed over (or given up). */
  get done(): boolean {
    return this.waiting.length === 0 && this.flying === 0;
  }

  /** How many are still to come. */
  get left(): number {
    return this.waiting.length + this.flying;
  }

  /** Those that are. */
  get rest(): readonly [string, Photo][] {
    return this.waiting;
  }

  /** Take the next picture, if one is waiting, the booth is open and not too many are on their way: once a frame. */
  step(): void {
    this.rested++;
    if (this.waiting.length === 0 || this.flying >= IN_FLIGHT) return;
    const hours = this.orders.hours();
    if (hours === 'none') return;
    let k = this.waiting.findIndex(([id]) => this.orders.wanted(id));
    if (k < 0) {
      if (hours === 'wanted' || this.rested < REST) return;
      k = 0;
    }
    this.rested = 0;
    const [[id, photo]] = this.waiting.splice(k, 1);
    this.take(id, photo);
  }

  /** Close the booth: nothing of it stays on the graphics card. */
  close(): void {
    this.waiting.length = 0;
    this.letGo();
  }

  /** Let go of what is on the graphics card: at the end, and when its context is lost (the next picture makes it anew). */
  letGo(): void {
    this.target?.dispose();
    this.target = null;
    this.solid.dispose();
    this.glass.dispose();
  }

  private take(id: string, photo: Photo): void {
    const gl = this.gl;
    const side = PHOTO.side * PHOTO.over;
    this.target ??= new WebGLRenderTarget(side, side, {
      type: UnsignedByteType,
      format: RGBAFormat,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      stencilBuffer: false,
      generateMipmaps: false,
      samples: PHOTO.samples,
    });
    const target = this.target;
    const b = new MeshBuilder();
    const { laid } = served;
    photo.solid(b);
    if (served.laid > laid) this.ofPieces.add(id);
    const geo = b.geometry();
    let glass: BufferGeometry | null = null;
    if (photo.glass) {
      const g = new MeshBuilder();
      photo.glass(g);
      glass = g.geometry();
    }
    this.solidMesh.geometry = geo;
    this.glassMesh.visible = glass !== null;
    if (glass) this.glassMesh.geometry = glass;

    standAt(0, 0, (photo.turn ?? 0) + Math.PI / 2, this.stand);
    const flat = photo.hangs ? null : this.pressed();
    this.look(photo.high ?? HIGH, geo, flat);

    // (the scene's own clear colour is put back; nothing else of the renderer's is touched)
    gl.getClearColor(_colour);
    const alpha = gl.getClearAlpha();
    const was = gl.getRenderTarget();
    gl.setClearColor(0x000000, 0);
    // The thing, and then its shadow, each drawn into an empty target and read by itself: what a target with several
    // samples a pixel holds is not kept from one drawing to the next.
    const reads = [this.shoot(target, this.stand)];
    if (flat) reads.push(this.shoot(target, flat));
    gl.setRenderTarget(was);
    gl.setClearColor(_colour, alpha);
    geo.dispose();
    glass?.dispose();

    this.flying++;
    Promise.all(reads).then(
      ([thing, shadow]) => {
        this.flying--;
        const over = this.orders.large(id) ? 1 : PHOTO.over;
        this.orders.taken(id, side / over, develop(thing, shadow ?? null, side / over, over));
      },
      () => {
        // the context went while it was on its way: once more, when it is back
        this.flying--;
        this.waiting.push([id, photo]);
      },
    );
  }

  /** Draw what is in the booth, standing so, and have it read back. */
  private shoot(target: WebGLRenderTarget, stand: Matrix4): Promise<Uint8Array> {
    const gl = this.gl;
    for (const mesh of [this.solidMesh, this.glassMesh]) {
      mesh.matrix.copy(stand);
      mesh.matrixWorld.copy(stand);
    }
    gl.setRenderTarget(target);
    gl.clear(true, true, false);
    gl.render(this.scene, this.camera);
    return gl.readRenderTargetPixelsAsync(target, 0, 0, target.width, target.height, new Uint8Array(target.width * target.height * 4)) as Promise<Uint8Array>;
  }

  /** Where the thing stands, pressed flat onto the counter along the lamp's light. */
  private pressed(): Matrix4 {
    const l = this.shared.uKeyDir.value as Vector3;
    const ground = this.stand.elements[13];
    // p + l * k with the height of the counter: x and z lean away by how high p stands over it
    const kx = l.x / l.y;
    const kz = l.z / l.y;
    _press.set(1, -kx, 0, kx * ground, 0, 0, 0, ground, 0, -kz, 1, kz * ground, 0, 0, 0, 1);
    return _flat.multiplyMatrices(_press, this.stand);
  }

  /** The camera: `high` over the thing, far off with a long lens, and the picture cut to what it shows and its shadow. */
  private look(high: number, geo: BufferGeometry, flat: Matrix4 | null): void {
    const ball = geo.boundingSphere!;
    const mid = _mid.copy(ball.center).applyMatrix4(this.stand);
    const far = Math.max(ball.radius, 1e-4) / Math.sin(LENS);
    const c = Math.cos(high);
    const eye = _eye.set(Math.cos(FROM) * c, Math.sin(high), Math.sin(FROM) * c).multiplyScalar(far).add(mid);
    const cam = this.camera;
    cam.matrix.lookAt(eye, mid, UP).setPosition(eye);
    cam.matrixWorld.copy(cam.matrix);
    cam.matrixWorldInverse.copy(cam.matrix).invert();
    (this.shared.uCamPos.value as Vector3).copy(eye);
    const near = far - ball.radius * 2.6;
    const t = Math.tan(LENS) * near;
    cam.projectionMatrix.makePerspective(-t, t, t, -t, near, far + ball.radius * 2.6);
    // what of the picture it takes, and then all of the picture for that and most of its shadow
    _all.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const box = this.cover(geo, this.stand);
    if (flat) this.cover(geo, flat).forEach((x, i) => (box[i] += Math.max((x - box[i]) * (i < 2 ? -1 : 1), 0) * SHADOW_IN * (i < 2 ? -1 : 1)));
    const half = Math.max(box[2] - box[0], box[3] - box[1], 1e-6) / 2;
    const k = (1 - 2 * PHOTO.rim) / half;
    const e = cam.projectionMatrix.elements;
    const dx = -((box[0] + box[2]) / 2) * k;
    const dy = -((box[1] + box[3]) / 2) * k;
    // (rows one and two scaled, and moved by a share of row four: the picture's own x and y after the division)
    for (let i = 0; i < 4; i++) {
      e[i * 4] = e[i * 4] * k + dx * e[i * 4 + 3];
      e[i * 4 + 1] = e[i * 4 + 1] * k + dy * e[i * 4 + 3];
    }
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }

  /** What of the camera's picture a model takes, standing so: its left, lower, right and upper edge. */
  private cover(geo: BufferGeometry, stand: Matrix4): [number, number, number, number] {
    const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    const pos = geo.getAttribute('position').array;
    _pv.multiplyMatrices(_all, stand);
    for (let i = 0; i < pos.length; i += 3) {
      const p = _v4.set(pos[i], pos[i + 1], pos[i + 2], 1).applyMatrix4(_pv);
      const x = p.x / p.w;
      const y = p.y / p.w;
      if (x < box[0]) box[0] = x;
      if (y < box[1]) box[1] = y;
      if (x > box[2]) box[2] = x;
      if (y > box[3]) box[3] = y;
    }
    return box;
  }
}

const _colour = new Color();
const _press = new Matrix4();
const _flat = new Matrix4();
const _all = new Matrix4();
const _pv = new Matrix4();
const _mid = new Vector3();
const _eye = new Vector3();
const _v4 = new Vector4();

/**
 * The picture from what was read back (rows from the bottom up, `over` times as large): made smaller, the shadow softened and the
 * thing laid over it. Straight colour, as a page's canvas takes it.
 */
export function develop(thing: Uint8Array, shadow: Uint8Array | null, side: number, over: number): Uint8ClampedArray<ArrayBuffer> {
  const wide = side * over;
  const lit = new Float32Array(side * side * 4);
  const dark = new Float32Array(side * side);
  const per = 1 / (over * over * 255);
  for (let y = 0; y < wide; y++) {
    const to = side - 1 - Math.floor(y / over);
    for (let x = 0; x < wide; x++) {
      const o = to * side + Math.floor(x / over);
      const i = (y * wide + x) * 4;
      for (let c = 0; c < 4; c++) lit[o * 4 + c] += thing[i + c] * per;
      if (shadow) dark[o] += shadow[i + 3] * per;
    }
  }
  if (shadow) soften(dark, side, SHADOW.soft * side);
  // (a shadow that runs out of the picture ends softly before its edge, rounder than the picture is: no straight line in it)
  const out4 = Float32Array.from({ length: side }, (_, i) => ((i + 0.5) / (side / 2) - 1) ** 4);
  const out = new Uint8ClampedArray(side * side * 4);
  for (let o = 0; o < side * side; o++) {
    const a = lit[o * 4 + 3];
    const far = Math.sqrt(Math.sqrt(out4[o % side] + out4[Math.floor(o / side)]));
    const under = (1 - a) * dark[o] * smooth((1 - far) / SHADOW_OUT) * SHADOW.dark;
    const all = a + under;
    if (all <= 0) continue;
    for (let c = 0; c < 3; c++) out[o * 4 + c] = (lit[o * 4 + c] * 255 + SHADOW.ink[c] * under) / all;
    out[o * 4 + 3] = all * 255;
  }
  return out;
}

const smooth = (x: number): number => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

/** Three passes of a running mean each way: near enough a bell of this width. */
function soften(a: Float32Array, n: number, width: number): void {
  const r = Math.max(1, Math.round(width));
  const line = new Float32Array(n);
  for (let pass = 0; pass < 6; pass++) {
    const step = pass % 2 === 0 ? 1 : n;
    const next = pass % 2 === 0 ? n : 1;
    for (let k = 0; k < n; k++) {
      const at = k * next;
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += i >= 0 && i < n ? a[at + i * step] : 0;
      for (let i = 0; i < n; i++) {
        line[i] = sum / (2 * r + 1);
        const [gone, come] = [i - r, i + r + 1];
        sum += (come < n ? a[at + come * step] : 0) - (gone >= 0 ? a[at + gone * step] : 0);
      }
      for (let i = 0; i < n; i++) a[at + i * step] = line[i];
    }
  }
}
