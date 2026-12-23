/** The fast part, kernel/kernel.c, with its memory. */
import { binary } from './kernel/binary';

interface Exports {
  memory: WebAssembly.Memory;
  house(...values: number[]): void;
  clear(): void;
  ceiling(red: number, green: number, blue: number): void;
  passage(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number, out: number): number;
  sun(x: number, y: number, z: number, red: number, green: number, blue: number, points: number): void;
  lamp(x: number, y: number, z: number, red: number, green: number, blue: number, reach: number, above: number, places: number, out: number): void;
  keep(red: number, green: number, blue: number, sum: number): void;
  turn(share: number): void;
  way(number: number, x: number, y: number, z: number, weight: number, red: number, green: number, blue: number): void;
  sweep(corner: number, isSky: number): void;
}

export interface Kernel {
  readonly call: Exports;
  /**
   * Room for lists of these lengths in bytes, in one piece; whatever was there before is gone. Returns where each begins.
   * Afterwards the memory may be another one: ask for views again.
   */
  take(...bytes: number[]): number[];
  floats(at: number, count: number): Float32Array;
  bytes(at: number, count: number): Uint8Array;
}

/** Directions that sweep() works out together. */
export const WAYS = 6;
const PAGE = 65536;

export function createKernel(): Kernel {
  const code = Uint8Array.from(atob(binary), (letter) => letter.charCodeAt(0));
  const call = new WebAssembly.Instance(new WebAssembly.Module(code)).exports as unknown as Exports;
  const { memory } = call;
  const base = memory.buffer.byteLength;
  return {
    call,
    take(...bytes) {
      let end = base;
      const places = bytes.map((size) => {
        const at = end;
        end += Math.ceil(size / 16) * 16;
        return at;
      });
      const missing = Math.ceil((end - memory.buffer.byteLength) / PAGE);
      if (missing > 0) memory.grow(missing);
      return places;
    },
    floats: (at, count) => new Float32Array(memory.buffer, at, count),
    bytes: (at, count) => new Uint8Array(memory.buffer, at, count),
  };
}
