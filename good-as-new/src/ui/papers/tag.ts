/** The name of what you point at, on a parts tag that hangs from the cursor on a string. Only the name. */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { hex, stock } from '../look/colours.ts';
import { SVG } from '../look/strokes.ts';
import { seedOf } from '../look/dice.ts';
import { lands } from '../motion.ts';

export class Tag {
  on = true;
  readonly #desk: Desk;
  readonly #string: SVGSVGElement;
  #paper: Paper | null = null;
  #name: string | null = null;
  #at = { x: 0, y: 0 };
  #speed = 0;
  #swing = 0;
  #turning = 0;
  #side: 1 | -1 = 1;
  #below = true;
  /** How far the string has come out, 0 to 1. */
  #out = 0;

  constructor(desk: Desk) {
    this.#desk = desk;
    this.#string = document.createElementNS(SVG, 'svg');
    this.#string.setAttribute('class', 'string');
    this.#string.setAttribute('aria-hidden', 'true');
    this.#string.append(document.createElementNS(SVG, 'path'), document.createElementNS(SVG, 'path'));
  }

  /** Every frame: what is under the cursor, if it has a name, and where that is on the page. */
  show(name: string | null, x: number, y: number): void {
    this.#speed = x - this.#at.x;
    this.#at = { x, y };
    if (!this.on) name = null;
    if (name === this.#name) return;
    this.#name = name;
    this.#paper?.remove();
    this.#paper = null;
    this.#string.remove();
    if (name === null) return;
    const paper = new Paper(this.#desk, {
      name: 'tag', sound: 'string.swing', weight: 0.15,
      sheet: { colour: stock('manila'), seed: seedOf(name), body: 'card', clipped: { topLeft: 13, bottomLeft: 13 }, holes: [{ x: 13, y: 17, r: 3, ring: hex('rust_light') }], lift: 0.7 },
    });
    this.#paper = paper;
    paper.text.append(h('span', null, name));
    this.#desk.play.append(this.#string);
    paper.lay('here');
    this.#desk.motion.stop(paper);
    // It flips to the other side near an edge, and stays there while it lies on the same thing.
    this.#side = x + paper.element.offsetWidth + 60 * paper.unit > window.innerWidth ? -1 : 1;
    this.#below = y + 90 * paper.unit < window.innerHeight;
    this.#desk.motion.run(paper, 'out', 110, lands, (t) => {
      this.#out = t;
      paper.element.style.opacity = '1';
      this.#hang(0);
    });
  }

  frame(dt: number): void {
    if (this.#paper !== null) this.#hang(dt);
  }

  #hang(dt: number): void {
    const paper = this.#paper!;
    const u = paper.unit;
    if (this.#desk.motion.calm) this.#swing = this.#turning = 0;
    else {
      // A pendulum that is pushed by the hand it hangs from.
      this.#turning += (-this.#swing * 90 - this.#turning * 7 - this.#speed * 3.2) * dt;
      this.#swing = Math.max(-0.5, Math.min(0.5, this.#swing + this.#turning * dt));
    }
    const { element } = paper;
    const across = this.#side === 1 ? 26 * u : -element.offsetWidth - 12 * u;
    const down = (this.#below ? 27 : -58) * u;
    const [x, y] = [this.#at.x + across * this.#out, this.#at.y + down * this.#out];
    element.style.transformOrigin = `${13 * u}px ${17 * u}px`;
    paper.pose(x, y, this.#swing * 24 + (this.#side === 1 ? 2 : -2));
    const [hx, hy] = [x + 13 * u, y + 17 * u];
    const sag = 9 * u;
    const d = `M${this.#at.x + 3 * u} ${this.#at.y + 3 * u}Q${(this.#at.x + hx) / 2} ${(this.#at.y + hy) / 2 + sag} ${hx} ${hy}`;
    for (const path of this.#string.children) path.setAttribute('d', d);
  }
}
