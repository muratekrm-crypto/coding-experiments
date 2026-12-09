// Textures that carry the state of the donut to the shaders:
//
//   mask      4096 x 1024, R16UI: the simulation's remaining-sprinkle bits, one
//             texel per cell, uploaded in place as tiles change (never copied).
//   tileLin   512 x 128, sRGB + alpha, mip-mapped: the frosting colour of each
//             tile's zone, and in alpha the share of its sprinkles still there.
//   tileData  512 x 128, RGBA8, nearest: zone id, flags (bit 0: the tile is
//             drawn as instanced geometry right now, bit 1: finished).
//   palette   8 x 16, sRGB: row = zone id, column = variant colour; column 7 is
//             the mean colour used where sprinkles are too far to tell apart.

import {
  ClampToEdgeWrapping,
  DataTexture,
  ExternalTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NearestFilter,
  RGBAFormat,
  RepeatWrapping,
  SRGBColorSpace,
  UnsignedByteType,
  type WebGLRenderer,
} from 'three';
import { TOPPINGS } from '../content/toppings.ts';
import { ZONES } from '../content/zones.ts';
import { GU, GV, TILES, TU, TU_SHIFT, TV } from '../sim/geom.ts';
import type { Sim } from '../sim/state.ts';
import { linearRgb } from './build.ts';

export const TILE_FLAG_INSTANCED = 1;
export const TILE_FLAG_DONE = 2;

function hexBytes(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export class WorldTextures {
  readonly mask: ExternalTexture;
  readonly tileLin: DataTexture;
  readonly tileData: DataTexture;
  readonly palette: DataTexture;
  /** Average starting density of the world, sprinkles per square metre. */
  private readonly renderer: WebGLRenderer;
  private glMask!: WebGLTexture;
  private readonly linBytes = new Uint8Array(TILES * 4);
  private readonly dataBytes = new Uint8Array(TILES * 4);
  private readonly paletteBytes = new Uint8Array(8 * 16 * 4);
  private readonly sortBuf = new Int32Array(TILES);
  private linDirty = false;
  private dataDirty = false;
  /** Count of partial uploads and texels sent since the last reset (performance overlay, tests). */
  uploads = 0;
  texels = 0;

  constructor(renderer: WebGLRenderer) {
    this.renderer = renderer;
    this.mask = new ExternalTexture(null);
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
    this.palette = new DataTexture(this.paletteBytes, 8, 16, RGBAFormat, UnsignedByteType);
    this.palette.colorSpace = SRGBColorSpace;
    this.palette.magFilter = NearestFilter;
    this.palette.minFilter = NearestFilter;
    this.createMask();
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

  /** Colours of the toppings; the colour-blind option swaps in the safe palette. */
  setPalette(colourBlind: boolean): void {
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
        b[o + 3] = colourBlind ? tp.variants[i].pattern * 40 : 0;
        // The mean is taken in linear light, so a far field of mixed colours matches the near one.
        const lin = linearRgb(hex);
        mr += lin[0];
        mg += lin[1];
        mb += lin[2];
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
  }

  /** Load a whole world: zone colours, fills, flags, and every mask texel. */
  setWorld(sim: Sim): void {
    const w = sim.world;
    const s = sim.s;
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
      data[o + 1] = (data[o + 1] & TILE_FLAG_INSTANCED) | (s.tileDone[t] ? TILE_FLAG_DONE : 0);
      data[o + 2] = 0;
      data[o + 3] = 255;
    }
    this.linDirty = true;
    this.dataDirty = true;
    this.uploadMask(sim, 0, 0, GU, GV);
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

  /**
   * Bring the textures up to date with the tiles the simulation changed since
   * the last call. Cost is proportional to what changed.
   */
  sync(sim: Sim): void {
    const d = sim.dirty;
    if (d.n > 0) {
      const w = sim.world;
      const s = sim.s;
      const lin = this.linBytes;
      const data = this.dataBytes;
      for (let i = 0; i < d.n; i++) {
        const t = d.list[i];
        const start = w.tileStart[t];
        lin[t * 4 + 3] = start > 0 ? Math.min(255, Math.ceil((s.tileRem[t] * 255) / start)) : 0;
        const o = t * 4 + 1;
        data[o] = (data[o] & TILE_FLAG_INSTANCED) | (s.tileDone[t] ? TILE_FLAG_DONE : 0);
      }
      this.linDirty = true;
      this.dataDirty = true;
      if (d.n > 3000) {
        this.uploadMask(sim, 0, 0, GU, GV);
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
        }
      }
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
    this.setWorld(sim);
    this.palette.needsUpdate = true;
  }

  dispose(): void {
    const gl = this.renderer.getContext();
    if (this.glMask) gl.deleteTexture(this.glMask);
    this.tileLin.dispose();
    this.tileData.dispose();
    this.palette.dispose();
  }
}
