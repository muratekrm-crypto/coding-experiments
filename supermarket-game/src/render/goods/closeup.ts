/**
 * Labels at double resolution for what one holds in the hand or stands right in front of: a small second texture, whose
 * layers go round. The label engine fills it while the game runs, in a worker, before anybody is close enough to see the
 * change. Nothing depends on it: until a picture is there, and wherever none can be made, the usual one is shown.
 */
import type { DataArrayTexture, IUniform, WebGLRenderer } from 'three';
import type { ProductId } from '../../data/types';
import type { Answer, Wish } from './closeprint';
import { createLayers, type Layers } from './layers';

/** As in closeprint.ts, which must not be loaded here: it brings the whole label engine. */
const SIZE = { width: 1024, height: 512 };
/** Each takes 2.8 MB: docs/architecture.md 7.7. */
export const ROOM = 8;

export interface Closeups {
  /** For a material of its own: `uLabels`. Null as long as nothing has been printed. */
  readonly uniform: IUniform<DataArrayTexture> | null;
  /** Where a product lies, or −1. */
  layerOf(product: ProductId): number;
  /** Those near enough, the nearest first. The rest may lose their places. */
  want(products: readonly ProductId[]): void;
  /** Resolves when everything that was wanted last is there. */
  settled(): Promise<void>;
  dispose(): void;
}

export interface CloseupOptions {
  renderer: WebGLRenderer;
  hasOwnLabel(product: ProductId): boolean;
  onError(error: unknown): void;
}

export function createCloseups({ renderer, hasOwnLabel, onError }: CloseupOptions): Closeups {
  /** What lies on each layer. */
  const places: (ProductId | null)[] = Array.from({ length: ROOM }, () => null);
  /** Those the engine could not print. */
  const hopeless = new Set<ProductId>();
  let layers: Layers | null = null;
  let worker: Worker | null = null;
  let isBroken = false;
  let wanted: readonly ProductId[] = [];
  let printing: ProductId | null = null;
  let waiting: (() => void)[] = [];

  const lacks = () => (isBroken ? undefined : wanted.find((product) => !places.includes(product) && !hopeless.has(product)));

  function next(): void {
    if (printing) return;
    const product = lacks();
    if (!product) {
      for (const done of waiting) done();
      waiting = [];
      return;
    }
    printing = product;
    worker ??= open();
    worker.postMessage({ product, page: document.baseURI, isPlain: !hasOwnLabel(product) } satisfies Wish, {});
  }

  function open(): Worker {
    const made = new Worker(new URL('./closeprint.ts', import.meta.url), { type: 'module', name: 'labels' });
    made.addEventListener('message', ({ data }: MessageEvent<Answer>) => take(data));
    made.addEventListener('error', ({ message }) => {
      onError(new Error(message || 'The worker for close labels did not start'));
      isBroken = true;
      printing = null;
      next();
    });
    return made;
  }

  function take({ product, picture, mistake }: Answer): void {
    printing = null;
    if (picture) {
      const free = places.indexOf(null);
      const layer = free >= 0 ? free : places.findIndex((one) => one !== null && !wanted.includes(one));
      if (layer >= 0 && wanted.includes(product)) {
        layers ??= createLayers({ renderer, name: 'close labels', ...SIZE, room: ROOM, onLost: () => places.fill(null) });
        layers.put(picture, layer);
        places[layer] = product;
      } else picture.close();
    } else {
      hopeless.add(product);
      onError(new Error(`No close label for ${product}: ${mistake}`));
    }
    next();
  }

  return {
    get uniform() {
      return layers?.uniform ?? null;
    },
    layerOf: (product) => places.indexOf(product),
    want(products) {
      wanted = products.length > ROOM ? products.slice(0, ROOM) : products;
      next();
    },
    async settled() {
      if (printing || lacks()) await new Promise<void>((done) => waiting.push(done));
    },
    dispose() {
      worker?.terminate();
      layers?.dispose();
    },
  };
}
