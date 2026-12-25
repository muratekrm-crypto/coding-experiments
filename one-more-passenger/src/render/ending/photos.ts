import { Container, Sprite } from 'pixi.js';
import { strips } from '../../engine/strips.ts';
import { farGiants, type GiantKind } from '../giants/index.ts';
import { InkBatch, printShop } from '../ink.ts';
import { PeopleView } from '../people.ts';
import type { DistrictId } from '../scene.ts';
import type { GarageSpec } from '../street/types.ts';
import type { Sheet } from './art.ts';
import { castFor } from './cast.ts';
import { Actor } from './actor.ts';
import { HOMES } from './homes.ts';

const PORTRAIT: Readonly<Record<DistrictId, GiantKind>> = {
  pier: 'ferry', bazaar: 'market', 'wedding-street': 'wedding', campus: 'campus', bathhouse: 'hamam', stadium: 'stadium', factory: 'factory', ministry: 'ministry', airport: 'airliner', 'high-rise': 'tower',
};

/** Where all the parts of the garage have been sold from hangs a photograph now: who was fetched here, and how many of them are home again. */
export class Photos {
  readonly view = new Container({ label: 'photographs' });
  private readonly paper: InkBatch;
  private readonly giants = new Map<DistrictId, Sprite>();
  private jobs: (() => void)[] | null = null;
  private readonly missing = new PeopleView({ max: 1 });
  private readonly granny = new Actor(castFor('granny', 1)[0]!);
  private now: DistrictId | 'town' | null = null;
  /** Whose photograph hangs there: for tests. */
  get shown(): DistrictId | 'town' | null {
    return this.now;
  }

  constructor(private readonly sheet: Sheet) {
    this.paper = new InkBatch(sheet.source, 'photographs');
    this.paper.boil = 0.4;
    this.view.addChild(this.paper.view, this.missing.view);
    Object.assign(this.granny, { size: 74, mood: 'calm', arms: 'hang', tilt: -0.035 });
  }

  destroy(): void {
    this.paper.destroy();
    this.missing.destroy();
    this.view.destroy({ children: true });
  }

  /** The giants are painted one by one, unless the game has them already. True = done. */
  work(ms: number): boolean {
    if (this.jobs === null) {
      const { made, jobs } = printShop.apart(() => farGiants());
      this.jobs = jobs.length > 0 ? [...jobs, ...strips(made.ferry.source)] : jobs;
      for (const { id } of HOMES) if (id !== 'town') {
        const s = new Sprite(made[PORTRAIT[id]]);
        // Not by its foot, but by its middle.
        s.anchor.set(0.5);
        s.visible = false;
        this.giants.set(id, s);
        this.view.addChild(s);
      }
    }
    const till = performance.now() + ms;
    while (this.jobs.length > 0) {
      this.jobs.shift()!();
      if (performance.now() >= till) break;
    }
    return this.jobs.length === 0;
  }

  /** On the board of the garage that is in the street now. null = the board is empty. */
  update(id: DistrictId | 'town' | null, garage: GarageSpec, t: number, dt: number): void {
    const { wall } = garage;
    const [x, y] = [wall.x + 232, wall.y + 196];
    if (id !== this.now) {
      for (const s of this.giants.values()) s.visible = false;
      this.now = id;
      if (id && id !== 'town') {
        const s = this.giants.get(id)!;
        s.visible = true;
        s.scale.set(1);
        s.scale.set(Math.min(330 / s.width, 236 / s.height));
        s.position.set(x, y);
        s.rotation = -0.035;
      }
    }
    this.paper.begin();
    if (id) {
      this.paper.pic(this.sheet.pics.photo!, { x, y, rot: -0.035 });
      this.paper.pic(this.sheet.pics[`home:${id}`]!, { x: wall.x + 632, y: wall.y + 170, rot: 0.03 });
    }
    this.paper.end(t);
    const { granny: a } = this;
    a.x = x + 4;
    a.y = y + 116;
    a.lookAt = { x: x + 8, y: y - 60 };
    this.missing.update(id === 'town' ? [a.write()] : [], dt);
  }
}
