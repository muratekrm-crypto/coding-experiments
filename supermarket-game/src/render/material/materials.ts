/** Hands out the material of the world in all its variants. All of them share one set of uniforms and one table. */
import {
  CustomBlending, DataArrayTexture, DoubleSide, GLSL3, Matrix4, OneFactor, OneMinusSrcAlphaFactor, RawShaderMaterial,
  Vector2, Vector3, Vector4, ZeroFactor, type CubeTexture, type Data3DTexture, type DepthTexture, type IUniform, type Texture,
} from 'three';
import { grains, street } from '../../data/index';
import { CELL, UP } from '../light/scene';
import type { Look } from '../look/look';
import { swapLook } from '../look/swap';
import { INKS, inkColours } from './inks';
import { depthShader, fragmentShader, markShader } from './shaders/fragment';
import { vertexShader } from './shaders/vertex';
import { createTable, type MaterialTable } from './table';
import { SPLIT } from './split';

/** What a mesh is made of and how it is drawn. Every combination that is used becomes a program of its own. */
export interface Variant {
  /** Many pieces in one draw call: src/render/solids/batch.ts. */
  batched?: boolean;
  /** One shape many times: attributes iPlace, iTurn, iInks and iLook per instance. */
  instanced?: boolean;
  /** Bent by joints: attributes joints and weights, uniform uJoints. */
  skinned?: boolean;
  /** Printed faces from an array of labels, uniform uLabels. The other faces have no grain. */
  labels?: boolean;
  /** Lets through what is behind it. */
  glass?: boolean;
  /** Seen from both sides, like leaves or a sheet of paper. */
  twoSided?: boolean;
  /** The fronts across the street. The sun shines on them from our side, and they have a map of their own. */
  across?: boolean;
  /** For the pictures of the sun: nothing but where it is. */
  depth?: boolean;
  /** Writes only the mark for the outline. For marked things of glass, which cannot do that themselves. */
  mark?: boolean;
}

/** Uniforms every variant has. Whoever changes a value changes it for the whole world. */
export interface WorldUniforms {
  uEye: IUniform<Vector3>;
  uTime: IUniform<number>;
  uTable: IUniform<Texture>;
  uInks: IUniform<Float32Array>;
  /** What the inks turn into in the shade, if the look says so. */
  uShades: IUniform<Float32Array>;
  uGrain: IUniform<DataArrayTexture | Texture | null>;
  /** For meshes that are neither batched nor instanced: highlight, glow, openness, label. Own meshes bring their own. */
  uLook: IUniform<ArrayLike<number>>;

  /** Direction towards the sun. */
  uSun: IUniform<Vector3>;
  uSunColour: IUniform<Vector3>;
  /** Maps of street and rooms on one texture, the way from the world to each of them, and where it lies there. See sun.ts. */
  uSunMap: IUniform<DepthTexture | null>;
  uSunMaps: IUniform<Matrix4[]>;
  uSunTiles: IUniform<Vector4[]>;
  uSunKeep: IUniform<Float32Array>;
  uSunTexel: IUniform<Vector2>;
  /** What comes in through the front of the house, and where on it. */
  uSunFront: IUniform<Texture | null>;
  uSunFrontAt: IUniform<Vector4>;
  /** While the pictures of the sun are drawn: the range of z that counts. */
  uSunSide: IUniform<Vector2>;

  uVolumeRed: IUniform<Data3DTexture | null>;
  uVolumeGreen: IUniform<Data3DTexture | null>;
  uVolumeBlue: IUniform<Data3DTexture | null>;
  uVolumeMin: IUniform<Vector3>;
  uVolumeScale: IUniform<Vector3>;
  uVolumeBias: IUniform<Vector3>;
  uOutside: IUniform<Float32Array>;

  uEnvironment: IUniform<CubeTexture | null>;
  uEnvironmentAt: IUniform<Vector4>;
  uEnvironmentMin: IUniform<Vector3>;
  uEnvironmentMax: IUniform<Vector3>;
  uZenith: IUniform<Vector3>;
  uHorizon: IUniform<Vector3>;

  /** Share of the light that a metre of air takes. */
  uAir: IUniform<number>;
  /** Of pavement and road: 0 dry, 1 after rain. */
  uWet: IUniform<number>;
  /** 0 a still day, 1 a gale. Moves what hangs loosely in the street. */
  uWind: IUniform<number>;
  /** Lamps and lit windows of the street, two rows each: see outdoorLamps() in shaders/light.ts. */
  uLampCount: IUniform<number>;
  uLamps: IUniform<Float32Array>;
  /** Through the opera glasses: how much of their light and colour the people in the shop keep. 0 without them. */
  uKept: IUniform<number>;
}

/** So many lamps and lit windows can shine in the street at the same time. */
export const LAMPS = 16;
/** What shaders/light.ts has to know, wherever it is built in. */
export const LIGHT_DEFINES = { LAMPS, FRONT: street.pavement[0].toFixed(2), CORNER: street.sideStreet[0].toFixed(2), SPLIT: SPLIT.toFixed(3) };

/** What a quality level decides about shaders. */
export interface ShaderDetail {
  /** Samples of the shadow map per pixel. */
  sunTaps: 1 | 2;
  /** Sharp reflections from the captured environment. */
  gloss: boolean;
}

export interface Materials {
  readonly uniforms: WorldUniforms;
  readonly table: MaterialTable;
  /** The same material for the same variant, unless `own` brings uniforms of its own. Those who bring them dispose of it. */
  get(variant: Variant, own?: Record<string, IUniform>): RawShaderMaterial;
  setLook(look: Look): void;
  setDetail(detail: ShaderDetail): void;
  /** All that exist, for the count of memory. */
  readonly all: ReadonlySet<RawShaderMaterial>;
  dispose(): void;
}

export function createMaterials({ hasMultiDraw, first, detail: startDetail }: { hasMultiDraw: boolean; first: Look; detail: ShaderDetail }): Materials {
  const table = createTable();
  const all = new Set<RawShaderMaterial>();
  const shared = new Map<string, RawShaderMaterial>();
  let look = first;
  let detail = startDetail;
  table.fill(look.material);

  const uniforms: WorldUniforms = {
    uEye: { value: new Vector3() },
    uTime: { value: 0 },
    uTable: { value: table.texture },
    uInks: { value: inkColours() },
    uShades: { value: inkColours(look.shades) },
    uGrain: { value: plainGrain() },
    uLook: { value: [0, 1, 1, 0] },
    uSun: { value: new Vector3(0, 1, 0) },
    uSunColour: { value: new Vector3() },
    uSunMap: { value: null },
    uSunMaps: { value: Array.from({ length: 5 }, () => new Matrix4()) },
    uSunTiles: { value: Array.from({ length: 5 }, () => new Vector4()) },
    uSunKeep: { value: new Float32Array(5) },
    uSunTexel: { value: new Vector2() },
    uSunFront: { value: null },
    uSunFrontAt: { value: new Vector4() },
    uSunSide: { value: new Vector2() },
    uVolumeRed: { value: null },
    uVolumeGreen: { value: null },
    uVolumeBlue: { value: null },
    uVolumeMin: { value: new Vector3() },
    uVolumeScale: { value: new Vector3(1, 1, 1) },
    uVolumeBias: { value: new Vector3(CELL / 2, UP / 2, CELL / 2) },
    uOutside: { value: new Float32Array(12) },
    uEnvironment: { value: null },
    uEnvironmentAt: { value: new Vector4(0, 0, 0, 1) },
    uEnvironmentMin: { value: new Vector3() },
    uEnvironmentMax: { value: new Vector3(1, 1, 1) },
    uZenith: { value: new Vector3() },
    uHorizon: { value: new Vector3() },
    uAir: { value: 0.0022 },
    uWet: { value: 0 },
    uWind: { value: 0.35 },
    uLampCount: { value: 0 },
    uLamps: { value: new Float32Array(LAMPS * 8) },
    uKept: { value: 0 },
  };

  function write(material: RawShaderMaterial, variant: Variant): void {
    const { batched, instanced, skinned, labels, glass, twoSided, across, depth, mark } = variant;
    const flags: Record<string, boolean | undefined> = {
      BATCHED: batched, MULTI_DRAW: batched && hasMultiDraw, INSTANCED: instanced, SKINNED: skinned, LABELS: labels,
      GLASS: glass, TWO_SIDED: twoSided || glass, DEPTH: depth, MARK: mark, GLOSS: detail.gloss, SHAPES: look.silhouettes,
      SHADES: look.shades !== undefined, ACROSS: across, OWN: look.rides, SHELVED: instanced && labels && !depth && !mark,
    };
    material.defines = { ...LIGHT_DEFINES, INKS, WEAR: grains.indexOf('wear'), SUN_TAPS: detail.sunTaps };
    for (const [name, isOn] of Object.entries(flags)) if (isOn) material.defines[name] = 1;
    material.vertexShader = vertexShader;
    material.fragmentShader = depth ? depthShader : mark ? markShader : fragmentShader(look.shade, look.shape);
    material.needsUpdate = true;
  }

  function create(variant: Variant, own: Record<string, IUniform> = {}): RawShaderMaterial {
    const { depth = false, glass = false, twoSided = false, mark = false } = variant;
    const material = new RawShaderMaterial({
      name: Object.keys(variant).filter((name) => variant[name as keyof Variant]).join(' ') || 'plain',
      glslVersion: GLSL3,
      uniforms: { ...uniforms, ...look.uniforms, ...own },
    });
    // A wall without thickness still has to stop the sun.
    if (depth || glass || twoSided || mark) material.side = DoubleSide;
    if (mark) {
      material.transparent = true;
      material.depthWrite = false;
      material.blending = CustomBlending;
      material.blendSrc = ZeroFactor;
      material.blendDst = OneFactor;
      material.blendSrcAlpha = OneFactor;
      material.blendDstAlpha = ZeroFactor;
    }
    if (glass) {
      material.transparent = true;
      material.depthWrite = false;
      material.blending = CustomBlending;
      material.blendSrc = OneFactor;
      material.blendDst = OneMinusSrcAlphaFactor;
      // The mark for the outline, in the alpha channel, stays as it is.
      material.blendSrcAlpha = ZeroFactor;
      material.blendDstAlpha = OneFactor;
    }
    material.userData.variant = variant;
    write(material, variant);
    all.add(material);
    material.addEventListener('dispose', () => all.delete(material));
    return material;
  }

  const writeAll = () => all.forEach((material) => write(material, material.userData.variant as Variant));

  return {
    uniforms,
    table,
    all,
    get(variant, own) {
      if (own) return create(variant, own);
      const key = Object.entries(variant).filter(([, isOn]) => isOn).map(([name]) => name).toSorted().join();
      const material = shared.get(key) ?? create(variant);
      shared.set(key, material);
      return material;
    },
    setLook(next) {
      // Each of them takes itself off the list on the way.
      const before = [...all];
      for (const material of before) swapLook(material, look, next);
      for (const material of before) all.add(material);
      look = next;
      table.fill(look.material);
      uniforms.uShades.value = inkColours(look.shades);
      writeAll();
    },
    setDetail(next) {
      if (next.gloss === detail.gloss && next.sunTaps === detail.sunTaps) return;
      detail = next;
      writeAll();
    },
    dispose() {
      for (const material of all) material.dispose();
      shared.clear();
      table.texture.dispose();
      uniforms.uGrain.value?.dispose();
    },
  };
}

/** Until the grain has arrived: no change of tone, no slope. */
function plainGrain(): DataArrayTexture {
  const grain = new DataArrayTexture(new Uint8Array([128, 128, 128, 128]), 1, 1, 1);
  grain.name = 'no grain';
  grain.needsUpdate = true;
  return grain;
}
