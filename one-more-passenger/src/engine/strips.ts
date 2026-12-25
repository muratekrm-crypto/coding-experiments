import { TextureSource, type Renderer } from 'pixi.js';

/** So many pixels go to the graphics card in one go: about 2 MB. A whole sheet of 2048 x 2048 at once is a hitch that one can see. */
const PIXELS = 2 ** 19;

/** What we need of Pixi's own bookkeeping of textures: it stays right whatever happens in between. */
interface Textures {
  initSource(source: TextureSource): void;
  onSourceUpdate(source: TextureSource): void;
  onUpdateMipmaps(source: TextureSource): void;
  _uploads: Record<string, { id: string; upload(source: TextureSource, texture: { width: number; height: number; format: number; type: number }, gl: WebGL2RenderingContext): void }>;
}

let card: { textures: Textures; uid: number } | null = null;
/** The strip that is on its way. */
let from = 0;
let rows = 0;
/** One pixel for `dry`, and the canvas that it is taken from. */
let drop: TextureSource | null = null;
let wet: HTMLCanvasElement | null = null;

/** This is the renderer that all pictures are for. */
export function stripsFor(renderer: Renderer): void {
  const textures = (renderer as unknown as { texture: Textures }).texture;
  textures._uploads['strip'] = {
    id: 'strip',
    upload(source, texture, gl) {
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, from);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, from, source.pixelWidth, rows, texture.format, texture.type, source.resource as HTMLCanvasElement);
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
      // As Pixi's own upload leaves it: the next one goes into the same room.
      texture.width = source.pixelWidth;
      texture.height = source.pixelHeight;
    },
  };
  textures._uploads['dry'] = {
    id: 'dry',
    upload(_source, texture, gl) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, wet!);
      texture.width = texture.height = 1;
    },
  };
  drop = new TextureSource({ width: 1, height: 1, resolution: 1 });
  drop.uploadMethodId = 'dry';
  card = { textures, uid: renderer.uid };
}

/**
 * A canvas only notes down what is to be drawn, and draws it when somebody looks: a sheet that has been painted a little in every frame is then drawn all at
 * once, 50 ms and more. Asking for one pixel after each picture makes it draw that picture now. The card asks, so nothing has to come back from there.
 */
export function dry(canvas: HTMLCanvasElement): void {
  if (!card || !drop) return;
  wet = canvas;
  card.textures.onSourceUpdate(drop);
  wet = null;
}

/**
 * A painted canvas goes to the graphics card strip by strip: do one of these jobs after the other, a few in a frame, once it is painted. Nothing may be
 * drawn with it before the last one is done. Without a card (in tests) there is nothing to do: then Pixi brings it over whole when it is first drawn.
 */
export function strips(source: TextureSource): (() => void)[] {
  if (!card) return [];
  const { textures, uid } = card;
  const step = Math.max(16, Math.ceil(PIXELS / source.pixelWidth));
  const count = Math.ceil(source.pixelHeight / step);
  const there = (): boolean => (source as unknown as { _gpuData: Record<number, unknown> })._gpuData[uid] !== undefined;
  /** Pixi does its own part, with this way to upload, and leaves the small sizes alone. */
  const as = (method: string, act: () => void): void => {
    const { uploadMethodId, autoGenerateMipmaps } = source;
    source.uploadMethodId = method;
    source.autoGenerateMipmaps = false;
    act();
    source.uploadMethodId = uploadMethodId;
    source.autoGenerateMipmaps = autoGenerateMipmaps;
  };
  return Array.from({ length: count }, (_, i) => () => {
    if (source.destroyed) return;
    if (!there()) {
      // The card has forgotten everything meanwhile: whole, then, for the picture is painted.
      if (i > 0) textures.initSource(source);
      else {
        if (source.autoGenerateMipmaps) source.mipLevelCount = Math.floor(Math.log2(Math.max(source.pixelWidth, source.pixelHeight))) + 1;
        as('nothing yet', () => textures.initSource(source));
      }
    }
    from = i * step;
    rows = Math.min(step, source.pixelHeight - from);
    as('strip', () => textures.onSourceUpdate(source));
    if (i === count - 1 && source.autoGenerateMipmaps) textures.onUpdateMipmaps(source);
  });
}
