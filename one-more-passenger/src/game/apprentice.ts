import type { Game, GameEvent } from '../core/index.ts';
import { approach } from '../engine/spring.ts';
import { InkBatch } from '../render/ink.ts';
import { CAST, PeopleView, type Arms, type Look, type Mood, type PersonDraw, type Piece } from '../render/people.ts';
import { LANE } from '../render/scene.ts';
import { INK, mix, PAPER, PINK, PLUM, SUNFLOWER, TOMATO, TURQUOISE } from '../render/street/noon/colors.ts';
import { Actor } from '../render/street/moods/view.ts';
import { JOINT, SCALE } from './camera.ts';
import type { Ground, Spot, Stage } from './stage.ts';

const wear = (cell: string, a: number, b: number): Piece => ({ cell, a, b });
const boy = (seed: number, coat: number, trim: number, o: Partial<Look>): Look => ({
  ...CAST['student']!, seed, kind: 'regular', left: null, right: null, back: null, load: null, hair: null, neck: null, stache: null, beard: null, glasses: null, ears: true,
  hat: wear('c_driver', coat, trim), clothes: wear('w_suit', coat, trim), sleeves: coat, trousers: PLUM, wide: 0.86, tall: 0.98, ...o,
});
/** The one who drives the small bus while you are elsewhere, and his cousin, who has to stand on a box. */
const LOOKS = [boy(0.23, mix(SUNFLOWER, TOMATO, 0.2), TOMATO, {}), boy(0.71, PINK, TURQUOISE, { glasses: { ...CAST['student']!.glasses! }, wide: 0.92, tall: 0.86 })] as const;
const SIZES = [66, 58] as const;
/** Seconds that he leans back before the beat, and that he needs to come back from the door. */
const WIND = 0.5;
const BACK = 0.5;

/**
 * Whoever drives in there when the player is not there. He stands beside the door and throws himself against the others, on the beat as well as he has
 * learnt it. When the player takes over he goes to the front wheel and writes everything down.
 */
export class Apprentice {
  private readonly people = new PeopleView({ max: 1, boil: 0.8 });
  private readonly things = new InkBatch(null, 'apprentice');
  private readonly actor: Actor;
  private readonly seen: PersonDraw[] = [];
  private x = NaN;
  private hit = 9;
  private tilt = 0;
  private time = 0;
  private glad = 0;
  /** He is in the picture. */
  here = false;

  constructor(private readonly stage: Stage<Ground>, private readonly level: 1 | 2) {
    this.actor = new Actor(60 + level, LOOKS[level - 1]!, SIZES[level - 1]);
    stage.room.addChildAt(this.people.view, stage.room.children.length - 1);
    stage.room.addChildAt(this.things.view, stage.room.children.length - 1);
  }

  reset(): void {
    this.x = NaN;
  }

  note(e: GameEvent): void {
    if (e.type === 'shoved' && e.level === this.level && e.shove.by === 'apprentice') this.hit = 0;
    else if (e.type === 'learnt' && e.deck === this.level) this.glad = 1.6;
  }

  /** `yours`: the player has the bus. `away`: it is round the corner, and he with it. */
  frame(dt: number, game: Game, { helps, yours, away }: { helps: boolean; yours: boolean; away: boolean }): void {
    const { stage, people, things: b } = this;
    this.time += dt;
    this.hit += dt;
    this.glad -= dt;
    const { bus, breath } = game;
    const riding = bus.phase === 'pull' || bus.phase === 'ride';
    this.here = helps && !away && !riding && !stage.absent;
    people.view.visible = b.view.visible = this.here;
    if (!this.here) return void (this.x = NaN);
    const door = stage.crowd.opening('door')!;
    const lip = stage.lane(door.cx, door.cy);
    const rear = (door.cx + stage.rig.x) * SCALE + JOINT;
    const home = yours ? rear + 560 : rear + 96;
    // From one place to the other he runs.
    if (Number.isNaN(this.x)) this.x = home;
    const gap = home - this.x;
    this.x += Math.sign(gap) * Math.min(Math.abs(gap), 900 * dt);
    const runs = Math.abs(gap) > 4;
    const board = bus.phase === 'board' && bus.scream === null;
    const left = ((6 / 9 - breath.phase + 1) % 1) * breath.period;
    const wind = !yours && board && !runs && left < WIND ? 1 - left / WIND : 0;
    const jump = this.hit < 0.13 ? 1 : this.hit < BACK ? 1 - (this.hit - 0.13) / (BACK - 0.13) : 0;
    const ease = jump * jump * (3 - 2 * jump);
    const x = this.x + (lip.x - 74 - this.x) * ease + 24 * wind * wind;
    const step = runs ? Math.abs(Math.sin(this.time * 16)) : 0;
    const joy = this.glad > 0 ? Math.abs(Math.sin(this.time * 9)) : 0;
    const box = this.level === 2 ? 46 : 0;
    const y = LANE + 8 - box - 46 * Math.sin(jump * Math.PI) - 30 * ease - 14 * step - 26 * joy;
    const want = runs ? 0.2 * Math.sign(gap) : wind > 0 ? -0.34 * wind : jump > 0.3 ? 0.4 * jump : 0.03 * Math.sin(this.time * 1.7);
    this.tilt = approach(this.tilt, want, 0.04, dt);
    const burst = bus.phase === 'burst';
    const mood: Mood = burst ? 'shocked' : this.glad > 0 ? 'paying' : wind > 0 ? 'hold' : jump > 0.4 ? 'crushed' : bus.scream !== null ? 'shocked' : yours ? 'calm' : 'waiting';
    const arms: Arms = burst || bus.scream !== null || this.glad > 0 ? 'flail' : jump > 0.1 || wind > 0.3 ? 'reach' : 'auto';
    b.begin(this.x, LANE);
    if (box > 0) {
      const [l, r, t, f] = [this.x - 52, this.x + 52, LANE + 10 - box, LANE + 12];
      b.area([l - 5, t - 5, r + 5, t - 5, r + 8, f + 5, l - 8, f + 5], INK);
      b.area([l, t, r, t, r + 3, f, l - 3, f], mix(SUNFLOWER, INK, 0.25));
      b.ribbon([l, (t + f) / 2, r, (t + f) / 2], 3.4, INK);
    }
    // While you drive he takes notes.
    if (yours && !runs && !burst && this.glad <= 0) {
      const [nx, ny] = [x - 40, y - 62];
      const w = 4 * Math.sin(this.time * 13) * (Math.sin(this.time * 0.9) > -0.2 ? 1 : 0);
      b.area([nx - 27, ny - 20, nx + 21, ny - 25, nx + 26, ny + 16, nx - 22, ny + 21], INK);
      b.area([nx - 22, ny - 15, nx + 17, ny - 19, nx + 21, ny + 12, nx - 18, ny + 16], PAPER);
      for (let i = 0; i < 3; i++) b.ribbon([nx - 15 + i, ny - 8 + 8 * i, nx + 10 + i, ny - 10 + 8 * i], 2.4, INK);
      b.ribbon([nx + 4 + w, ny + 4, nx + 22 + w, ny - 26], 9, INK);
      b.ribbon([nx + 5 + w, ny + 2, nx + 21 + w, ny - 24], 4.4, TOMATO);
    }
    b.end(this.time);
    const { seen } = this;
    seen.length = 0;
    const guest = stage.crowd.guest;
    seen.push(this.actor.at(x, y, { mood, arms, tilt: this.tilt, lookAt: guest && board ? stage.lane(guest.bean.x, guest.bean.y) : lip }));
    people.update(seen, dt);
  }

  /** Where he speaks from, on the screen; null = he is not there. */
  mouth(): (Spot & { head: number }) | null {
    if (!this.here) return null;
    const s = this.stage.toScreen(this.actor.x, this.actor.y - 16);
    return { ...s, head: SIZES[this.level - 1]! * this.stage.zoom };
  }
}
