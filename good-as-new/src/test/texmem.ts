/**
 * How many megabytes of textures a page has given to the graphics card. three.js only counts
 * textures, so this listens to the WebGL calls that allocate them: format, layers and mip levels
 * are facts there, whatever kind of texture or render target asked for them.
 */

/** The few WebGL numbers the arithmetic needs, spelled out so it also runs in Node. */
const TEXTURE_3D = 0x806f;
const CUBE_FACE_FIRST = 0x8515;
const CUBE_FACE_LAST = 0x851a;

/** Bytes per texel by sized internal format. Three-channel formats are stored with four. */
const TEXEL = new Map<number, number>([
  [0x8229, 1], [0x8f94, 1], [0x8232, 1], [0x8231, 1], // R8, R8_SNORM, R8UI, R8I
  [0x822b, 2], [0x8f95, 2], [0x8238, 2], [0x8237, 2], // RG8, RG8_SNORM, RG8UI, RG8I
  [0x822d, 2], [0x8234, 2], [0x8233, 2], // R16F, R16UI, R16I
  [0x8d62, 2], [0x8056, 2], [0x8057, 2], [0x81a5, 2], // RGB565, RGBA4, RGB5_A1, DEPTH_COMPONENT16
  [0x8051, 4], [0x8c41, 4], [0x8f96, 4], [0x8d7d, 4], [0x8d8f, 4], // RGB8, SRGB8, RGB8_SNORM, RGB8UI, RGB8I
  [0x8058, 4], [0x8c43, 4], [0x8f97, 4], [0x8d7c, 4], [0x8d8e, 4], // RGBA8, SRGB8_ALPHA8, RGBA8_SNORM, RGBA8UI, RGBA8I
  [0x8059, 4], [0x906f, 4], [0x8c3a, 4], [0x8c3d, 4], // RGB10_A2, RGB10_A2UI, R11F_G11F_B10F, RGB9_E5
  [0x822f, 4], [0x823a, 4], [0x8239, 4], // RG16F, RG16UI, RG16I
  [0x822e, 4], [0x8236, 4], [0x8235, 4], // R32F, R32UI, R32I
  [0x81a6, 4], [0x8cac, 4], [0x88f0, 4], [0x84f9, 4], // DEPTH_COMPONENT24, DEPTH_COMPONENT32F, DEPTH24_STENCIL8, DEPTH_STENCIL
  [0x881b, 8], [0x8d77, 8], [0x8d89, 8], [0x881a, 8], [0x8d76, 8], [0x8d88, 8], // RGB16F/UI/I, RGBA16F/UI/I
  [0x8230, 8], [0x823c, 8], [0x823b, 8], [0x8cad, 8], // RG32F, RG32UI, RG32I, DEPTH32F_STENCIL8
  [0x8815, 16], [0x8d71, 16], [0x8d83, 16], [0x8814, 16], [0x8d70, 16], [0x8d82, 16], // RGB32F/UI/I, RGBA32F/UI/I
  [0x8d48, 1], // STENCIL_INDEX8
  [0x1903, 1], [0x1909, 1], [0x1906, 1], [0x190a, 2], [0x8227, 2], [0x1907, 4], [0x1908, 4], // unsized, with bytes
  [0x1902, 4], // DEPTH_COMPONENT
]);

/** Bytes per block of 4 × 4 texels. ASTC with other block sizes is worked out from its number. */
const BLOCK = new Map<number, number>([
  [0x83f0, 8], [0x83f1, 8], [0x83f2, 16], [0x83f3, 16], // S3TC
  [0x8c4c, 8], [0x8c4d, 8], [0x8c4e, 16], [0x8c4f, 16], // S3TC in sRGB
  [0x8dbb, 8], [0x8dbc, 8], [0x8dbd, 16], [0x8dbe, 16], // RGTC
  [0x8e8c, 16], [0x8e8d, 16], [0x8e8e, 16], [0x8e8f, 16], // BPTC
  [0x9270, 8], [0x9271, 8], [0x9272, 16], [0x9273, 16], // EAC
  [0x9274, 8], [0x9275, 8], [0x9276, 8], [0x9277, 8], [0x9278, 16], [0x9279, 16], // ETC2
]);

const ASTC_SIZES = [
  [4, 4], [5, 4], [5, 5], [6, 5], [6, 6], [8, 5], [8, 6], [8, 8], [10, 5], [10, 6], [10, 8], [10, 10], [12, 10], [12, 12],
] as const;

/** Bytes of one image. An unknown format is an error, because a guess would look like a measurement. */
export function imageBytes(format: number, width: number, height: number, depth = 1): number {
  const texel = TEXEL.get(format);
  if (texel !== undefined) return width * height * depth * texel;
  const block = BLOCK.get(format);
  if (block !== undefined) return Math.ceil(width / 4) * Math.ceil(height / 4) * depth * block;
  const astc = ASTC_SIZES[format - 0x93b0] ?? ASTC_SIZES[format - 0x93d0];
  if (astc !== undefined) return Math.ceil(width / astc[0]) * Math.ceil(height / astc[1]) * depth * 16;
  throw new Error(`Texture memory: format 0x${format.toString(16)} is missing in src/test/texmem.ts`);
}

const isCubeFace = (target: number) => target >= CUBE_FACE_FIRST && target <= CUBE_FACE_LAST;

interface Image { format: number; width: number; height: number; depth: number }

/** One texture: every image it holds, by face and level. */
interface Entry { images: Map<string, Image>; is3d: boolean; fixed: boolean; target: boolean }

export class TextureLedger {
  readonly #textures = new Map<object, Entry>();
  readonly #buffers = new Map<object, number>();

  #entry(texture: object): Entry {
    let entry = this.#textures.get(texture);
    if (entry === undefined) {
      entry = { images: new Map(), is3d: false, fixed: false, target: false };
      this.#textures.set(texture, entry);
    }
    return entry;
  }

  /** A whole texture at once, as `texStorage2D` and `texStorage3D` make it. */
  storage(texture: object, levels: number, image: Image, options: { faces?: number; is3d?: boolean } = {}): void {
    const entry = this.#entry(texture);
    entry.images.clear();
    entry.is3d = options.is3d === true;
    entry.fixed = true;
    for (let face = 0; face < (options.faces ?? 1); face++) {
      this.#levels(entry, face, levels, image);
    }
  }

  /** A single level of a single face, as `texImage2D` and `texImage3D` make it. */
  image(texture: object, face: number, level: number, image: Image, is3d = false): void {
    const entry = this.#entry(texture);
    entry.is3d = is3d;
    entry.images.set(`${face}/${level}`, image);
  }

  /** `generateMipmap` allocates every smaller level, unless the storage was fixed from the start. */
  mipmaps(texture: object): void {
    const entry = this.#entry(texture);
    if (entry.fixed) return;
    for (let face = 0; face < 6; face++) {
      const base = entry.images.get(`${face}/0`);
      if (base === undefined) continue;
      const largest = Math.max(base.width, base.height, entry.is3d ? base.depth : 1);
      this.#levels(entry, face, Math.floor(Math.log2(largest)) + 1, base);
    }
  }

  #levels(entry: Entry, face: number, count: number, base: Image): void {
    const half = (size: number, level: number) => Math.max(1, size >> level);
    for (let level = 0; level < count; level++) {
      entry.images.set(`${face}/${level}`, {
        format: base.format,
        width: half(base.width, level),
        height: half(base.height, level),
        // The layers of an array stay, the slices of a volume halve.
        depth: entry.is3d ? half(base.depth, level) : base.depth,
      });
    }
  }

  /** Marks a texture as something that is drawn into. */
  target(texture: object): void {
    this.#entry(texture).target = true;
  }

  buffer(buffer: object, format: number, width: number, height: number, samples = 1): void {
    this.#buffers.set(buffer, imageBytes(format, width, height) * Math.max(1, samples));
  }

  forget(thing: object): void {
    this.#textures.delete(thing);
    this.#buffers.delete(thing);
  }

  /** All in bytes. `targets` is a part of `textures`; `buffers` comes on top. */
  total(): { textures: number; targets: number; buffers: number } {
    let textures = 0;
    let targets = 0;
    for (const { images, target } of this.#textures.values()) {
      let bytes = 0;
      for (const { format, width, height, depth } of images.values()) bytes += imageBytes(format, width, height, depth);
      textures += bytes;
      if (target) targets += bytes;
    }
    let buffers = 0;
    for (const bytes of this.#buffers.values()) buffers += bytes;
    return { textures, targets, buffers };
  }
}

type Gl = WebGL2RenderingContext;

/** The texture a call on `target` works on. Asked for, not tracked, so nothing can get out of step. */
function boundTexture(gl: Gl, target: number): WebGLTexture | null {
  const name = target === gl.TEXTURE_2D ? gl.TEXTURE_BINDING_2D
    : target === gl.TEXTURE_2D_ARRAY ? gl.TEXTURE_BINDING_2D_ARRAY
    : target === gl.TEXTURE_3D ? gl.TEXTURE_BINDING_3D
    : gl.TEXTURE_BINDING_CUBE_MAP;
  return gl.getParameter(name) as WebGLTexture | null;
}

/** The sized format behind the old way of giving a format and a type separately. */
function sized(gl: Gl, internal: number, type: number): number {
  const unsized = internal === gl.RGBA || internal === gl.RGB;
  if (unsized && type === gl.HALF_FLOAT) return gl.RGBA16F;
  if (unsized && type === gl.FLOAT) return gl.RGBA32F;
  if (unsized && type !== gl.UNSIGNED_BYTE) return gl.RGB565; // The packed types all take two bytes.
  return internal;
}

/**
 * Keeps `ledger` up to date with every WebGL 2 context made from now on. It changes the prototype,
 * so it has to run before the first renderer, and it runs only in test mode.
 */
export function watchTextures(ledger: TextureLedger, proto: Gl = WebGL2RenderingContext.prototype): void {
  const methods = proto as unknown as Record<string, (...args: unknown[]) => unknown>;
  const after = (name: string, note: (gl: Gl, args: number[], raw: unknown[]) => void) => {
    const original = methods[name];
    if (original === undefined) throw new Error(`WebGL 2 has no ${name}`);
    methods[name] = function (this: Gl, ...args: unknown[]) {
      const result = original.apply(this, args);
      note(this, args as number[], args);
      return result;
    };
  };
  const onBound = (gl: Gl, target: number, note: (texture: object) => void) => {
    const texture = boundTexture(gl, target);
    if (texture !== null) note(texture);
  };
  const face = (target: number) => (isCubeFace(target) ? target - CUBE_FACE_FIRST : 0);

  after('texStorage2D', (gl, [target = 0, levels = 1, format = 0, width = 0, height = 0]) => {
    const faces = target === gl.TEXTURE_CUBE_MAP ? 6 : 1;
    onBound(gl, target, (t) => ledger.storage(t, levels, { format, width, height, depth: 1 }, { faces }));
  });
  after('texStorage3D', (gl, [target = 0, levels = 1, format = 0, width = 0, height = 0, depth = 1]) => {
    onBound(gl, target, (t) => ledger.storage(t, levels, { format, width, height, depth }, { is3d: target === TEXTURE_3D }));
  });
  after('texImage2D', (gl, args, raw) => {
    const [target = 0, level = 0, internal = 0] = args;
    // The short form takes its size from a picture, a canvas or a video.
    const picture = raw.length === 6 ? (raw[5] as { width: number; height: number; videoWidth?: number; videoHeight?: number }) : null;
    const width = picture ? (picture.videoWidth ?? picture.width) : args[3] ?? 0;
    const height = picture ? (picture.videoHeight ?? picture.height) : args[4] ?? 0;
    const type = (picture ? args[4] : args[7]) ?? 0;
    onBound(gl, target, (t) => ledger.image(t, face(target), level, { format: sized(gl, internal, type), width, height, depth: 1 }));
  });
  after('texImage3D', (gl, [target = 0, level = 0, internal = 0, width = 0, height = 0, depth = 1, , , type = 0]) => {
    const image = { format: sized(gl, internal, type), width, height, depth };
    onBound(gl, target, (t) => ledger.image(t, 0, level, image, target === TEXTURE_3D));
  });
  after('compressedTexImage2D', (gl, [target = 0, level = 0, format = 0, width = 0, height = 0]) => {
    onBound(gl, target, (t) => ledger.image(t, face(target), level, { format, width, height, depth: 1 }));
  });
  after('compressedTexImage3D', (gl, [target = 0, level = 0, format = 0, width = 0, height = 0, depth = 1]) => {
    onBound(gl, target, (t) => ledger.image(t, 0, level, { format, width, height, depth }, target === TEXTURE_3D));
  });
  after('copyTexImage2D', (gl, [target = 0, level = 0, format = 0, , , width = 0, height = 0]) => {
    onBound(gl, target, (t) => ledger.image(t, face(target), level, { format, width, height, depth: 1 }));
  });
  after('generateMipmap', (gl, [target = 0]) => onBound(gl, target, (t) => ledger.mipmaps(t)));
  after('framebufferTexture2D', (_gl, _args, raw) => {
    if (raw[3]) ledger.target(raw[3]);
  });
  after('framebufferTextureLayer', (_gl, _args, raw) => {
    if (raw[2]) ledger.target(raw[2]);
  });
  const buffer = (gl: Gl, format: number, width: number, height: number, samples: number) => {
    const bound = gl.getParameter(gl.RENDERBUFFER_BINDING) as WebGLRenderbuffer | null;
    if (bound !== null) ledger.buffer(bound, format, width, height, samples);
  };
  after('renderbufferStorage', (gl, [, format = 0, width = 0, height = 0]) => buffer(gl, format, width, height, 1));
  after('renderbufferStorageMultisample', (gl, [, samples = 1, format = 0, width = 0, height = 0]) => {
    buffer(gl, format, width, height, samples);
  });
  for (const name of ['deleteTexture', 'deleteRenderbuffer']) {
    after(name, (_gl, _args, raw) => {
      if (raw[0]) ledger.forget(raw[0]);
    });
  }
}
