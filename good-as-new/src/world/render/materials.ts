/**
 * Makes the few materials of the game. They all share their uniforms (shared.ts) and their code, so
 * a hundred of them are still a handful of programs. Never `clone()` one: ask for another.
 */
import {
  CustomBlending, DoubleSide, FrontSide, GLSL3, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector4,
} from 'three';
import type { Texture } from 'three';
import type { Book } from './book.ts';
import {
  DECAL_VERTEX, DEFAULT_SHADE, DEFAULT_SURFACE, SET_VERTEX, SKY_FRAGMENT, SKY_VERTEX,
  decalFragment, glassFragment, liquidFragment, netFragment, setFragment,
} from './glsl/set.ts';
import type { LookCode } from './glsl/set.ts';
import type { Look } from './look.ts';
import type { Slots } from './palette.ts';
import type { Lightmap } from './place.ts';
import type { Quality } from './quality.ts';
import type { Uniforms } from './screen.ts';
import type { SharedUniforms } from './shared.ts';

/** 0 none, 1 as much as there can be. */
export interface Grime {
  oil?: number;
  dust?: number;
  soot?: number;
  wet?: number;
}

export interface SetOptions {
  /** Colours for the slots `paint_a` … `extra` of the palette. */
  slots?: Slots;
  /** Baked light of still things with `uv1`. Without it light comes from the place's volume. */
  lightmap?: Lightmap;
  /** Lightmap of something that belongs to the place outside. */
  outdoors?: boolean;
  /** Still things get darker next to moving ones. On by itself with a lightmap. */
  still?: boolean;
  grime?: Grime;
  /** Oil, dust, soot, water in the four channels, over `uv1`. */
  grimeMap?: Texture;
  /** Strength of everything flagged as glowing. */
  glow?: number;
  /** For thin sheets seen from both sides. */
  twoSided?: boolean;
}

type Kind = 'set' | 'glass' | 'net' | 'liquid' | 'decal' | 'sky';

const SHADERS: Readonly<Record<Kind, { vertex: string; fragment: (look: LookCode) => string }>> = {
  set: { vertex: SET_VERTEX, fragment: setFragment },
  glass: { vertex: SET_VERTEX, fragment: glassFragment },
  net: { vertex: SET_VERTEX, fragment: netFragment },
  liquid: { vertex: SET_VERTEX, fragment: liquidFragment },
  decal: { vertex: DECAL_VERTEX, fragment: decalFragment },
  sky: { vertex: SKY_VERTEX, fragment: () => SKY_FRAGMENT },
};

/** A material of the scene with the few things about it that may change while it is in use. */
export class SceneMaterial extends ShaderMaterial {
  readonly kind: Kind;
  readonly #book: Book;
  #scheme = 0;

  constructor(kind: Kind, book: Book, uniforms: Uniforms) {
    super({ glslVersion: GLSL3, vertexShader: SHADERS[kind].vertex, uniforms });
    this.kind = kind;
    this.#book = book;
    this.toneMapped = false;
  }

  #uniform<T>(name: string): { value: T } {
    return this.uniforms[name] as { value: T };
  }

  set slots(slots: Slots) {
    if (this.#scheme === 0) {
      this.#scheme = this.#book.addScheme(slots);
      this.#uniform<number>('uScheme').value = this.#scheme;
    } else this.#book.setScheme(this.#scheme, slots);
  }

  set grime({ oil = 0, dust = 0, soot = 0, wet = 0 }: Grime) {
    this.#uniform<Vector4>('uGrime').value.set(oil, dust, soot, wet);
  }

  set glow(strength: number) {
    this.#uniform<number>('uGlowPower').value = strength;
  }

  override dispose(): void {
    this.#book.removeScheme(this.#scheme);
    super.dispose();
  }
}

export class Materials {
  readonly #book: Book;
  readonly #shared: SharedUniforms;
  readonly #live = new Set<SceneMaterial>();
  #code: LookCode = { surface: DEFAULT_SURFACE, shade: DEFAULT_SHADE };
  #outlines = false;
  #quality: Quality;

  constructor(book: Book, shared: SharedUniforms, quality: Quality) {
    this.#book = book;
    this.#shared = shared;
    this.#quality = quality;
  }

  #make(kind: Kind, own: Uniforms, defines: Record<string, string>): SceneMaterial {
    const material = new SceneMaterial(kind, this.#book, {
      ...this.#shared, uScheme: { value: 0 }, uGrime: { value: new Vector4(0, 0, 0, 0) }, uGlowPower: { value: 1 }, ...own,
    });
    material.defines = defines;
    this.#adapt(material);
    this.#live.add(material);
    const forget = () => {
      this.#live.delete(material);
      material.removeEventListener('dispose', forget);
    };
    material.addEventListener('dispose', forget);
    return material;
  }

  /** Puts the code of the look and the switches of the quality into a material. */
  #adapt(material: SceneMaterial): void {
    const q = this.#quality;
    const defines: Record<string, unknown> = { ...material.defines, SHADES: q.shades, SHADOW_TAPS: q.shadowTaps };
    for (const [name, on] of [['SOFTENING', q.softening], ['CLOSE_UP', q.closeUp], ['OUTLINES', this.#outlines]] as const) {
      if (on) defines[name] = '';
      else delete defines[name];
    }
    material.defines = defines;
    material.fragmentShader = SHADERS[material.kind].fragment(this.#code);
    material.needsUpdate = true;
  }

  applyQuality(quality: Quality): void {
    this.#quality = quality;
    for (const material of this.#live) this.#adapt(material);
  }

  applyLook(look: Look): void {
    this.#code = { surface: look.surface ?? DEFAULT_SURFACE, shade: look.shade ?? DEFAULT_SHADE };
    this.#outlines = look.outlines === true;
    for (const material of this.#live) this.#adapt(material);
  }

  /** The material nearly everything is made of. Share one between things that don't differ in the options. */
  set(options: SetOptions = {}): SceneMaterial {
    const { lightmap, grimeMap } = options;
    const defines: Record<string, string> = {};
    const own: Uniforms = {};
    if (lightmap !== undefined) {
      if (grimeMap !== undefined) throw new Error('uv1 holds either baked light or grime, not both');
      defines.LIGHTMAP = '';
      own.uLightmap = { value: lightmap.texture };
      own.uLightmapReach = { value: lightmap.reach };
      own.uLightmapGlow = options.outdoors === true ? this.#shared.uGlowOut : this.#shared.uGlowIn;
    }
    if (options.still ?? lightmap !== undefined) defines.STILL = '';
    if (grimeMap !== undefined) {
      defines.GRIME_MAP = '';
      own.uGrimeMap = { value: grimeMap };
    }
    const material = this.#make('set', own, defines);
    material.side = options.twoSided === true ? DoubleSide : FrontSide;
    if (options.slots !== undefined) material.slots = options.slots;
    if (options.grime !== undefined) material.grime = options.grime;
    if (options.glow !== undefined) material.glow = options.glow;
    return material;
  }

  /** Window panes, jars, a tea glass. `tint` 0 is clear, 1 dyes strongly; `clean` 0 is a workshop window. */
  glass({ tint = 0.15, clean = 0.6 }: { tint?: number; clean?: number } = {}): SceneMaterial {
    return this.#over(this.#make('glass', { uGlass: { value: tint }, uClean: { value: clean } }, {}), DoubleSide);
  }

  /** Tulle: a veil. `threads` is how much of it is in the way, 0 to 1. Points that are `bare` are its bound edge. */
  net(threads = 0.35): SceneMaterial {
    return this.#over(this.#make('net', { uNet: { value: threads } }, {}), DoubleSide);
  }

  /**
   * Surface of tea, oil, coolant, a puddle. `murk` 1 is tea in a glass, 8 old oil; `stir` moves it.
   * `dye` 1 is coolant, which is made to be seen: its colour shines in the shadow too.
   */
  liquid({ murk = 2, stir = 0.15, dye = 0 }: { murk?: number; stir?: number; dye?: number } = {}): SceneMaterial {
    return this.#over(this.#make('liquid', { uMurk: { value: murk }, uStir: { value: stir }, uDye: { value: dye } }, {}), FrontSide);
  }

  /**
   * Stains, letters and patches, on a piece of mesh that lies on a surface. The attribute `ink`
   * (0..1) says where in the picture a vertex is; `part` is the picture's place in its sheet.
   */
  decal({ ink, part = [0, 0, 1, 1], fading = 0, lightmap, slots }: {
    ink: Texture; part?: readonly [number, number, number, number]; fading?: number; lightmap?: Lightmap; slots?: Slots;
  }): SceneMaterial {
    const own: Uniforms = { uInk: { value: ink }, uInkPart: { value: new Vector4(...part) }, uFading: { value: fading } };
    const defines: Record<string, string> = { STILL: '' };
    if (lightmap !== undefined) {
      defines.LIGHTMAP = '';
      Object.assign(own, { uLightmap: { value: lightmap.texture }, uLightmapReach: { value: lightmap.reach }, uLightmapGlow: this.#shared.uGlowIn });
    }
    const material = this.#over(this.#make('decal', own, defines), FrontSide);
    material.polygonOffset = true;
    material.polygonOffsetFactor = -2;
    material.polygonOffsetUnits = -4;
    if (slots !== undefined) material.slots = slots;
    return material;
  }

  sky(): SceneMaterial {
    const material = this.#make('sky', {}, {});
    material.depthWrite = false;
    material.side = DoubleSide;
    return material;
  }

  /** Drawn after everything solid, over what is already there. */
  #over(material: SceneMaterial, side: typeof FrontSide | typeof DoubleSide): SceneMaterial {
    material.transparent = true;
    material.depthWrite = false;
    material.side = side;
    material.blending = CustomBlending;
    material.blendSrc = OneFactor;
    material.blendDst = OneMinusSrcAlphaFactor;
    return material;
  }

  get count(): number {
    return this.#live.size;
  }

  dispose(): void {
    for (const material of [...this.#live]) material.dispose();
  }
}
