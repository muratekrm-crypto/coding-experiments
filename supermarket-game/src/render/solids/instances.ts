/**
 * What is different about every single thing in a batch, as rows of a texture: its place (three texels), its inks
 * (one) and its look (one). The vertex shader finds the row by the number of the thing.
 */
import { DataTexture, FloatType, NearestFilter, RGBAFormat, type Matrix4 } from 'three';

const TEXELS = 5;
const PER_ROW = 64;
const NUMBERS = TEXELS * 4;

export interface Instances {
  /** A free number. Its row holds what the last one with this number left, so set everything. */
  take(): number;
  give(id: number): void;
  /** Numbers in use are smaller than this. */
  readonly end: number;
  setPlace(id: number, matrix: Matrix4): void;
  /** Colours of slots 1 to 3 as numbers of inks, −1 for the material's own; a material whose pattern covers slot 1, or 0. */
  setInks(id: number, first: number, second: number, third: number, pattern: number): void;
  setLook(id: number, highlight: number, glow: number, openness: number, layer: number): void;
  /** Another object after it had to grow, so always read it from here. */
  readonly texture: DataTexture;
  dispose(): void;
}

export function createInstances(name: string): Instances {
  let rows = 4;
  let data = new Float32Array(rows * PER_ROW * NUMBERS);
  /** Nothing of the texture is on the graphics card yet, so sending parts would not do. */
  let isNew = true;
  let texture = createTexture();
  const free: number[] = [];
  let end = 0;

  function createTexture(): DataTexture {
    const made = new DataTexture(data, PER_ROW * TEXELS, rows, RGBAFormat, FloatType);
    made.name = name;
    made.minFilter = NearestFilter;
    made.magFilter = NearestFilter;
    made.needsUpdate = true;
    isNew = true;
    made.onUpdate = () => (isNew = false);
    return made;
  }

  function grow(): void {
    rows *= 2;
    const more = new Float32Array(rows * PER_ROW * NUMBERS);
    more.set(data);
    data = more;
    texture.dispose();
    texture = createTexture();
  }

  /** Only what has changed is sent to the graphics card. */
  function touch(id: number, texel: number, count: number): void {
    if (!isNew) texture.addUpdateRange(id * NUMBERS + texel * 4, count * 4);
    texture.needsUpdate = true;
  }

  return {
    take() {
      const id = free.pop() ?? end++;
      if (id >= rows * PER_ROW) grow();
      return id;
    },
    give(id) {
      free.push(id);
    },
    get end() {
      return end;
    },
    setPlace(id, { elements: m }) {
      const at = id * NUMBERS;
      for (let row = 0; row < 3; row++) for (let column = 0; column < 4; column++) data[at + row * 4 + column] = m[column * 4 + row] as number;
      touch(id, 0, 3);
    },
    setInks(id, first, second, third, pattern) {
      const at = id * NUMBERS + 12;
      data[at] = first;
      data[at + 1] = second;
      data[at + 2] = third;
      data[at + 3] = pattern;
      touch(id, 3, 1);
    },
    setLook(id, highlight, glow, openness, layer) {
      const at = id * NUMBERS + 16;
      data[at] = highlight;
      data[at + 1] = glow;
      data[at + 2] = openness;
      data[at + 3] = layer;
      touch(id, 4, 1);
    },
    get texture() {
      return texture;
    },
    dispose() {
      texture.dispose();
    },
  };
}
