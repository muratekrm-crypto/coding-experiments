import { Matrix, RenderTexture, type Renderer } from 'pixi.js';
import type { Pic } from '../ink.ts';
import { makeLook, PeopleView, restRing, type Kind, type Look, type PersonDraw } from '../people.ts';

/** Everybody aboard comes out again. So many different ones, in so many steps of a run, printed once: a river needs two thousand at a time. */
const LOOKS = 60;
export const STEPS = 4;
const REST = 34;
const CELL = { w: 136, h: 150, x: 68, foot: 140 };
const COLS = 15;
const KINDS: readonly Kind[] = ['student', 'auntie', 'baker', 'wrestler', 'musician', 'hiccupper', 'balloons', 'sleeper'];

/** Feet at the origin, about 100 units tall, running to the left. */
export class Folk {
  readonly texture = RenderTexture.create({ width: CELL.w * COLS, height: CELL.h * Math.ceil((LOOKS * STEPS) / COLS), resolution: 1, autoGenerateMipmaps: true, antialias: true });
  readonly pics: readonly (readonly Pic[])[];
  private readonly looks: Look[];
  private readonly view = new PeopleView({ max: LOOKS, boil: 0 });
  private readonly draws: PersonDraw[];
  private next = 0;

  constructor(private readonly renderer: Renderer) {
    this.looks = Array.from({ length: LOOKS }, (_, i) => makeLook(i % 6 === 5 ? KINDS[((i / 6) | 0) % KINDS.length]! : 'regular', 311 + i * 7));
    const { width, height } = this.texture;
    this.pics = this.looks.map((_, i) => Array.from({ length: STEPS }, (_, s) => {
      const [c, r] = this.cell(i, s);
      return { box: [-CELL.x, -CELL.foot, CELL.w - CELL.x, CELL.h - CELL.foot], uv: [(c * CELL.w) / width, (r * CELL.h) / height, ((c + 1) * CELL.w) / width, ((r + 1) * CELL.h) / height] } as Pic;
    }));
    this.draws = this.looks.map((look, i) => {
      const glad = i % 3;
      return {
        look, crowd: false, mood: glad === 0 ? 'calm' : glad === 1 ? 'flying' : 'waiting', arms: glad === 1 ? 'flail' : 'hang', legs: 1, lookAt: { x: -9000, y: 0 },
        pose: { id: i, x: 0, y: 0, vx: -500, vy: 0, tilt: -0.1, rest: REST, ray: restRing(look, REST), squeeze: 0, wall: 0 },
      };
    });
  }

  private cell(look: number, step: number): [number, number] {
    const n = look * STEPS + step;
    return [n % COLS, Math.floor(n / COLS)];
  }
  /** All of them are printed. */
  get ready(): boolean {
    return this.next >= STEPS;
  }
  /** Prints one step of the run. Call it once a frame until `ready`. */
  work(): void {
    if (this.ready) return;
    const step = this.next++;
    this.draws.forEach((d, i) => {
      const [c, r] = this.cell(i, step);
      d.pose.x = c * CELL.w + CELL.x;
      d.pose.y = r * CELL.h + CELL.foot - REST * 1.62;
    });
    // They glance and blink into place first; a step is a quarter of a stride, which at this speed takes so long.
    if (step === 0) for (let i = 0; i < 6; i++) this.view.update(this.draws, 0.09);
    this.view.update(this.draws, (Math.PI * 2) / STEPS / 34);
    this.renderer.render({ container: this.view.view, target: this.texture, clear: step === 0, transform: new Matrix() });
    if (this.ready) this.texture.source.updateMipmaps();
  }
  /** The GPU has lost it. */
  again(): void {
    this.next = 0;
  }
  destroy(): void {
    this.view.destroy();
    this.texture.destroy(true);
  }
}
