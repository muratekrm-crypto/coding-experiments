/** Our own type on tags and on labels nobody has drawn yet. */
import { face, loadFaces, measure, wrapText, type Context, type Face } from '../../label/type';

/** Names and prices. */
export const NAME = face('plain name', `${import.meta.env.BASE_URL}fonts/caprasimo.woff2`);
/** Everything one reads from near. */
export const SMALL = face('plain small', `${import.meta.env.BASE_URL}fonts/schibsted-grotesk.woff2`);

/** The same, strong enough to be read on a package one holds at arm's length. */
export const STRONG = face('plain strong', `${import.meta.env.BASE_URL}fonts/schibsted-grotesk.woff2`, 650);

/** All of them. A worker has to say from which page their addresses are meant. */
export const FACES: readonly Face[] = [NAME, SMALL, STRONG];

export const loadLetters = () => loadFaces(FACES);

/** The largest size at which a text fits into this room, and the lines it takes then. */
export function fitText(ctx: Context, text: string, used: Face, w: number, h: number, mostLines = 4): { lines: string[]; size: number } {
  let best = { lines: [text], size: 0 };
  for (const width of [Infinity, 12, 8, 6, 4.5, 3]) {
    const lines = wrapText(ctx, text, used, width);
    if (lines.length > mostLines) break;
    const widest = Math.max(...lines.map((line) => measure(ctx, line, used).right));
    const size = Math.min(w / widest, h / (lines.length * LINE));
    if (size > best.size) best = { lines, size };
  }
  return best;
}
/** From one line to the next, as a share of the size. */
export const LINE = 1.02;
