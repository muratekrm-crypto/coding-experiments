import { Paints, type Pen2D } from '../../src/ink/index.ts';

/** A canvas without pixels: it writes down what it is told. */
export function notebook(): { ctx: Pen2D; log: string[]; points: [number, number][] } {
  const log: string[] = [];
  const points: [number, number][] = [];
  const ctx = {} as Record<string, unknown>;
  for (const word of ['save', 'restore', 'translate', 'beginPath', 'closePath', 'fill', 'clip', 'rect']) {
    ctx[word] = (...a: number[]) => void log.push(`${word} ${a.map((n) => n.toFixed(3)).join(' ')}`);
  }
  for (const word of ['moveTo', 'lineTo']) {
    ctx[word] = (x: number, y: number) => {
      log.push(`${word} ${x.toFixed(3)} ${y.toFixed(3)}`);
      points.push([x, y]);
    };
  }
  for (const word of ['fillStyle', 'globalAlpha', 'globalCompositeOperation']) {
    Object.defineProperty(ctx, word, { set: (v) => void log.push(`${word} ${v}`) });
  }
  return { ctx: ctx as unknown as Pen2D, log, points };
}

/** Colours without canvases */
export const flat = () => new Paints(null);
