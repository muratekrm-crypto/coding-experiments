/**
 * Loads data pictures. They are grey webp files with four tiles, one per channel, because a grey
 * picture survives compression where a coloured one mixes its channels. The graphics card puts the
 * channels together; reading pixels back through a canvas would be slower, and some browsers
 * falsify that on purpose.
 */
import {
  LinearFilter, LinearMipmapLinearFilter, NearestFilter, NoColorSpace, RedFormat, RepeatWrapping, RGBAFormat,
  Texture, WebGL3DRenderTarget, WebGLArrayRenderTarget, WebGLRenderTarget,
} from 'three';
import type { ShaderMaterial, WebGLRenderer } from 'three';
import { UNPACK } from './glsl/lens.ts';
import { Screen, screenMaterial } from './screen.ts';
import type { PictureFacts } from './book.ts';

/** `import.meta.env.BASE_URL` is the page's folder, so files are found from the script instead. */
const publicRoot = (): string => (import.meta.env.DEV ? '/' : new URL(/* @vite-ignore */ '..', import.meta.url).href);

export async function loadFile(path: string): Promise<Response> {
  const answer = await fetch(`${publicRoot()}${path}`);
  if (!answer.ok) throw new Error(`${path}: ${answer.status} ${answer.statusText}`);
  return answer;
}

async function loadGrey(path: string): Promise<ImageBitmap> {
  const file = await (await loadFile(path)).blob();
  return createImageBitmap(file, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

function greyTexture(bitmap: ImageBitmap): Texture {
  const texture = new Texture(bitmap as unknown as HTMLImageElement);
  texture.format = RedFormat;
  texture.colorSpace = NoColorSpace;
  texture.minFilter = texture.magFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}

/** What `craft.json` holds. */
interface CraftIndex {
  pad: number;
  pictures: Record<string, { file: string; tile: number; slope: number; mean: number }>;
}

export interface CraftPictures {
  target: WebGLArrayRenderTarget;
  facts: Map<string, PictureFacts>;
}

export class Pictures {
  readonly #renderer: WebGLRenderer;
  readonly #screen: Screen;
  readonly #unpack: ShaderMaterial;

  constructor(renderer: WebGLRenderer, screen: Screen) {
    this.#renderer = renderer;
    this.#screen = screen;
    this.#unpack = screenMaterial(UNPACK, {
      uPicture: { value: null }, uTile: { value: [0, 0] }, uFrom: { value: [0, 0] }, uShrink: { value: 1 },
    });
  }

  #set(name: string, value: unknown): void {
    const uniform = this.#unpack.uniforms[name];
    if (uniform !== undefined) uniform.value = value;
  }

  /** Runs `work` with the picture on the graphics card and lets go of everything afterwards. */
  async #with(path: string, work: (width: number, height: number) => void): Promise<void> {
    const bitmap = await loadGrey(path);
    const texture = greyTexture(bitmap);
    const before = this.#renderer.getRenderTarget();
    this.#set('uPicture', texture);
    work(bitmap.width, bitmap.height);
    this.#set('uPicture', null);
    this.#renderer.setRenderTarget(before);
    texture.dispose();
    bitmap.close();
  }

  /** All craft pictures of a look as one texture array with `side` pixels to an edge. */
  async crafts(folder: string, side: number, anisotropy: number): Promise<CraftPictures> {
    const index = (await (await loadFile(`${folder}craft.json`)).json()) as CraftIndex;
    const pictures = Object.entries(index.pictures);
    const target = new WebGLArrayRenderTarget(side, side, pictures.length, {
      format: RGBAFormat, depthBuffer: false, wrapS: RepeatWrapping, wrapT: RepeatWrapping,
      magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, mipmapsAutoUpdate: false, anisotropy,
    });
    const facts = new Map<string, PictureFacts>();
    for (const [layer, [name, { file, tile, slope, mean }]] of pictures.entries()) {
      await this.#with(`${folder}${file}`, (width) => {
        const whole = width / 2;
        const shrink = (whole - 2 * index.pad) / side;
        if (!Number.isInteger(shrink)) throw new Error(`${file}: ${whole - 2 * index.pad} pixels don't shrink evenly to ${side}`);
        this.#set('uTile', [whole, whole]);
        this.#set('uFrom', [index.pad, index.pad]);
        this.#set('uShrink', shrink);
        // The smaller levels are made once, after the last layer.
        if (layer === pictures.length - 1) target.texture.mipmapsAutoUpdate = true;
        this.#screen.draw(this.#unpack, target, layer);
      });
      facts.set(name, { layer, tile, slope, mean });
    }
    return { target, facts };
  }

  /** A picture with four tiles as an ordinary RGBA texture: lightmaps. */
  async map(path: string): Promise<WebGLRenderTarget> {
    let target: WebGLRenderTarget | null = null;
    await this.#with(path, (width, height) => {
      target = new WebGLRenderTarget(width / 2, height / 2, { depthBuffer: false });
      this.#set('uTile', [width / 2, height / 2]);
      this.#set('uFrom', [0, 0]);
      this.#set('uShrink', 1);
      this.#screen.draw(this.#unpack, target);
    });
    if (target === null) throw new Error(`${path} is empty`);
    return target;
  }

  /**
   * A picture whose tiles are piles of slices, first slice on top, as a volume: baked light. Its last
   * channel comes back as numbers too, because how bright it is somewhere isn't only for shaders.
   */
  async volume(path: string, [x, y, z]: readonly [number, number, number]): Promise<{ target: WebGL3DRenderTarget; alpha: Uint8Array }> {
    const target = new WebGL3DRenderTarget(x, y, z, { depthBuffer: false });
    const [slicePixels, alpha] = [new Uint8Array(x * y * 4), new Uint8Array(x * y * z)];
    target.texture.minFilter = target.texture.magFilter = LinearFilter;
    await this.#with(path, (width, height) => {
      if (width !== x * 2 || height !== y * z * 2) throw new Error(`${path} is ${width} × ${height}, not a volume of ${x} × ${y} × ${z}`);
      this.#set('uTile', [x, y * z]);
      this.#set('uShrink', 1);
      for (let slice = 0; slice < z; slice++) {
        this.#set('uFrom', [0, slice * y]);
        this.#screen.draw(this.#unpack, target, slice);
        this.#renderer.readRenderTargetPixels(target, 0, 0, x, y, slicePixels);
        for (let i = 0; i < x * y; i++) alpha[slice * x * y + i] = slicePixels[i * 4 + 3] as number;
      }
    });
    return { target, alpha };
  }

  /** A grey picture as it is: letters and stains for decals. */
  async grey(path: string): Promise<Texture> {
    const bitmap = await loadGrey(path);
    const texture = greyTexture(bitmap);
    texture.magFilter = LinearFilter;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
    return texture;
  }

  dispose(): void {
    this.#unpack.dispose();
  }
}
