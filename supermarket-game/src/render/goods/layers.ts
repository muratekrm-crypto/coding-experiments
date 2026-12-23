/** Pictures of one size as layers of one texture, so that everything printed is one draw call. They stay on the graphics card alone. */
import {
  DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, Texture, Vector3, type IUniform, type WebGLRenderer,
} from 'three';

/** Row 0 of a texture is its lower edge, so pictures come in upside down. */
export const UPRIGHT = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' } as const;

/** Room is made for so many at once. More would waste memory: a label takes 0.7 MB. */
const STEP = 8;

export interface Layers {
  /** For `uLabels` of every material that prints. */
  readonly uniform: IUniform<DataArrayTexture>;
  /** Upside down, see UPRIGHT. Bitmaps are closed afterwards. `isLast` of several that come together: smaller versions are made only once. */
  put(picture: ImageBitmap | OffscreenCanvas, layer: number, isLast?: boolean): void;
  dispose(): void;
}

export interface LayersOptions {
  renderer: WebGLRenderer;
  name: string;
  width: number;
  height: number;
  /** How many to begin with. */
  room: number;
  /** The graphics card has lost everything and is back: all pictures have to be put again. */
  onLost(): void;
}

export function createLayers({ renderer, name, width, height, room, onLost }: LayersOptions): Layers {
  let texture = createTexture(room);
  const uniform: IUniform<DataArrayTexture> = { value: texture };
  const at = new Vector3();

  function createTexture(layers: number): DataArrayTexture {
    const made = new DataArrayTexture(null, width, height, layers);
    made.name = name;
    made.colorSpace = SRGBColorSpace;
    made.magFilter = LinearFilter;
    made.minFilter = LinearMipmapLinearFilter;
    made.generateMipmaps = true;
    made.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    // Only room on the graphics card: every layer is copied there on its own, and nothing stays in our memory.
    made.source.dataReady = false;
    made.needsUpdate = true;
    return made;
  }

  /** The layers that are there already move on to the larger texture on the graphics card itself. */
  function grow(layers: number): void {
    const larger = createTexture(layers);
    renderer.copyTextureToTexture(texture, larger);
    texture.dispose();
    texture = larger;
    uniform.value = larger;
  }

  renderer.domElement.addEventListener('webglcontextrestored', onLost);

  return {
    uniform,
    put(picture, layer, isLast = true) {
      const { depth } = texture.image;
      if (layer >= depth) grow(STEP * Math.ceil((layer + 1) / STEP));
      const source = new Texture(picture);
      source.colorSpace = SRGBColorSpace;
      texture.generateMipmaps = isLast;
      renderer.copyTextureToTexture(source, texture, null, at.set(0, 0, layer));
      texture.generateMipmaps = true;
      source.dispose();
      if (picture instanceof ImageBitmap) picture.close();
    },
    dispose() {
      renderer.domElement.removeEventListener('webglcontextrestored', onLost);
      texture.dispose();
    },
  };
}
