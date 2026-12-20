// Textures that carry the state of the donut to the shaders:
//
//   mask      4096 x 1024, R16UI: the simulation's remaining-sprinkle bits, one
//             texel per cell, uploaded in place as tiles change (never copied).
//   density   4096 x 1024, R8 with mipmaps and anisotropic filtering: how many
//             sprinkles each cell still holds (count / 16). The far field reads
//             it, so the hardware's filtering averages it over each pixel's
//             footprint at any distance and angle.
//   tileLin   512 x 128, sRGB + alpha, mip-mapped: the frosting colour of each
//             tile's zone, and in alpha the share of its sprinkles still there.
//             The donut shader reads only the alpha now (the frosting comes from
//             zoneField); its colour is still written but nothing reads it.
//   tileData  512 x 128, RGBA8, nearest: zone id, flags (bit 0: the tile is
//             drawn as instanced geometry right now, bit 1: finished, bit 2:
//             its stragglers glow).
//   tileMean  512 x 128, sRGB, mip-mapped: the mean colour of each tile's
//             toppings, for the far field (filtered, so zone edges are soft).
//   zoneField 2048 x 512, R8 with mipmaps: the zones blended across their boundaries, a zone coordinate per
//             quarter tile (zoneblend.ts), made once per world. The frosting's colour is read from it.
//   palette   8 x 16, sRGB: row = zone id, column = variant colour, and in alpha
//             the colour-blind pattern times PATTERN_STEP (pattern.ts; 0 when the
//             option is off); column 7 is the mean colour used where sprinkles are
//             too far to tell apart.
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
import { TOPPINGS } from '../content/toppings.ts';
import { ZONES } from '../content/zones.ts';
import { popcount16 } from '../sim/hash.ts';
import { GU, GV, TILES, TU, TU_SHIFT, TV } from '../sim/geom.ts';
import type { Sim } from '../sim/state.ts';
import { candySlot, isCandyCell, type World } from '../sim/worldgen.ts';
import { linearRgb } from './build.ts';
import { PATTERN_STEP, patternCover, patternMark } from './pattern.ts';
import { FIELD_H, FIELD_W, zoneFieldBytes } from './zoneblend.ts';

export const TILE_FLAG_INSTANCED = 1;
export const TILE_FLAG_DONE = 2;
export const TILE_FLAG_GLOW = 4;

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

function hexBytes(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export class WorldTextures {
  readonly mask: ExternalTexture;
  readonly density: ExternalTexture;
  readonly candy: ExternalTexture;
  readonly tileLin: DataTexture;
  readonly tileMean: DataTexture;
  readonly tileData: DataTexture;
  readonly palette: DataTexture;
  readonly zoneField: DataTexture;
  /** The world whose zones are in zoneField (they never change for a world). */
  private fieldWorld: World | null = null;
  /** Average starting density of the world, sprinkles per square metre. */
  private readonly renderer: WebGLRenderer;
  private glMask!: WebGLTexture;
  private glDens!: WebGLTexture;
  private glCandy!: WebGLTexture;
  /** The world whose candy is in the texture (it never changes for a world). */
  private candyWorld: World | null = null;
  private readonly densBytes = new Uint8Array(GU * GV);
  private readonly linBytes = new Uint8Array(TILES * 4);
  private readonly meanBytes = new Uint8Array(TILES * 4);
  private tileZone: Uint8Array | null = null;
  private readonly dataBytes = new Uint8Array(TILES * 4);
  private readonly paletteBytes = new Uint8Array(8 * 16 * 4);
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
    this.density = new ExternalTexture(null);
    this.candy = new ExternalTexture(null);
    this.tileLin = new DataTexture(this.linBytes, TU, TV, RGBAFormat, UnsignedByteType);
    this.tileLin.colorSpace = SRGBColorSpace;
    this.tileLin.wrapS = RepeatWrapping;
    this.tileLin.wrapT = ClampToEdgeWrapping;
    this.tileLin.magFilter = LinearFilter;
    this.tileLin.minFilter = LinearMipmapLinearFilter;
    this.tileLin.generateMipmaps = true;
    this.tileLin.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.tileMean = new DataTexture(this.meanBytes, TU, TV, RGBAFormat, UnsignedByteType);
    this.tileMean.colorSpace = SRGBColorSpace;
    this.tileMean.wrapS = RepeatWrapping;
    this.tileMean.wrapT = ClampToEdgeWrapping;
    this.tileMean.magFilter = LinearFilter;
    this.tileMean.minFilter = LinearMipmapLinearFilter;
    this.tileMean.generateMipmaps = true;
    this.tileMean.anisotropy = this.tileLin.anisotropy;
    this.tileData = new DataTexture(this.dataBytes, TU, TV, RGBAFormat, UnsignedByteType);
    this.tileData.magFilter = NearestFilter;
    this.tileData.minFilter = NearestFilter;
    this.tileData.wrapS = RepeatWrapping;
    this.palette = new DataTexture(this.paletteBytes, 8, 16, RGBAFormat, UnsignedByteType);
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
    this.createDensity();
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

  private createDensity(): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const tex = gl.createTexture();
    if (!tex) throw new Error('could not create the sprinkle density texture');
    this.glDens = tex;
    this.renderer.state.bindTexture(gl.TEXTURE_2D, tex);
    const levels = 1 + Math.floor(Math.log2(Math.max(GU, GV)));
    gl.texStorage2D(gl.TEXTURE_2D, levels, gl.R8, GU, GV);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) {
      const max = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number;
      gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max));
    }
    this.density.sourceTexture = tex;
    this.density.needsUpdate = true;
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

  /** Colours of the toppings; the colour-blind option swaps in the safe palette and (normally) its patterns. */
  setPalette(colourBlind: boolean, patterns = colourBlind): void {
    const b = this.paletteBytes;
    b.fill(0);
    for (let z = 1; z <= ZONES.length; z++) {
      const tp = TOPPINGS[ZONES[z - 1].topping];
      let mr = 0;
      let mg = 0;
      let mb = 0;
      for (let i = 0; i < tp.variants.length; i++) {
        const hex = colourBlind ? tp.variants[i].safeColor : tp.variants[i].color;
        const [r, g, bl] = hexBytes(hex);
        const o = (z * 8 + i) * 4;
        b[o] = r;
        b[o + 1] = g;
        b[o + 2] = bl;
        const pattern = patterns ? tp.variants[i].pattern : 0;
        b[o + 3] = pattern * PATTERN_STEP;
        // The mean is taken in linear light, so a far field of mixed colours matches the near one: with the
        // patterns, each piece counts as its colour and its mark, in the shares of its top they cover.
        const lin = linearRgb(hex);
        const mark = patternMark(lin);
        const k = patternCover(pattern);
        mr += lin[0] * (1 - k) + mark[0] * k;
        mg += lin[1] * (1 - k) + mark[1] * k;
        mb += lin[2] * (1 - k) + mark[2] * k;
      }
      const n = tp.variants.length;
      const toSrgb = (x: number): number => Math.round(255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055));
      const o = (z * 8 + 7) * 4;
      b[o] = toSrgb(mr / n);
      b[o + 1] = toSrgb(mg / n);
      b[o + 2] = toSrgb(mb / n);
      b[o + 3] = 255;
    }
    this.palette.needsUpdate = true;
    this.fillMean();
  }

  /** For tests: the variants whose palette entry carries a pattern. */
  patternsInPalette(): number {
    let n = 0;
    for (let z = 1; z <= ZONES.length; z++) for (let i = 0; i < 7; i++) if (this.paletteBytes[(z * 8 + i) * 4 + 3] > 0) n++;
    return n;
  }

  /** Each tile's mean topping colour, from the palette's column 7. */
  private fillMean(): void {
    const zones = this.tileZone;
    if (!zones) return;
    const pb = this.paletteBytes;
    const mb = this.meanBytes;
    for (let t = 0; t < TILES; t++) {
      const pm = (zones[t] * 8 + 7) * 4;
      mb[t * 4] = pb[pm];
      mb[t * 4 + 1] = pb[pm + 1];
      mb[t * 4 + 2] = pb[pm + 2];
      mb[t * 4 + 3] = 255;
    }
    this.tileMean.needsUpdate = true;
  }

  /** Load a whole world: zone colours, fills, flags, and every mask texel. */
  setWorld(sim: Sim): void {
    const w = sim.world;
    const s = sim.s;
    this.glowShare = glowShareOf(sim);
    const lin = this.linBytes;
    const data = this.dataBytes;
    const cols = ZONES.map((z) => hexBytes(z.frosting));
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
    this.tileZone = w.tileZone;
    this.fillMean();
    const dens = this.densBytes;
    const rem = s.rem;
    for (let c = 0; c < dens.length; c++) dens[c] = DENSITY_LUT[rem[c]];
    this.uploadMask(sim, 0, 0, GU, GV);
    this.uploadDensity(0, 0, GU, GV);
    this.mipDensity();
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

  private uploadDensity(x: number, y: number, w: number, h: number): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const st = this.renderer.state;
    st.bindTexture(gl.TEXTURE_2D, this.glDens);
    st.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    st.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    st.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    st.pixelStorei(gl.UNPACK_ROW_LENGTH, GU);
    st.pixelStorei(gl.UNPACK_SKIP_PIXELS, x);
    st.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RED, gl.UNSIGNED_BYTE, this.densBytes);
    st.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    st.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
    st.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    st.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    this.uploads++;
    this.texels += w * h;
  }

  /** Rebuild the density's mip chain on the GPU (once per frame at most). */
  private mipDensity(): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    this.renderer.state.bindTexture(gl.TEXTURE_2D, this.glDens);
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
    return this.densBytes[cell];
  }

  /**
   * Read a block of the mask or the density back from the GPU (tests only: it
   * stalls the pipeline). Returns one value per cell, row by row.
   */
  readBack(which: 'mask' | 'density', x: number, y: number, w: number, h: number): Uint32Array {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const st = this.renderer.state;
    const fb = gl.createFramebuffer();
    if (!fb) throw new Error('could not create a framebuffer to read the world textures');
    st.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, which === 'mask' ? this.glMask : this.glDens, 0);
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
        for (let i = 0; i < w * h; i++) out[i] = px[i * 4];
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
      const dens = this.densBytes;
      const rem = s.rem;
      for (let i = 0; i < d.n; i++) {
        const t = d.list[i];
        const c0 = ((t >>> TU_SHIFT) * 8) * GU + (t & (TU - 1)) * 8;
        for (let y = 0; y < 8; y++) {
          const row = c0 + y * GU;
          for (let x = 0; x < 8; x++) dens[row + x] = DENSITY_LUT[rem[row + x]];
        }
        const start = w.tileStart[t];
        lin[t * 4 + 3] = start > 0 ? Math.min(255, Math.ceil((s.tileRem[t] * 255) / start)) : 0;
        const o = t * 4 + 1;
        data[o] = tileFlags(sim, t, data[o], this.glowShare);
      }
      this.linDirty = true;
      this.dataDirty = true;
      if (d.n > 3000) {
        this.uploadMask(sim, 0, 0, GU, GV);
        this.uploadDensity(0, 0, GU, GV);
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
          this.uploadDensity(tx * 8, ty * 8, (last - first + 1) * 8, 8);
        }
      }
      this.mipDensity();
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
    this.createDensity();
    this.createCandy();
    this.setWorld(sim);
    this.palette.needsUpdate = true;
    this.zoneField.needsUpdate = true;
  }

  dispose(): void {
    const gl = this.renderer.getContext();
    if (this.glMask) gl.deleteTexture(this.glMask);
    if (this.glDens) gl.deleteTexture(this.glDens);
    if (this.glCandy) gl.deleteTexture(this.glCandy);
    this.tileLin.dispose();
    this.tileMean.dispose();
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
