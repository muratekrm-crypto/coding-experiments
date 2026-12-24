/** A place with light of its own: the shop, the street, the inside of a car. */
import { Data3DTexture, LinearFilter, RGBAFormat, Vector3, Vector4 } from 'three';
import type { Texture, WebGL3DRenderTarget, WebGLCubeRenderTarget, WebGLRenderTarget } from 'three';
import { loadFile } from './pictures.ts';
import type { Pictures } from './pictures.ts';

export type Point = readonly [number, number, number];
export type Four = readonly [number, number, number, number];

/** The components of baked light, in the order of the channels. Outdoors `fire` is the street lamps. */
export const GLOWS_IN_ORDER = ['door', 'bounce', 'tubes', 'fire'] as const;
export type GlowName = (typeof GLOWS_IN_ORDER)[number];

/** Baked light in space: for each component how much arrives, and from where. */
export interface LightVolume {
  texture: Texture;
  /** Position of the first cell's middle and the way to the last one's, in metres. */
  low: Vector3;
  size: Vector3;
  /** What a full channel stands for, per component. */
  reach: Vector4;
  /** How much of each component arrives at a point, from all around: for the eye, not for surfaces. */
  levels(at: Vector3): Four;
  dispose(): void;
}

/** Baked light on surfaces with `uv1`. */
export interface Lightmap {
  texture: Texture;
  reach: Vector4;
  dispose(): void;
}

/** The JSON file beside baked light. Formats: docs/rendering.md. */
export interface BakedIndex {
  volume?: { file: string; low: Point; size: Point; cells: Point; reach: Four };
  maps?: Record<string, { file: string; reach: Four }>;
}

export interface BakedLight {
  volume: LightVolume | null;
  maps: Map<string, Lightmap>;
}

/** Reads the volume the way the graphics card does: between eight cells, and stored as a root. */
export function levelsAt(alpha: Uint8Array, { low, size, cells, reach }: Pick<NonNullable<BakedIndex['volume']>, 'low' | 'size' | 'cells' | 'reach'>, p: Vector3): Four {
  const place = [p.x, p.y, p.z].map((v, i) => {
    const steps = (cells[i] as number) - 1;
    const at = Math.min(1, Math.max(0, (v - (low[i] as number)) / (size[i] as number))) * steps;
    const first = Math.min(Math.floor(at), Math.max(0, steps - 1));
    return { first, part: at - first };
  }) as [Step, Step, Step];
  const component = (k: number): number => {
    let sum = 0;
    for (let corner = 0; corner < 8; corner++) {
      const on = [corner & 1, (corner >> 1) & 1, corner >> 2] as const;
      const share = place.reduce((w, { part }, i) => w * (on[i] === 1 ? part : 1 - part), 1);
      if (share === 0) continue;
      const [x, y, z] = place.map(({ first }, i) => first + (on[i] as number)) as [number, number, number];
      sum += share * (alpha[((k * cells[2] + z) * cells[1] + y) * cells[0] + x] as number) / 255;
    }
    return sum * sum * (reach[k] as number);
  };
  return [component(0), component(1), component(2), component(3)];
}

interface Step { first: number; part: number }

export async function loadBaked(pictures: Pictures, folder: string, name: string): Promise<BakedLight> {
  const index = (await (await loadFile(`${folder}${name}.json`)).json()) as BakedIndex;
  const maps = new Map<string, Lightmap>();
  for (const [key, { file, reach }] of Object.entries(index.maps ?? {})) {
    const target: WebGLRenderTarget = await pictures.map(`${folder}${file}`);
    maps.set(key, { texture: target.texture, reach: new Vector4(...reach), dispose: () => target.dispose() });
  }
  let volume: LightVolume | null = null;
  if (index.volume !== undefined) {
    const { file, low, size, cells, reach } = index.volume;
    const [x, y, z] = cells;
    const { target, alpha }: { target: WebGL3DRenderTarget; alpha: Uint8Array } = await pictures.volume(`${folder}${file}`, [x, y, z * 4]);
    volume = {
      texture: target.texture, low: new Vector3(...low), size: new Vector3(...size), reach: new Vector4(...reach),
      levels: (at) => levelsAt(alpha, index.volume as NonNullable<BakedIndex['volume']>, at),
      dispose: () => target.dispose(),
    };
  }
  return { volume, maps };
}

/** The same light everywhere, for places nothing was baked for: per component a level and the way it leans. */
export function evenVolume(parts: Readonly<Record<GlowName, { level: number; from: Point }>>): LightVolume {
  const reach = GLOWS_IN_ORDER.map((name) => Math.max(parts[name].level, 1e-3)) as [number, number, number, number];
  const data = new Uint8Array(4 * 4);
  GLOWS_IN_ORDER.forEach((name, i) => {
    const { from } = parts[name];
    const byte = (x: number) => Math.round((x * 0.5 + 0.5) * 255);
    data.set([byte(from[0]), byte(from[1]), byte(from[2]), parts[name].level > 0 ? 255 : 0], i * 4);
  });
  const texture = new Data3DTexture(data, 1, 1, 4);
  texture.format = RGBAFormat;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return {
    texture, low: new Vector3(), size: new Vector3(1, 1, 1), reach: new Vector4(...reach),
    levels: () => GLOWS_IN_ORDER.map((name) => parts[name].level) as unknown as Four, dispose: () => texture.dispose(),
  };
}

/** The hole daylight comes in through. Metres; it stands upright and looks along Z. */
export interface Opening {
  left: number;
  right: number;
  bottom: number;
  top: number;
  z: number;
}

export interface PlaceOptions {
  /** The room's walls. Beyond them the place around it takes over. */
  low: Point;
  high: Point;
  /** Under the sky: gets the outdoor strengths of a light state, its exposure and its rain. */
  openAir?: boolean;
  /** Metres over which its light gives way to the other place's, inside the walls. */
  fade?: number;
  /** Its big door: the sun's beam hangs in it, and faces get their rim from it. */
  opening?: Opening;
  /** Where the reflection picture is taken from, and how far away what it shows is. */
  mirrorAt?: Point;
  mirrorBox?: readonly [Point, Point];
}

export class Place {
  readonly name: string;
  readonly low: Vector3;
  readonly high: Vector3;
  readonly openAir: boolean;
  readonly fade: number;
  /** Change its numbers when a shutter moves. */
  readonly opening: Opening | null;
  readonly mirrorAt: Vector3;
  readonly mirrorBox: readonly [Vector3, Vector3];
  volume: LightVolume;
  /** Blurred reflections, made by `mirrors.ts`. */
  mirror: WebGLCubeRenderTarget | null = null;
  /** Share of the reflections to use: 0 until the first picture was taken. */
  mirrorKnown = 0;

  constructor(name: string, options: PlaceOptions, volume: LightVolume) {
    this.name = name;
    this.low = new Vector3(...options.low);
    this.high = new Vector3(...options.high);
    this.openAir = options.openAir ?? false;
    this.fade = options.fade ?? 0.5;
    this.opening = options.opening === undefined ? null : { ...options.opening };
    this.mirrorAt = options.mirrorAt === undefined
      ? new Vector3().addVectors(this.low, this.high).multiplyScalar(0.5) : new Vector3(...options.mirrorAt);
    const [a, b] = options.mirrorBox ?? [options.low, options.high];
    this.mirrorBox = [new Vector3(...a), new Vector3(...b)];
    this.volume = volume;
  }

  /** How far inside a point is: 1 in the room, 0 outside of it. The shaders do the same (`insideRoom`). */
  share(p: Vector3): number {
    const { low, high } = this;
    const depth = Math.min(p.x - low.x, p.y - low.y, p.z - low.z, high.x - p.x, high.y - p.y, high.z - p.z);
    const t = Math.min(1, Math.max(0, depth / this.fade));
    return t * t * (3 - 2 * t);
  }

  dispose(): void {
    this.mirror?.dispose();
    this.volume.dispose();
  }
}
