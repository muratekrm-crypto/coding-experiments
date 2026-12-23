/**
 * The socket for light that comes from everywhere: a box of cells, each with the light from all directions, sampled by
 * every pixel of the world. Until somebody sets one, plainlight.ts gives a simple one.
 */
import { Data3DTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat } from 'three';
import type { WorldUniforms } from './material/materials';

type Triple = readonly [x: number, y: number, z: number];

export interface LightVolume {
  /** Lower corner and size of the box, in metres. */
  min: Triple;
  size: Triple;
  /** Number of cells each way. A cell's light belongs to its middle. */
  cells: Triple;
  /**
   * One list per colour, four half floats (DataUtils.toHalfFloat) per cell, x fastest, then y, then z. A white surface
   * facing n sends back  c[0] * n.x + c[1] * n.y + c[2] * n.z + c[3].
   */
  red: Uint16Array;
  green: Uint16Array;
  blue: Uint16Array;
}

export interface VolumeSocket {
  /**
   * Shows this volume from the next picture on. Its lists may be changed later: then call touch(). From the first call
   * on the simple light of plainlight.ts is no longer worked out.
   */
  set(volume: LightVolume): void;
  touch(): void;
  /** What a white surface sends back at this place, averaged over all directions: red, green, blue. */
  brightnessAt(x: number, y: number, z: number): [number, number, number];
  readonly current: LightVolume | null;
}

/** The side of the socket that src/render keeps for itself. */
export interface ShownVolume extends VolumeSocket {
  /** Like set(), for the simple light. */
  show(volume: LightVolume): void;
  /** The same as brightnessAt() in one number, as bright as it looks. For every picture, so it makes nothing new. */
  luminanceAt(x: number, y: number, z: number): number;
  /** Nobody has set a better one yet. */
  readonly isPlain: boolean;
  dispose(): void;
}

export function createVolumeSocket(uniforms: WorldUniforms): ShownVolume {
  const { uVolumeRed, uVolumeGreen, uVolumeBlue, uVolumeMin, uVolumeScale } = uniforms;
  const slots = [uVolumeRed, uVolumeGreen, uVolumeBlue];
  let current: LightVolume | null = null;
  let isPlain = true;

  function touch(): void {
    for (const { value } of slots) if (value) value.needsUpdate = true;
  }

  function show(volume: LightVolume): void {
    const { cells, min, size, red, green, blue } = volume;
    const isSameShape = current?.cells.every((count, i) => count === cells[i]) ?? false;
    [red, green, blue].forEach((data, i) => {
      const slot = slots[i] as (typeof slots)[number];
      if (isSameShape && slot.value) {
        slot.value.image.data = data;
        return;
      }
      slot.value?.dispose();
      const texture = new Data3DTexture(data, ...cells);
      texture.name = `light ${['red', 'green', 'blue'][i]}`;
      texture.format = RGBAFormat;
      texture.type = HalfFloatType;
      texture.minFilter = LinearFilter;
      texture.magFilter = LinearFilter;
      slot.value = texture;
    });
    uVolumeMin.value.set(...min);
    uVolumeScale.value.set(1 / size[0], 1 / size[1], 1 / size[2]);
    current = volume;
    touch();
  }

  /** The cell of this place or the nearest one, along one axis. */
  function cellAt({ cells, min, size }: LightVolume, axis: 0 | 1 | 2, place: number): number {
    return Math.min(cells[axis] - 1, Math.max(0, Math.floor(((place - min[axis]) / size[axis]) * cells[axis])));
  }

  /** Where the mean of all directions stands in the lists. */
  function meanAt(volume: LightVolume, x: number, y: number, z: number): number {
    const { cells } = volume;
    return ((cellAt(volume, 2, z) * cells[1] + cellAt(volume, 1, y)) * cells[0] + cellAt(volume, 0, x)) * 4 + 3;
  }

  const read = (list: Uint16Array, at: number) => DataUtils.fromHalfFloat(list[at] as number);

  return {
    show,
    set(volume) {
      isPlain = false;
      show(volume);
    },
    get isPlain() {
      return isPlain;
    },
    touch,
    brightnessAt(x, y, z) {
      if (!current) return [0, 0, 0];
      const at = meanAt(current, x, y, z);
      return [read(current.red, at), read(current.green, at), read(current.blue, at)];
    },
    luminanceAt(x, y, z) {
      if (!current) return 0;
      const at = meanAt(current, x, y, z);
      return 0.2126 * read(current.red, at) + 0.7152 * read(current.green, at) + 0.0722 * read(current.blue, at);
    },
    get current() {
      return current;
    },
    dispose() {
      for (const slot of slots) slot.value?.dispose();
    },
  };
}
