/**
 * Where slips lie in the picture: at the shoulder of whoever speaks, never over the aim, the prompt, the plates in the
 * corners or each other, always whole. Numbers in, numbers out; nothing here knows a page.
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Side = 'right' | 'left' | 'above';

export interface Wanted {
  id: number;
  /** Its size on paper, in pixels. */
  w: number;
  h: number;
  /** The mouth of the speaker in the picture, in pixels, and how many pixels a metre has there. */
  x: number;
  y: number;
  metre: number;
  /** How large it is drawn. */
  scale: number;
  /** The speaker is not in the picture but to this side of it. */
  off: 'left' | 'right' | null;
  /** Where it lay in the last picture. */
  last: Placed | null;
}

/** x and y are its upper left corner; w and h are as drawn. */
export interface Placed extends Rect {
  id: number;
  scale: number;
  /** On which side of the speaker it lies. */
  side: Side;
  /** Its corner seen from the mouth: this is what glides when it has to make room. */
  dx: number;
  dy: number;
  /** Pixels along the edge that is turned to the speaker, where the tail sits. */
  tail: number;
  off: 'left' | 'right' | null;
}

export interface Field {
  width: number;
  height: number;
  /** Pixels per rem. */
  rem: number;
  /** Seconds since the last picture. */
  dt: number;
  /** Heads of whoever is in the picture. No slip lies over a face if there is another place for it. */
  faces?: readonly Rect[];
}

/** The head round a mouth at this point, where a metre has so many pixels. */
export const headAt = (x: number, y: number, metre: number): Rect => ({ x: x - metre * 0.14, y: y - metre * 0.25, w: metre * 0.28, h: metre * 0.33 });

/** From the mouth to the edge of the shoulder, and from the mouth down to the middle of the slip, in metres. */
const [SHOULDER, BELOW] = [0.25, 0.05];
/** Over the hair, for a slip above somebody. */
const CROWN = 0.34;
/** Seconds in which a slip glides over to a new place. */
const GLIDE = 0.07;

export const overlaps = (a: Rect, b: Rect, gap = 0): boolean => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
const clamp = (value: number, least: number, most: number) => Math.max(least, Math.min(most, value));

/** In the order given, the most important first. Who finds no place is not in the answer. */
export function layOut(slips: readonly Wanted[], obstacles: readonly Rect[], { width, height, rem, dt, faces = [] }: Field): Placed[] {
  const placed: Placed[] = [];
  const [edge, gap] = [0.75 * rem, 0.4 * rem];
  /** For the tail, between slip and shoulder. */
  const tail = 0.7 * rem;

  for (const slip of slips) {
    const { off, last, scale, x, y, metre } = slip;
    const [w, h] = [slip.w * scale, slip.h * scale];
    const isFree = (box: Rect) => !obstacles.some((each) => overlaps(box, each, gap)) && !placed.some((each) => overlaps(box, each, gap));
    const inside = (box: Rect): Rect => ({ ...box, x: clamp(box.x, edge, width - w - edge), y: clamp(box.y, edge, height - h - edge) });

    let best: { box: Rect; side: Side; cost: number } | null = null;
    const consider = (side: Side, wantedX: number, wantedY: number, cost: number) => {
      const box = inside({ x: wantedX, y: wantedY, w, h });
      const moved = Math.hypot(box.x - wantedX, box.y - wantedY);
      // Pushed back into the picture it may come to lie over the face it belongs to.
      const hides = (off === null && overlaps(box, headAt(x, y, metre))) || faces.some((face) => overlaps(box, face));
      const total = cost + moved * 1.5 + (hides ? 6 * h : 0) + (last && last.side !== side ? 1.2 * h : 0);
      if ((!best || total < best.cost) && isFree(box)) best = { box, side, cost: total };
    };

    const reach = Math.min(SHOULDER * metre, width * 0.16) + tail;
    const middle = y + Math.min(BELOW * metre, h) - h / 2;
    for (let step = 0; step <= 16; step++) {
      for (const sign of step === 0 ? [1] : [1, -1]) {
        const moved = (step * sign * h) / 2;
        if (off) consider(off === 'left' ? 'right' : 'left', off === 'left' ? edge + tail : width - w - edge - tail, middle + moved, Math.abs(moved));
        else {
          consider('right', x + reach, middle + moved, Math.abs(moved));
          consider('left', x - reach - w, middle + moved, Math.abs(moved) + 0.2 * h);
          if (step <= 6) consider('above', x - w / 2 + (sign * step * w) / 6, y - Math.min(CROWN * metre, height * 0.4) - h, 1.5 * h + (step * w) / 12);
        }
      }
    }
    const found = best as { box: Rect; side: Side } | null;
    if (!found) continue;

    let { box } = found;
    if (last && last.off === off) {
      // It glides, unless it would touch something on the way.
      const share = 1 - Math.exp(-dt / GLIDE);
      const gliding = inside({ ...box, x: x + last.dx + (box.x - x - last.dx) * share, y: y + last.dy + (box.y - y - last.dy) * share });
      if (isFree(gliding)) box = gliding;
    }
    const { side } = found;
    const along = side === 'above' ? clamp(x - box.x, 1.2 * rem, w - 1.2 * rem) : clamp(y - box.y, h * 0.35, h * 0.65);
    placed.push({ ...box, id: slip.id, scale, side, dx: box.x - x, dy: box.y - y, tail: along / scale, off });
  }
  return placed;
}
