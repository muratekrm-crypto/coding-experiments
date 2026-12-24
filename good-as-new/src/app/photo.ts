/**
 * A photo for the folder a game is kept in: a frame that has just been drawn, small enough to lie
 * in a save. It is taken where a few milliseconds don't matter: soon after a game begins, whenever
 * somebody pauses, and now and then when something has been finished.
 *
 *     photo.want(2.5);                       // somebody wants one, in so many seconds
 *     photo.frame(dt, canvas);               // right after drawing: a moment later the canvas is empty
 *     photo.developed = () => …;             // there is a new one
 *     new Saves({ …, picture: () => photo.last });
 */
import { isPicture } from './storage.ts';

/** Points. The paper in the drawer is half as wide on most screens. */
const [WIDTH, HEIGHT] = [384, 216];
/** How much of it is kept. If the first is too large for a save the second is taken. */
const KEEPS = [0.72, 0.4] as const;
/** Seconds after which a photo is an old one. */
export const OLD = 180;

export class Photo {
  /** The last one as a data address, or null as long as there is none. */
  last: string | null = null;
  /** Called whenever there is a new one. */
  developed: () => void = () => {};
  readonly #make: () => HTMLCanvasElement;
  #small: HTMLCanvasElement | null = null;
  /** Seconds until one is taken. */
  #left = Infinity;
  #age = Infinity;
  /** Counts the games, so that no photo of the one before comes in late. */
  #game = 0;
  #waits: (() => void)[] = [];

  constructor(make = () => document.createElement('canvas')) {
    this.#make = make;
  }

  /** Another game: what there is shows the wrong one. */
  forget(): void {
    this.last = null;
    this.#left = this.#age = Infinity;
    this.#game++;
  }

  want(after = 0): void {
    this.#left = Math.min(this.#left, after);
  }

  /** One at once, for somebody who waits. Not for ever: a folder without a photo is still a folder. */
  now(most = 600): Promise<void> {
    this.want();
    return new Promise((done) => {
      this.#waits.push(done);
      setTimeout(done, most);
    });
  }

  /** Something has been finished. That is worth a new one if the last is old. */
  done(): void {
    if (this.#age > OLD) this.want();
  }

  /** Whether the next frame is one that will be kept. */
  due(dt: number): boolean {
    return this.#left <= dt;
  }

  /** Null when nothing has been drawn this time. */
  frame(dt: number, canvas: HTMLCanvasElement | null): void {
    this.#age += dt;
    this.#left -= dt;
    if (this.#left > 0 || canvas === null || canvas.width === 0) return;
    this.#left = Infinity;
    this.#age = 0;
    try {
      const small = this.#small ??= Object.assign(this.#make(), { width: WIDTH, height: HEIGHT });
      const g = small.getContext('2d', { alpha: false });
      if (g === null) return;
      // The middle of it, in the shape of the paper.
      const share = Math.min(canvas.width / WIDTH, canvas.height / HEIGHT);
      const [w, h] = [WIDTH * share, HEIGHT * share];
      g.imageSmoothingQuality = 'high';
      g.drawImage(canvas, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h, 0, 0, WIDTH, HEIGHT);
      this.#develop(small, this.#game, 0);
    } catch {
      // A folder without a photo is still a folder.
    }
  }

  #develop(small: HTMLCanvasElement, game: number, attempt: number): void {
    small.toBlob((blob) => {
      if (blob === null) return;
      void address(blob).then((picture) => {
        if (game !== this.#game) return;
        if (isPicture(picture)) {
          this.last = picture;
          this.developed();
          for (const done of this.#waits.splice(0)) done();
        } else if (attempt + 1 < KEEPS.length) this.#develop(small, game, attempt + 1);
      }, () => {});
    }, 'image/webp', KEEPS[attempt]);
  }
}

async function address(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = '';
  for (let i = 0; i < bytes.length; i += 4096) text += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return `data:${blob.type};base64,${btoa(text)}`;
}
