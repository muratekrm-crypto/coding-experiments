// Textures that carry the state of the donut to the shaders:
//
//   mask      4096 x 1024, R16UI: the simulation's remaining-sprinkle bits, one
//             texel per cell, uploaded in place as tiles change (never copied).
//   pieces    4096 x 1024, sRGB + alpha, with mipmaps and anisotropic filtering:
//             the pieces still in each cell. Alpha is how many (count / 16);
//             the colour is the sum of their colours over 16 (premultiplied by
//             alpha), so the hardware's filtering over a pixel's footprint gives
//             the number of pieces under that pixel and, divided by alpha, their
//             mean colour, at any distance and angle: the far field draws what
//             the grid holds there, not a zone's average.
//   tileLin   512 x 128, sRGB + alpha, mip-mapped: the frosting colour of each
//             tile's zone, and in alpha the share of its sprinkles still there.
//             The donut shader reads only the alpha now (the frosting comes from
//             zoneField); its colour is still written but nothing reads it.
//   tileData  512 x 128, RGBA8, nearest: zone id, flags (bit 0: the tile is
//             drawn as instanced geometry right now, bit 1: finished, bit 2:
//             its stragglers glow).
//   zoneField 2048 x 512, R8 with mipmaps: the zones blended across their boundaries, a zone coordinate per
//             quarter tile (zoneblend.ts), made once per world. The frosting's colour is read from it.
//   palette   17 x 16, sRGB: row = zone id, column = variant colour, and in alpha
//             the colour-blind pattern times PATTERN_STEP (pattern.ts; 0 when the
//             option is off); columns 7 to 9 are two colours and their shares that
//             stand for all of them (twoFor), 10 their mean, 11 to 16 the variants
//             again, all four with the patterns' marks mixed in.
//   candy     4096 x 1024, R8UI: 1 + the slot of each cell's piece of popping
//             candy, 0 where there is none. Fixed for a world: sent once.

import {
  ClampToEdgeWrapping,
  DataTexture,
  ExternalTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NearestFilter,
  RGBAFormat,
  RedFormat,
  RepeatWrapping,
  SRGBColorSpace,
  UnsignedByteType,
  type WebGLRenderer,
} from 'three';
import { PLATES, type PlateDef } from '../content/plates.ts';
import type { ToppingDef } from '../content/toppings.ts';
import { WORLD_GEN, ZONES } from '../content/zones.ts';
import { popcount16 } from '../sim/hash.ts';
import { GU, GU_SHIFT, GV, TILES, TU, TU_SHIFT, TV, slotHash, slotRoll, variantOfRoll } from '../sim/geom.ts';
import type { Sim } from '../sim/state.ts';
import { candySlot, isCandyCell, type World } from '../sim/worldgen.ts';
import { saw } from '../platform/sights.ts';
import { linearRgb } from './build.ts';
import { PATTERN_STEP, patternMark } from './pattern.ts';
import { candyFarColour, groundOf, sugared, tonedMean } from './shapes.ts';
import { FIELD_H, FIELD_W, zoneFieldBytes } from './zoneblend.ts';

export const TILE_FLAG_INSTANCED = 1;
export const TILE_FLAG_DONE = 2;
export const TILE_FLAG_GLOW = 4;

/** Columns of the palette texture, and where in it the two colours that stand for all are, the mean, each variant's with its pattern's mark mixed in, and the mark's own on each. */
export const PALETTE_W = 23;
export const PALETTE_TWO = 7;
export const PALETTE_ALL = 10;
export const PALETTE_OWN = 11;
export const PALETTE_MARK = 17;

/**
 * Two values and the share of the second that have the mean, the spread and the lean (the first three moments) of these
 * values with these shares. What the screen makes of a mix of colours is not what it makes of their mean, and a far pixel
 * on Low has to show the first (donut.ts, screenMix): worked out on these two, for red, green and blue each, it comes
 * within a level or so of going through every colour a zone has.
 */
export function twoFor(x: readonly number[], share: readonly number[]): [number, number, number] {
  let mean = 0;
  for (let i = 0; i < x.length; i++) mean += x[i] * share[i];
  let v = 0;
  let c = 0;
  for (let i = 0; i < x.length; i++) {
    const d = x[i] - mean;
    v += d * d * share[i];
    c += d * d * d * share[i];
  }
  if (v < 1e-9) return [mean, mean, 0.5];
  const s = Math.sqrt(v);
  const a = c / (2 * v * s);
  const b = Math.sqrt(1 + a * a);
  return [mean + s * (a - b), mean + s * (a + b), 0.5 * (1 - a / b)];
}

/**
 * How far apart a mark and the rest of its piece still are on the screen where the frosting stops drawing pieces one by one: a piece is a
 * pixel or two there, and most of those show something of both (about half the spread is left on nuts and jimmies twenty metres off).
 */
const MARK_APART = 0.67;

/**
 * Whether tile t's stragglers glow when every tile with `share` or less of its
 * sprinkles left glows (the stragglerGlow stat; 0 for none): an unfinished tile
 * with something left and no more than that share of what it started with, by
 * the same whole-number test as the rules' sweeps.
 */
export function tileGlows(sim: Sim, t: number, share: number): boolean {
  const rem = sim.s.tileRem[t];
  return share > 0 && rem > 0 && sim.s.tileDone[t] === 0 && rem <= Math.floor(share * sim.world.tileStart[t]);
}

/** The share of a tile's sprinkles at or under which its stragglers glow: the perk's, or every tile from Last Call on. */
export function glowShareOf(sim: Sim): number {
  return sim.s.lastCall >= 0 ? 1 : sim.d.stragglerGlow;
}

/** A tile's flags byte: what the rules say of it now, with the renderer's instanced bit kept. */
function tileFlags(sim: Sim, t: number, old: number, share: number): number {
  return (old & TILE_FLAG_INSTANCED) | (sim.s.tileDone[t] ? TILE_FLAG_DONE : 0) | (tileGlows(sim, t, share) ? TILE_FLAG_GLOW : 0);
}

/** Density byte for a cell's 16 slot bits: round(count * 255 / 16). */
export const DENSITY_LUT = (() => {
  const lut = new Uint8Array(65536);
  for (let m = 0; m < 65536; m++) lut[m] = Math.round((popcount16(m) * 255) / 16);
  return lut;
})();

/** Linear light (0..1, in SRGB_STEPS steps) to an sRGB byte: the pieces texture is sRGB-coded, so dark colours keep their steps. */
const SRGB_STEPS = 16384;
const SRGB_LUT = (() => {
  const t = new Uint8Array(SRGB_STEPS + 1);
  for (let i = 0; i <= SRGB_STEPS; i++) {
    const x = i / SRGB_STEPS;
    t[i] = Math.round(255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055));
  }
  return t;
})();

/**
 * A variant's colour (linear) as a piece of it comes to over all its faces (shapes.ts tonedMean): what the far field paints it in. With
 * `marked` its pattern's mark is on it: far off a piece is a pixel or two.
 */
function farColour(tp: ToppingDef, i: number, colourBlind: boolean, marked: boolean): [number, number, number] {
  const v = tp.variants[i];
  const c = sugared(linearRgb(colourBlind ? v.safeColor : v.color));
  return tonedMean(tp, c, groundOf(tp), patternMark(c), marked ? v.pattern : 0, i);
}

/**
 * The colours a piece is drawn in far off, linear: per zone (row) and variant (6 per row), as the near
 * field draws it, and in colour-blind mode with its pattern's mark on it. (The donut's, or another plate's.)
 */
export function pieceColours(colourBlind: boolean, patterns: boolean, plate: PlateDef = PLATES[0]): { cols: Float32Array; n: Uint8Array } {
  const cols = new Float32Array((ZONES.length + 1) * 18);
  const n = new Uint8Array(ZONES.length + 1);
  for (let z = 1; z <= ZONES.length; z++) {
    const tp = plate.toppings[plate.zones[z - 1].topping];
    n[z] = tp.variants.length;
    for (let i = 0; i < n[z]; i++) cols.set(farColour(tp, i, colourBlind, patterns), z * 18 + i * 3);
  }
  return { cols, n };
}

/**
 * One cell of the pieces texture: the colour sum of the pieces in it over 16, sRGB-coded, and their count
 * over 16 (DENSITY_LUT), into out[o..o+3]. `cols` and `n` from pieceColours.
 */
export function cellPieces(world: World, rem: Uint16Array, cell: number, cols: Float32Array, n: Uint8Array, out: Uint8Array, o: number): void {
  const m = rem[cell];
  if (m === 0) {
    out[o] = 0;
    out[o + 1] = 0;
    out[o + 2] = 0;
    out[o + 3] = 0;
    return;
  }
  const z = world.tileZone[(((cell >>> GU_SHIFT) >> 3) << TU_SHIFT) | ((cell & (GU - 1)) >> 3)];
  const nz = n[z];
  const base = z * 18;
  const cs = z >= WORLD_GEN.candyFirstZone && isCandyCell(world, cell) ? candySlot(world, cell) : -1;
  let r = 0;
  let g = 0;
  let b = 0;
  let k = m;
  while (k !== 0) {
    const bit = k & -k;
    k ^= bit;
    const slot = 31 - Math.clz32(bit);
    if (slot === cs) {
      r += CANDY_FAR[0];
      g += CANDY_FAR[1];
      b += CANDY_FAR[2];
      continue;
    }
    // the variant, picked by the simulation's own functions (sim/geom.ts), so the far colour is the grid's
    const p = base + variantOfRoll(slotRoll(slotHash(cell, slot)), nz) * 3;
    r += cols[p];
    g += cols[p + 1];
    b += cols[p + 2];
  }
  const f = SRGB_STEPS / 16;
  out[o] = SRGB_LUT[Math.min(SRGB_STEPS, Math.round(r * f))];
  out[o + 1] = SRGB_LUT[Math.min(SRGB_STEPS, Math.round(g * f))];
  out[o + 2] = SRGB_LUT[Math.min(SRGB_STEPS, Math.round(b * f))];
  out[o + 3] = DENSITY_LUT[m];
}

const CANDY_FAR = candyFarColour();

function hexBytes(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export class WorldTextures {
  readonly mask: ExternalTexture;
  readonly pieces: ExternalTexture;
  readonly candy: ExternalTexture;
  readonly tileLin: DataTexture;
  readonly tileData: DataTexture;
  readonly palette: DataTexture;
  readonly zoneField: DataTexture;
  /** The world whose zones are in zoneField (they never change for a world). */
  private fieldWorld: World | null = null;
  /** Average starting density of the world, sprinkles per square metre. */
  private readonly renderer: WebGLRenderer;
  private glMask!: WebGLTexture;
  private glPieces!: WebGLTexture;
  private glCandy!: WebGLTexture;
  /** The world whose candy is in the texture (it never changes for a world). */
  private candyWorld: World | null = null;
  private readonly pieceBytes = new Uint8Array(GU * GV * 4);
  private readonly linBytes = new Uint8Array(TILES * 4);
  /** The pieces' colours as the palette has them now (pieceColours). */
  private colours = pieceColours(false, false);
  /** The world (and its grid) the pieces texture was filled from, and each cell's pieces as they were then. */
  private piecesSim: Sim | null = null;
  /** What is on the plate: whose colours all this is in. */
  private plate = PLATES[0];
  private readonly piecesRem = new Uint16Array(GU * GV);
  private readonly dataBytes = new Uint8Array(TILES * 4);
  private readonly paletteBytes = new Uint8Array(PALETTE_W * 16 * 4);
  private readonly sortBuf = new Int32Array(TILES);
  private linDirty = false;
  private dataDirty = false;
  /** The share of a tile's sprinkles at or under which its stragglers glow, as the flags were made for. */
  private glowShare = 0;
  /** Count of partial uploads and texels sent since the last reset (performance overlay, tests). */
  uploads = 0;
  texels = 0;
  mips = 0;

  constructor(renderer: WebGLRenderer) {
    this.renderer = renderer;
    this.mask = new ExternalTexture(null);
    this.pieces = new ExternalTexture(null);
    this.candy = new ExternalTexture(null);
    this.tileLin = new DataTexture(this.linBytes, TU, TV, RGBAFormat, UnsignedByteType);
    this.tileLin.colorSpace = SRGBColorSpace;
    this.tileLin.wrapS = RepeatWrapping;
    this.tileLin.wrapT = ClampToEdgeWrapping;
    this.tileLin.magFilter = LinearFilter;
    this.tileLin.minFilter = LinearMipmapLinearFilter;
    this.tileLin.generateMipmaps = true;
    this.tileLin.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.tileData = new DataTexture(this.dataBytes, TU, TV, RGBAFormat, UnsignedByteType);
    this.tileData.magFilter = NearestFilter;
    this.tileData.minFilter = NearestFilter;
    this.tileData.wrapS = RepeatWrapping;
    this.palette = new DataTexture(this.paletteBytes, PALETTE_W, 16, RGBAFormat, UnsignedByteType);
    this.palette.colorSpace = SRGBColorSpace;
    this.palette.magFilter = NearestFilter;
    this.palette.minFilter = NearestFilter;
    this.zoneField = new DataTexture(new Uint8Array(FIELD_W * FIELD_H), FIELD_W, FIELD_H, RedFormat, UnsignedByteType);
    this.zoneField.wrapS = RepeatWrapping;
    this.zoneField.wrapT = ClampToEdgeWrapping;
    this.zoneField.magFilter = LinearFilter;
    this.zoneField.minFilter = LinearMipmapLinearFilter;
    this.zoneField.generateMipmaps = true;
    this.zoneField.anisotropy = this.tileLin.anisotropy;
    this.createMask();
    this.createPieces();
    this.createCandy();
  }

  private createCandy(): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const tex = gl.createTexture();
    if (!tex) throw new Error('could not create the popping candy texture');
    this.glCandy = tex;
    this.renderer.state.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8UI, GU, GV);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.candy.sourceTexture = tex;
    this.candy.needsUpdate = true;
    this.candyWorld = null;
  }

  /** Send where the popping candy is: 1 + its slot per cell (worlds are generated once, so this is too). */
  private uploadCandy(world: World): void {
    if (this.candyWorld === world) return;
    this.candyWorld = world;
    const bytes = candyBytes(world);
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const st = this.renderer.state;
    st.bindTexture(gl.TEXTURE_2D, this.glCandy);
    st.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    st.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    st.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GU, GV, gl.RED_INTEGER, gl.UNSIGNED_BYTE, bytes);
    st.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    this.uploads++;
    this.texels += GU * GV;
  }

  private createPieces(): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const tex = gl.createTexture();
    if (!tex) throw new Error('could not create the sprinkle pieces texture');
    this.glPieces = tex;
    this.renderer.state.bindTexture(gl.TEXTURE_2D, tex);
    const levels = 1 + Math.floor(Math.log2(Math.max(GU, GV)));
    gl.texStorage2D(gl.TEXTURE_2D, levels, gl.SRGB8_ALPHA8, GU, GV);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) {
      const max = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number;
      gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max));
    }
    this.pieces.sourceTexture = tex;
    this.pieces.needsUpdate = true;
  }

  private createMask(): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const tex = gl.createTexture();
    if (!tex) throw new Error('could not create the sprinkle mask texture');
    this.glMask = tex;
    this.renderer.state.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R16UI, GU, GV);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.mask.sourceTexture = tex;
    this.mask.needsUpdate = true;
  }

  /** Another plate is on the counter: from the next setPalette and setWorld on, all of it is in that one's colours (and nothing is kept of the last one's). */
  serve(plate: PlateDef): void {
    this.plate = plate;
    this.piecesSim = null;
  }

  /** Colours of the toppings; the colour-blind option swaps in the safe palette and (normally) its patterns. */
  setPalette(colourBlind: boolean, patterns = colourBlind): void {
    const b = this.paletteBytes;
    b.fill(0);
    for (let z = 1; z <= ZONES.length; z++) {
      const tp = this.plate.toppings[this.plate.zones[z - 1].topping];
      const put = (at: number, x: number, c: number): void => {
        b[at + c] = SRGB_LUT[Math.round(Math.min(1, Math.max(0, x)) * SRGB_STEPS)];
      };
      const n = tp.variants.length;
      const lins = tp.variants.map((_, i) => farColour(tp, i, colourBlind, false));
      lins.forEach((lin, i) => {
        const o = (z * PALETTE_W + i) * 4;
        lin.forEach((x, c) => put(o, x, c));
        b[o + 3] = (patterns ? tp.variants[i].pattern : 0) * PATTERN_STEP;
      });
      // the variants again with their marks mixed in, their mean, and the two that stand for all of them
      // (a mark and the rest of its piece count as two)
      const cols = tp.variants.map((_, i) => farColour(tp, i, colourBlind, patterns));
      const marks = tp.variants.map((v, i) => {
        const mark = patternMark(sugared(linearRgb(colourBlind ? v.safeColor : v.color)));
        return tonedMean(tp, mark, groundOf(tp), mark, 0, i);
      });
      for (let c = 0; c < 3; c++) {
        const x: number[] = [];
        const share: number[] = [];
        cols.forEach((col, i) => {
          put((z * PALETTE_W + PALETTE_OWN + i) * 4, col[c], c);
          put((z * PALETTE_W + PALETTE_MARK + i) * 4, marks[i][c], c);
          const k = patterns && tp.variants[i].pattern > 0 ? Math.min(1, Math.max(0, (lins[i][c] - col[c]) / (lins[i][c] - marks[i][c] || 1))) : 0;
          x.push(col[c] + (lins[i][c] - col[c]) * MARK_APART, col[c] + (marks[i][c] - col[c]) * MARK_APART);
          share.push((1 - k) / n, k / n);
        });
        put((z * PALETTE_W + PALETTE_ALL) * 4, cols.reduce((t, col) => t + col[c] / n, 0), c);
        twoFor(x, share).forEach((y, i) => put((z * PALETTE_W + PALETTE_TWO + i) * 4, y, c));
      }
    }
    this.palette.needsUpdate = true;
    const next = pieceColours(colourBlind, patterns, this.plate);
    if (next.cols.some((x, i) => x !== this.colours.cols[i])) {
      this.colours = next;
      // every cell's far colour changes with the palette
      if (this.piecesSim) this.refillPieces(this.piecesSim, true);
    }
  }

  /** For tests: the variants whose palette entry carries a pattern. */
  patternsInPalette(): number {
    let n = 0;
    for (let z = 1; z <= ZONES.length; z++) for (let i = 0; i < 7; i++) if (this.paletteBytes[(z * PALETTE_W + i) * 4 + 3] > 0) n++;
    return n;
  }

  /** Fill the pieces texture for a block of cells from the grid. */
  private fillPieces(sim: Sim, x: number, y: number, w: number, h: number): void {
    const { cols, n } = this.colours;
    const rem = sim.s.rem;
    const out = this.pieceBytes;
    for (let row = y; row < y + h; row++) {
      const c0 = (row << GU_SHIFT) + x;
      for (let c = c0; c < c0 + w; c++) {
        cellPieces(sim.world, rem, c, cols, n, out, c * 4);
        this.piecesRem[c] = rem[c];
      }
    }
  }

  /**
   * The whole pieces texture for a game put on screen, or for a new palette. Every cell again takes a quarter to half
   * a second; but a game on the world already in it (the title's, a shift's just left) in the same colours needs only
   * the cells that are not as they were (job M7-10), and most clock-ins are that.
   */
  private refillPieces(sim: Sim, palette = false): void {
    if (palette || this.piecesSim?.world !== sim.world) this.fillPieces(sim, 0, 0, GU, GV);
    else {
      const { cols, n } = this.colours;
      const rem = sim.s.rem;
      const was = this.piecesRem;
      for (let c = 0; c < was.length; c++) {
        if (rem[c] === was[c]) continue;
        cellPieces(sim.world, rem, c, cols, n, this.pieceBytes, c * 4);
        was[c] = rem[c];
      }
    }
    this.piecesSim = sim;
    this.uploadPieces(0, 0, GU, GV);
    this.mipPieces();
  }

  /** Load a whole world: zone colours, fills, flags, and every mask texel. */
  setWorld(sim: Sim): void {
    const w = sim.world;
    const s = sim.s;
    this.glowShare = glowShareOf(sim);
    const lin = this.linBytes;
    const data = this.dataBytes;
    const cols = this.plate.zones.map((z) => hexBytes(z.frosting));
    for (let t = 0; t < TILES; t++) {
      const z = w.tileZone[t];
      const c = cols[z - 1];
      const o = t * 4;
      lin[o] = c[0];
      lin[o + 1] = c[1];
      lin[o + 2] = c[2];

      const start = w.tileStart[t];
      lin[o + 3] = start > 0 ? Math.min(255, Math.ceil((s.tileRem[t] * 255) / start)) : 0;
      data[o] = z;
      data[o + 1] = tileFlags(sim, t, data[o + 1], this.glowShare);
      data[o + 2] = 0;
      data[o + 3] = 255;
    }
    this.linDirty = true;
    this.dataDirty = true;
    this.uploadMask(sim, 0, 0, GU, GV);
    this.refillPieces(sim);
    this.uploadCandy(w);
    this.setField(w);
  }

  /** The zones blended (zoneblend.ts): computed once per world, about 30 ms. */
  private setField(world: World): void {
    if (this.fieldWorld === world) return;
    this.fieldWorld = world;
    (this.zoneField.image.data as Uint8Array).set(zoneFieldBytes(world.tileZone));
    this.zoneField.needsUpdate = true;
  }

  setInstanced(tile: number, on: boolean): void {
    const o = tile * 4 + 1;
    const next = on ? this.dataBytes[o] | TILE_FLAG_INSTANCED : this.dataBytes[o] & ~TILE_FLAG_INSTANCED;
    if (next !== this.dataBytes[o]) {
      this.dataBytes[o] = next;
      this.dataDirty = true;
    }
  }

  private uploadMask(sim: Sim, x: number, y: number, w: number, h: number): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const st = this.renderer.state;
    st.bindTexture(gl.TEXTURE_2D, this.glMask);
    st.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    st.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    st.pixelStorei(gl.UNPACK_ALIGNMENT, 2);
    st.pixelStorei(gl.UNPACK_ROW_LENGTH, GU);
    st.pixelStorei(gl.UNPACK_SKIP_PIXELS, x);
    st.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RED_INTEGER, gl.UNSIGNED_SHORT, sim.s.rem);
    st.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    st.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
    st.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    st.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    this.uploads++;
    this.texels += w * h;
  }

  private uploadPieces(x: number, y: number, w: number, h: number): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const st = this.renderer.state;
    st.bindTexture(gl.TEXTURE_2D, this.glPieces);
    st.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    st.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    st.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    st.pixelStorei(gl.UNPACK_ROW_LENGTH, GU);
    st.pixelStorei(gl.UNPACK_SKIP_PIXELS, x);
    st.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, this.pieceBytes);
    st.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    st.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
    st.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    st.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    this.uploads++;
    this.texels += w * h;
  }

  /** Rebuild the pieces texture's mip chain on the GPU (once per frame at most). */
  private mipPieces(): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    this.renderer.state.bindTexture(gl.TEXTURE_2D, this.glPieces);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.mips++;
  }

  /** Density byte of one cell as the shaders see it (tests compare it with the grid). */
  /** How many tiles glow now (tests). */
  glowingTiles(): number {
    let n = 0;
    for (let t = 0; t < TILES; t++) if (this.dataBytes[t * 4 + 1] & TILE_FLAG_GLOW) n++;
    return n;
  }

  densityAt(cell: number): number {
    return this.pieceBytes[cell * 4 + 3];
  }

  /** The pieces texture's colour bytes of one cell, as sent (tests compare them with the grid): r | g << 8 | b << 16. */
  colourAt(cell: number): number {
    const o = cell * 4;
    return this.pieceBytes[o] | (this.pieceBytes[o + 1] << 8) | (this.pieceBytes[o + 2] << 16);
  }

  /** The pieces' colours as the palette has them now (tests rebuild cells from the grid with them). */
  pieceColours(): { cols: Float32Array; n: Uint8Array } {
    return this.colours;
  }

  /**
   * Read a block of the mask or the pieces texture back from the GPU (tests only: it stalls the pipeline).
   * Returns one value per cell, row by row: the mask; the pieces' count byte ('density'); or their colour
   * bytes, r | g << 8 | b << 16 ('colour').
   */
  readBack(which: 'mask' | 'density' | 'colour', x: number, y: number, w: number, h: number): Uint32Array {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const st = this.renderer.state;
    const fb = gl.createFramebuffer();
    if (!fb) throw new Error('could not create a framebuffer to read the world textures');
    st.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, which === 'mask' ? this.glMask : this.glPieces, 0);
    const out = new Uint32Array(w * h);
    try {
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error(`the ${which} texture cannot be read back`);
      if (which === 'mask') {
        const px = new Uint32Array(w * h * 4);
        gl.readPixels(x, y, w, h, gl.RGBA_INTEGER, gl.UNSIGNED_INT, px);
        for (let i = 0; i < w * h; i++) out[i] = px[i * 4];
      } else {
        const px = new Uint8Array(w * h * 4);
        gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        if (which === 'density') for (let i = 0; i < w * h; i++) out[i] = px[i * 4 + 3];
        else for (let i = 0; i < w * h; i++) out[i] = px[i * 4] | (px[i * 4 + 1] << 8) | (px[i * 4 + 2] << 16);
      }
    } finally {
      st.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fb);
    }
    return out;
  }

  /**
   * Bring the textures up to date with the tiles the simulation changed since
   * the last call. Cost is proportional to what changed.
   */
  sync(sim: Sim): void {
    // a perk taken or put back (or Last Call) changes which tiles glow: look at every one again
    const glow = glowShareOf(sim);
    if (glow !== this.glowShare) {
      // Last Call on this shift: every unfinished tile's stragglers glow from now on
      if (sim.s.lastCall >= 0 && this.glowShare < 1) saw('glow');
      this.glowShare = glow;
      const data = this.dataBytes;
      for (let t = 0; t < TILES; t++) data[t * 4 + 1] = tileFlags(sim, t, data[t * 4 + 1], this.glowShare);
      this.dataDirty = true;
    }
    const d = sim.dirty;
    if (d.n > 0) {
      const w = sim.world;
      const s = sim.s;
      const lin = this.linBytes;
      const data = this.dataBytes;
      for (let i = 0; i < d.n; i++) {
        const t = d.list[i];
        this.fillPieces(sim, (t & (TU - 1)) * 8, (t >>> TU_SHIFT) * 8, 8, 8);
        const start = w.tileStart[t];
        lin[t * 4 + 3] = start > 0 ? Math.min(255, Math.ceil((s.tileRem[t] * 255) / start)) : 0;
        const o = t * 4 + 1;
        data[o] = tileFlags(sim, t, data[o], this.glowShare);
      }
      this.linDirty = true;
      this.dataDirty = true;
      if (d.n > 3000) {
        this.uploadMask(sim, 0, 0, GU, GV);
        this.uploadPieces(0, 0, GU, GV);
      } else {
        // Merge tiles that sit side by side into one strip, eight rows tall.
        const sorted = this.sortBuf.subarray(0, d.n);
        sorted.set(d.list.subarray(0, d.n));
        sorted.sort();
        let i = 0;
        while (i < d.n) {
          const first = sorted[i];
          let last = first;
          i++;
          while (i < d.n && sorted[i] === last + 1 && sorted[i] >>> TU_SHIFT === first >>> TU_SHIFT) {
            last = sorted[i];
            i++;
          }
          const tx = first & (TU - 1);
          const ty = first >>> TU_SHIFT;
          this.uploadMask(sim, tx * 8, ty * 8, (last - first + 1) * 8, 8);
          this.uploadPieces(tx * 8, ty * 8, (last - first + 1) * 8, 8);
        }
      }
      this.mipPieces();
    }
    if (this.linDirty) {
      this.tileLin.needsUpdate = true;
      this.linDirty = false;
    }
    if (this.dataDirty) {
      this.tileData.needsUpdate = true;
      this.dataDirty = false;
    }
  }

  /** After a lost context comes back: make the mask again and resend everything. */
  restore(sim: Sim): void {
    this.createMask();
    this.createPieces();
    this.createCandy();
    this.setWorld(sim);
    this.palette.needsUpdate = true;
    this.zoneField.needsUpdate = true;
  }

  dispose(): void {
    const gl = this.renderer.getContext();
    if (this.glMask) gl.deleteTexture(this.glMask);
    if (this.glPieces) gl.deleteTexture(this.glPieces);
    if (this.glCandy) gl.deleteTexture(this.glCandy);
    this.tileLin.dispose();
    this.tileData.dispose();
    this.palette.dispose();
    this.zoneField.dispose();
  }
}

/** One byte per cell: 1 + the slot of its piece of popping candy, 0 where there is none. */
export function candyBytes(world: World): Uint8Array {
  const out = new Uint8Array(GU * GV);
  const bits = world.candy;
  for (let b = 0; b < bits.length; b++) {
    if (bits[b] === 0) continue;
    for (let k = 0; k < 8; k++) {
      const cell = b * 8 + k;
      if (isCandyCell(world, cell)) out[cell] = 1 + candySlot(world, cell);
    }
  }
  return out;
}
