/**
 * The worker that prints labels at twice the size of the sheets, for goods right in front of the eye. In a thread of its
 * own, because one of them takes a third of a second.
 */
import { products } from '../../data/index';
import type { ProductId } from '../../data/types';
import { hasLabels, loadDesign, printLabel, type Size } from '../../label/library';
import { loadLetters, NAME, SMALL } from './letters';
import { printPlain } from './plain';
import { UPRIGHT } from './upright';

export const CLOSE: Size = { width: 1024, height: 512 };

export interface Wish {
  product: ProductId;
  /** Address of the page: that of a worker is another one. */
  page: string;
  /** Has no label of its own. */
  isPlain: boolean;
}
export interface Answer {
  product: ProductId;
  picture?: ImageBitmap;
  mistake?: string;
}

async function printed({ product, page, isPlain }: Wish): Promise<ImageBitmap> {
  if (isPlain || !(await hasLabels(products.get(product).brand))) {
    for (const face of [NAME, SMALL]) face.url = new URL(face.url, page).href;
    await loadLetters();
    return createImageBitmap(printPlain(product, CLOSE), UPRIGHT);
  }
  return createImageBitmap(printLabel(await loadDesign(product), CLOSE).canvas, UPRIGHT);
}

const answer = (say: Answer, transfer: Transferable[] = []) => postMessage(say, { transfer });

addEventListener('message', ({ data }: MessageEvent<Wish>) => {
  printed(data).then(
    (picture) => answer({ product: data.product, picture }, [picture]),
    (error: unknown) => answer({ product: data.product, mistake: String(error) }),
  );
});
