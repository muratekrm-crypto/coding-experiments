import { InkBatch } from '../ink.ts';

/**
 * An `InkBatch` whose dots and grain are `coarse` times as large. A belly is seen from further away the more it grows; printed with
 * the dots of the small bus it would only look grey. Places and widths are given in units of the bus as always.
 */
export class CoarseBatch extends InkBatch {
  private k = 1;

  set coarse(c: number) {
    this.k = 1 / c;
    this.view.scale.set(c);
  }

  override begin(pinX = 0, pinY = 0): void {
    super.begin(pinX * this.k, pinY * this.k);
  }

  override corner(x: number, y: number, u: number, v: number, lx: number, ly: number, kind: number, color: number, a: number, b: number, c: number, d: number): number {
    const { k } = this;
    // Ribbons and discs carry their widths with them.
    if (kind === 2) return super.corner(x * k, y * k, u, v, lx * k, ly * k, kind, color, a * k, b * k, c, d);
    return super.corner(x * k, y * k, u, v, lx, ly, kind, color, a, b, c, d);
  }
}
