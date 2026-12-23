/**
 * The fine structure of all surfaces: one texture array with a layer per grain, made on the graphics card from small grey
 * pictures (art/textures). A layer holds, in its four channels: tone or the mask of a pattern, roughness or the tone of a
 * pattern, and how the surface leans along u and along v. 0.5 changes nothing.
 */
import {
  Camera, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RedFormat, RepeatWrapping, Scene, Texture, WebGLArrayRenderTarget,
  type DataArrayTexture, type IUniform, type WebGLRenderer,
} from 'three';
import { grains } from '../../data/index';
import { createScreen } from '../screen';

/** Pictures of a look of its own, for some of the grains. The others stay as they are. */
export interface GrainSet {
  /** Under public/, for example `tex/enamel`. */
  folder: string;
  /** Names from "grains" in materials.json. For each there is `<folder>/<name>.webp`, 1024 × 1024, made like those of art/textures. */
  layers: readonly string[];
}

export interface Grain {
  /** Loads what is missing and shows the new set when all of it is there. Until the first one, surfaces are plain. */
  load(set?: GrainSet): Promise<void>;
  /** Texels along each side of a layer. */
  setSize(size: 256 | 512): Promise<void>;
  /** The array was lost with its context: makes it again from the pictures in memory. */
  restore(): Promise<void>;
  dispose(): void;
}

const FOLDER = 'tex/grain';

const vertexShader = /* glsl */ `
precision highp float;
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

/** The four quarters of the picture become the four channels. */
const fragmentShader = /* glsl */ `
precision highp float;
uniform sampler2D uPicture;
uniform float uSize;
layout(location = 0) out vec4 oTexel;
void main() {
  vec2 at = gl_FragCoord.xy / uSize * 0.5;
  oTexel = vec4(
    textureLod(uPicture, at, 0.0).r, textureLod(uPicture, at + vec2(0.5, 0.0), 0.0).r,
    textureLod(uPicture, at + vec2(0.0, 0.5), 0.0).r, textureLod(uPicture, at + vec2(0.5, 0.5), 0.0).r);
}
`;

export function createGrain(renderer: WebGLRenderer, slot: IUniform<DataArrayTexture | Texture | null>, anisotropy: number): Grain {
  const plain = slot.value;
  /** Compressed pictures by address, so that nothing is loaded twice. */
  const pictures = new Map<string, Promise<Blob>>();
  const uniforms = { uPicture: { value: null as Texture | null }, uSize: { value: 512 } };
  const screen = createScreen('grain', uniforms);
  screen.material.vertexShader = vertexShader;
  screen.material.fragmentShader = fragmentShader;
  const scene = new Scene();
  scene.add(screen);
  const camera = new Camera();

  let target: WebGLArrayRenderTarget | null = null;
  let size: 256 | 512 = 512;
  let wanted: GrainSet | undefined;
  /** What is shown or on its way, and when it is there. */
  let coming: { set: GrainSet | undefined; size: number; done: Promise<void> } | null = null;
  /** Counts what was asked for: only the last wish is fulfilled. */
  let wish = 0;

  function fetchPicture(address: string): Promise<Blob> {
    const known = pictures.get(address);
    if (known) return known;
    const loading = fetch(address).then((answer) => {
      if (!answer.ok) throw new Error(`${address} could not be loaded: ${answer.status}`);
      return answer.blob();
    });
    pictures.set(address, loading);
    loading.catch(() => pictures.delete(address));
    return loading;
  }

  async function make(set: GrainSet | undefined): Promise<void> {
    const mine = ++wish;
    const own = new Set(set?.layers);
    const files = grains.map((name) => fetchPicture(`${own.has(name) ? (set as GrainSet).folder : FOLDER}/${name}.webp`));
    const blobs = await Promise.all(files);
    if (mine !== wish) return;
    const next = new WebGLArrayRenderTarget(size, size, grains.length, {
      depthBuffer: false, colorSpace: NoColorSpace, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter,
      magFilter: LinearFilter, anisotropy, generateMipmaps: false,
    });
    next.texture.name = 'grain';
    uniforms.uSize.value = size;
    for (const [layer, blob] of blobs.entries()) {
      // Four megabytes each when unpacked, so one after the other.
      const picture = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      if (mine !== wish) {
        picture.close();
        next.dispose();
        return;
      }
      const texture = new Texture(picture);
      texture.name = `grain ${grains[layer]}`;
      texture.format = RedFormat;
      texture.flipY = false;
      texture.generateMipmaps = false;
      texture.minFilter = LinearFilter;
      texture.needsUpdate = true;
      uniforms.uPicture.value = texture;
      // Mipmaps are made once, for all layers together.
      next.texture.generateMipmaps = layer === blobs.length - 1;
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(next, layer);
      renderer.render(scene, camera);
      renderer.setRenderTarget(before);
      texture.dispose();
      picture.close();
    }
    uniforms.uPicture.value = null;
    target?.dispose();
    target = next;
    slot.value = next.texture;
  }

  /** Makes the array anew if it is not what it should be. */
  async function update(): Promise<void> {
    if (coming?.set === wanted && coming?.size === size) return coming.done;
    const next = { set: wanted, size, done: make(wanted) };
    coming = next;
    try {
      await next.done;
    } catch (error) {
      if (coming === next) coming = null;
      throw error;
    }
  }

  return {
    load(set) {
      wanted = set;
      return update();
    },
    async setSize(edge) {
      size = edge;
      if (coming) await update();
    },
    async restore() {
      if (!coming) return;
      coming = null;
      await update();
    },
    dispose() {
      wish++;
      slot.value = plain;
      target?.dispose();
      screen.geometry.dispose();
      screen.material.dispose();
    },
  };
}
