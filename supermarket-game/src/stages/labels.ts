/**
 * Labels for review: `?stage=labels`. Arrow keys go from product to product, and one key shows each view:
 * L one label with its package and its rows, S all products on shelves, D the drawings, C the cartons, P the plain labels
 * of those that nobody has drawn yet.
 * Scripts: `__sc.labels.show('label', 'osk_garden_peas')`.
 */
import type { Stage } from '../app';
import { packages, palette, products } from '../data';
import type { ProductId } from '../data/types';
import { areaOf } from '../label/area';
import { inspect } from '../label/inspect';
import { labelled, loadDesign, printLabel } from '../label/library';
import { drawCartons } from '../label/review/cartons';
import { drawAll } from '../label/review/drawings';
import { drawShelf, sizeOfShelf, type Shelf } from '../label/review/shelf';
import { drawUnit, pixelsPerMetre, sheetOf } from '../label/review/unit';
import { printPlain } from '../render/goods/plain';
import { loadLetters } from '../render/goods/letters';
import { drawSheets, type Sheets } from '../label/sheets';

const VIEWS = { l: 'label', s: 'shelf', d: 'drawings', c: 'cartons', p: 'plain' } as const;
type View = (typeof VIEWS)[keyof typeof VIEWS] | 'crop';

declare module '../test/api' {
  interface TestApi {
    labels: {
      /** All products that have one. */
      list(): ProductId[];
      show(view: View, product?: ProductId, distance?: number): Promise<void>;
      /** What is wrong with them, or with those named, see src/label/inspect.ts. */
      problems(products?: readonly ProductId[]): Promise<string[]>;
      /** For art/labels/build.mjs. */
      sheets(): Promise<Sheets>;
    };
  }
}

let ids: ProductId[] = [];
let view: View = 'label';
let product: ProductId = '';
let distance = 2;
let root: HTMLElement;

const PAPER_EDGE = 24;

async function labelsAt(width: number, wanted: readonly ProductId[]): Promise<Map<ProductId, HTMLCanvasElement>> {
  const prints = new Map<ProductId, HTMLCanvasElement>();
  for (const id of wanted) prints.set(id, printLabel(await loadDesign(id), { width, height: width / 2 }).canvas);
  return prints;
}

function page(ground: string): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const [canvas, ctx] = sheetOf(window.innerWidth, window.innerHeight);
  canvas.style.display = 'block';
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  return [canvas, ctx];
}

/** The label laid flat with marks at the edges of its front, the package beside it, and eight in a row, near and at 2 and 4 m. */
async function drawLabel(id: ProductId): Promise<HTMLCanvasElement> {
  const [canvas, ctx] = page(palette.sand);
  const shape = packages.get(products.get(id).package);
  const area = areaOf(shape.id);
  const large = (await labelsAt(1024, [id])).get(id) as HTMLCanvasElement;
  const labels = await labelsAt(512, [id]);

  const wide = canvas.width * 0.64;
  const scale = Math.min(wide / area.w, (canvas.height * 0.5) / area.h);
  const [w, h] = [area.w * scale, area.h * scale];
  ctx.drawImage(large, PAPER_EDGE, PAPER_EDGE, w, h);
  ctx.fillStyle = palette.ink;
  for (const x of [area.front.x, area.front.x + area.front.w]) {
    for (const y of [PAPER_EDGE - 10, PAPER_EDGE + h + 3]) ctx.fillRect(PAPER_EDGE + x * scale - 0.5, y, 1, 7);
  }
  const room = canvas.width - w - PAPER_EDGE * 3;
  const k = Math.min(room / shape.w, h / shape.h);
  ctx.drawImage(drawUnit(id, large, k), PAPER_EDGE * 2 + w, PAPER_EDGE);

  const row: Shelf = { products: [id], columns: 8, layers: 1 };
  let y = PAPER_EDGE * 2 + h;
  const { w: shelfWide, h: shelfHigh } = sizeOfShelf(row);
  const near = Math.min((canvas.width - PAPER_EDGE * 2) / shelfWide, (canvas.height - y - PAPER_EDGE * 2 - shelfHigh * pixelsPerMetre(2)) / shelfHigh);
  drawShelf(ctx, labels, row, PAPER_EDGE, y, shelfWide, near);
  y += shelfHigh * near + PAPER_EDGE;
  drawShelf(ctx, labels, row, PAPER_EDGE, y, shelfWide, pixelsPerMetre(2));
  drawShelf(ctx, labels, row, PAPER_EDGE * 2 + shelfWide * pixelsPerMetre(2), y, shelfWide, pixelsPerMetre(4));
  return canvas;
}

/** Every label in a block of eight, one shelf per brand. */
async function drawShelves(): Promise<HTMLCanvasElement> {
  const [canvas, ctx] = page('#6b563f');
  const labels = await labelsAt(1024, ids);
  const brands = new Set(ids.map((id) => products.get(id).brand));
  const shelves = [...brands].map((brand): Shelf => ({ products: ids.filter((id) => products.get(id).brand === brand), columns: 4, layers: 2 }));
  const sizes = shelves.map(sizeOfShelf);
  const width = Math.max(...sizes.map(({ w }) => w));
  const height = sizes.reduce((sum, { h }) => sum + h, 0);
  const k = Math.min(canvas.width / width, canvas.height / height);
  let y = (canvas.height - height * k) / 2;
  shelves.forEach((shelf, i) => {
    drawShelf(ctx, labels, shelf, 0, y, canvas.width / k, k);
    y += (sizes[i] as { h: number }).h * k;
  });
  return canvas;
}

/** One package alone, as many pixels large as it is on the screen of a player so many metres away. */
async function drawCrop(id: ProductId): Promise<HTMLCanvasElement> {
  const [canvas, ctx] = page('#a58a66');
  const unit = drawUnit(id, (await labelsAt(512, [id])).get(id) as HTMLCanvasElement, pixelsPerMetre(distance));
  ctx.drawImage(unit, Math.round((canvas.width - unit.width) / 2), Math.round((canvas.height - unit.height) / 2));
  return canvas;
}

function drawDrawings(): HTMLCanvasElement {
  const [canvas, ctx] = page(palette.ink);
  drawAll(ctx, canvas.width, canvas.height);
  return canvas;
}

async function drawAllCartons(): Promise<HTMLCanvasElement> {
  const [canvas, ctx] = page('#6b563f');
  drawCartons(ctx, await Promise.all(ids.map(loadDesign)), canvas.width, canvas.height);
  return canvas;
}

/** Everything that still wears a house label, on its package. */
async function drawPlain(): Promise<HTMLCanvasElement> {
  const [canvas, ctx] = page('#6b563f');
  await loadLetters();
  const all = products.all.filter(({ id, storage }) => !ids.includes(id) && storage === 'shelf');
  let columns = 1;
  while (Math.ceil(all.length / columns) * (canvas.width / columns) > canvas.height) columns++;
  const side = canvas.width / columns;
  all.forEach(({ id, package: shape }, i) => {
    const { w, h } = packages.get(shape);
    const unit = drawUnit(id, printPlain(id), (side * 0.88) / Math.max(w, h, 0.2));
    ctx.drawImage(unit, ((i % columns) + 0.5) * side - unit.width / 2, (Math.floor(i / columns) + 0.95) * side - unit.height);
  });
  return canvas;
}

async function draw(): Promise<void> {
  const views = { label: () => drawLabel(product), crop: () => drawCrop(product), shelf: drawShelves, drawings: drawDrawings, cartons: drawAllCartons, plain: drawPlain };
  root.replaceChildren(await views[view]());
}

export const stage: Stage = {
  modules: [
    {
      id: 'labels',
      async init(ctx) {
        ({ root } = ctx);
        ids = await labelled();
        product = ids[0] ?? '';
        if (ctx.test) {
          ctx.test.labels = {
            list: () => ids,
            show(wanted, id = product, metres = 2) {
              [view, product, distance] = [wanted, id, metres];
              return draw();
            },
            problems: async (wanted = ids) => (await Promise.all(wanted.map(loadDesign))).flatMap(inspect),
            sheets: drawSheets,
          };
        }
        addEventListener('keydown', ({ key }) => {
          const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[key];
          const wanted = VIEWS[key.toLowerCase() as keyof typeof VIEWS];
          if (step) product = ids[(ids.indexOf(product) + step + ids.length) % ids.length] ?? product;
          else if (wanted) view = wanted;
          else return;
          void draw();
        });
        addEventListener('resize', () => void draw());
        await draw();
      },
    },
  ],
};
