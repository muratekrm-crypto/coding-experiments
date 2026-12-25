/**
 * The pictures of all packages and cartons one can see, as layers of one texture. They are fetched when the first package
 * of their kind is shown, in that order. Until a picture has arrived, its package shows bare paper, and a carton bare
 * card. So there is never a black label, and never a wrong one.
 */
import type { DataArrayTexture, IUniform, WebGLRenderer } from 'three';
import { palette } from '../../data/index';
import type { ProductId } from '../../data/types';
import { CARD } from '../../label/carton';
import { CELL } from '../../label/library';
import { createLayers } from './layers';
import { loadLetters } from './letters';
import { UPRIGHT } from './upright';

/** What the sheets hold: docs/architecture.md 7.4. */
interface Index {
  labels: Part;
  cartons: Part;
}
interface Part {
  sheets: string[];
  places: Record<ProductId, [sheet: number, cell: number]>;
}
export type Print = 'label' | 'carton';

/** The first layers: what is not printed yet. */
const BARE: Readonly<Record<Print, number>> = { label: 0, carton: 1 };

const PER_LINE = 4;
const FIRST_ROOM = 16;

export interface Labels {
  /** For the uniforms of every material that prints. */
  readonly uniform: IUniform<DataArrayTexture>;
  /** Where the picture of a product lies, or something bare as long as it is not there. Asking for it fetches it. */
  layerOf(what: Print, product: ProductId): number;
  /** Whether somebody has drawn one for it. */
  isDrawn(product: ProductId): boolean;
  /** Card without print. */
  readonly bareCarton: number;
  /** Grows whenever layers have arrived. */
  readonly version: number;
  /** Products asked for that have no picture of their own, only a plain one. */
  readonly missing: ReadonlySet<ProductId>;
  /** False while something that was asked for is on its way. */
  readonly isSettled: boolean;
  /** Resolves when everything that was asked for up to now is there. */
  settled(): Promise<void>;
  dispose(): void;
}

export interface LabelOptions {
  renderer: WebGLRenderer;
  onError(error: unknown): void;
}

export async function createLabels({ renderer, onError }: LabelOptions): Promise<Labels> {
  const base = `${import.meta.env.BASE_URL}labels/`;
  const index = (await (await fetch(`${base}index.json`)).json()) as Index;
  /** Files stay packed in memory: unpacked, a sheet takes 16 MB. */
  const files = new Map<string, Promise<Blob>>();
  const layers = new Map<string, number>();
  const arrived = new Set<string>();
  const missing = new Set<ProductId>();
  let waiting: { key: string; what: Print; product: ProductId }[] = [];
  /** The work that goes on right now. */
  const busy: { with: Promise<void> | null } = { with: null };
  let version = 0;
  const life = { isOver: false };
  const sheet = createLayers({ renderer, name: 'labels', ...CELL, room: FIRST_ROOM, onLost: restore });

  function putBare(): void {
    for (const [ink, layer] of [['paper', BARE.label], [CARD, BARE.carton]] as const) {
      const pen = new OffscreenCanvas(CELL.width, CELL.height).getContext('2d') as OffscreenCanvasRenderingContext2D;
      pen.fillStyle = palette[ink];
      pen.fillRect(0, 0, CELL.width, CELL.height);
      sheet.put(pen.canvas, layer);
    }
  }

  async function fetchPictures(wanted: typeof waiting): Promise<ImageBitmap[]> {
    const sheets = new Map<string, Promise<ImageBitmap>>();
    const pictures = await Promise.all(wanted.map(async ({ what, product }) => {
      const { sheets: names, places } = index[what === 'label' ? 'labels' : 'cartons'];
      const place = places[product];
      if (!place) {
        if (what === 'label') missing.add(product);
        const [{ printPlain, printPlainCarton }] = await Promise.all([import('./plain'), loadLetters()]);
        return createImageBitmap(what === 'label' ? printPlain(product) : printPlainCarton(product), UPRIGHT);
      }
      const [file, cell] = place;
      const name = names[file] as string;
      let opened = sheets.get(name);
      if (!opened) {
        const packed = files.get(name) ?? fetch(`${base}${name}`).then((answer) => {
          if (!answer.ok) throw new Error(`${name} cannot be loaded (${answer.status})`);
          return answer.blob();
        });
        files.set(name, packed);
        sheets.set(name, (opened = packed.then((blob) => createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))));
      }
      return createImageBitmap(await opened, (cell % PER_LINE) * CELL.width, Math.floor(cell / PER_LINE) * CELL.height, CELL.width, CELL.height, UPRIGHT);
    }));
    for (const opened of sheets.values()) (await opened).close();
    return pictures;
  }

  /** Those from a sheet come together, plain ones a few at a time, because each of them has to be printed first. */
  function next(): typeof waiting {
    const isPrinted = ({ what, product }: (typeof waiting)[number]) => product in index[what === 'label' ? 'labels' : 'cartons'].places;
    const ready = waiting.filter(isPrinted);
    const batch = ready.length > 0 ? ready : waiting.slice(0, 4);
    waiting = waiting.filter((one) => !batch.includes(one));
    return batch;
  }

  async function work(): Promise<void> {
    while (waiting.length > 0 && !life.isOver) {
      const batch = next();
      const pictures = await fetchPictures(batch);
      if (life.isOver) return;
      const layerFor = ({ key }: (typeof batch)[number]) => layers.get(key) as number;
      // The highest first, so that the texture grows once.
      const order = batch.map((one, i) => ({ layer: layerFor(one), picture: pictures[i] as ImageBitmap })).toSorted((a, b) => b.layer - a.layer);
      order.forEach(({ layer, picture }, i) => sheet.put(picture, layer, i === order.length - 1));
      for (const { key } of batch) arrived.add(key);
      version++;
    }
  }

  function start(): void {
    busy.with ??= Promise.resolve().then(work).catch(onError).finally(() => {
      busy.with = null;
      if (waiting.length > 0 && !life.isOver) start();
    });
  }

  putBare();

  /** After a lost context the room is there again, but empty. */
  function restore(): void {
    waiting = [...layers.keys()].map((key) => {
      const [what, product] = key.split(':') as [Print, ProductId];
      return { key, what, product };
    });
    arrived.clear();
    version++;
    putBare();
    busy.with = (busy.with ?? Promise.resolve()).then(work).catch(onError).finally(() => (busy.with = null));
  }

  return {
    uniform: sheet.uniform, missing,
    isDrawn: (product) => product in index.labels.places,
    bareCarton: BARE.carton,
    layerOf(what, product) {
      const key = `${what}:${product}`;
      let layer = layers.get(key);
      if (layer === undefined) {
        layers.set(key, (layer = layers.size + 2));
        waiting.push({ key, what, product });
        start();
      }
      return arrived.has(key) ? layer : BARE[what];
    },
    get version() {
      return version;
    },
    get isSettled() {
      return busy.with === null;
    },
    async settled() {
      while (busy.with) await busy.with;
    },
    dispose() {
      life.isOver = true;
      sheet.dispose();
    },
  };
}
