import type { Game, GameEvent } from '../core/index.ts';
import { LANE } from '../render/scene.ts';
import type { Hud } from '../ui/index.ts';
import { JOINT, SCALE } from './camera.ts';
import type { Person } from './crowd.ts';
import type { Stage } from './stage.ts';

const BEATS: readonly number[] = [0, 2, 4, 6];

/**
 * What the special ones do all the way, small enough to be found by looking: sleepers send up their z's, the musicians play along with the
 * breath, oil drips from the sill as long as somebody can slide on it, everybody next to the cat is happy, the balloons pull upwards.
 */
export class Habits {
  private time = 0;
  private beat = -1;
  private catWait = 2;
  private zed = 1;
  private turn = 0;
  /** Trays that have just gone in and still steam. */
  private trays: { who: Person; left: number }[] = [];

  constructor(private readonly stage: Stage, private readonly hud: Hud, private game: Game) {}

  reset(game: Game): void {
    this.game = game;
    this.beat = -1;
    this.trays = [];
  }

  private aboard(kind: string): Person[] {
    const out: Person[] = [];
    for (const p of this.stage.crowd.people.values()) if (p.kind === kind && p.role === 'aboard' && !p.entry) out.push(p);
    return out;
  }
  private get slick(): number {
    let n = 0;
    for (const [key, left] of Object.entries(this.game.bus.trip.used)) if (key.endsWith('.slick')) n += left;
    return n;
  }

  note(e: GameEvent): void {
    if ('level' in e && e.level !== 0) return;
    if (e.type !== 'shoved') return;
    for (const p of e.shove.parties) {
      if (p.kind !== 'baker') continue;
      const who = this.stage.crowd.person(p.id);
      if (who) this.trays.push({ who, left: 1.6 });
    }
  }

  frame(dt: number): void {
    this.time += dt;
    const { stage, game } = this;
    const { fx, crowd } = stage;
    const { bus } = game;
    const board = bus.phase === 'board';
    // Two of them are as much as an old bus lifts off for.
    stage.lift = Math.min(2, this.aboard('balloons').length);
    if (bus.phase === 'burst') return;

    if (board && this.slick > 0) {
      const door = crowd.opening('door')!;
      const at = stage.lane(door.cx, door.cy + door.gap / 2 + 6);
      fx.drip(at.x, at.y, LANE, 1.4 + 0.7 * Math.min(5, this.slick));
    }
    for (const t of this.trays) {
      t.left -= dt;
      const b = t.who.bean;
      const at = stage.lane(b.x + b.a * 0.4, b.y - b.a * 0.2);
      fx.steam(at.x, at.y, -Math.PI / 2, 0.45 * Math.min(1, t.left));
    }
    this.trays = this.trays.filter((t) => t.left > 0 && t.who.role === 'aboard');

    this.zed -= dt;
    if (this.zed <= 0) {
      const list = this.aboard('sleeper');
      this.zed = 0.55;
      const p = list[this.turn % Math.max(1, list.length * 2)];
      this.turn++;
      if (p) {
        const at = stage.lane(p.bean.x + p.bean.a * 0.25, p.bean.y - p.bean.a * 0.75);
        for (const i of [0, 1]) fx.note(at.x, at.y, 0.5 + 0.18 * i, 0.32 * i, 'zed');
      }
    }

    this.catWait -= dt;
    if (this.catWait <= 0) {
      this.catWait = 3.4;
      for (const c of this.aboard('cat')) {
        crowd.acting.happen([...crowd.inside].filter((b) => b.id !== c.bean.id), c.bean.x, c.bean.y, 190, 'paying', 0.8);
        crowd.world.impulse(c.bean.x, c.bean.y, 170, 70, 0);
      }
    }
    this.band();
  }

  /** Whoever makes music: the musicians, and the horn that plays along with them. */
  private band(): void {
    const { stage, game } = this;
    if (game.bus.phase !== 'board' && game.bus.phase !== 'ride') return;
    const eighth = Math.floor(game.breath.phase * 9);
    if (eighth === this.beat) return;
    this.beat = eighth;
    // Gum: with every breath out, a bubble of joy.
    if (eighth === 6 && game.bus.phase === 'board') this.hud.bolted.hop('mint-gum', 0.7);
    const i = BEATS.indexOf(eighth);
    if (i < 0) return;
    const { fx, rig, crowd } = stage;
    const musicians = this.aboard('musician');
    const p = musicians[i % Math.max(1, musicians.length)];
    if (!p) return;
    if (i % 2 === 0) {
      const at = stage.lane(p.bean.x + 14, p.bean.y - p.bean.a * 0.7);
      fx.note(at.x, at.y, 0.78);
    }
    if (!(game.state.parts['horn']! > 0)) return;
    this.hud.bolted.hop('horn', 0.9);
    const s = rig.bus.spot('whistle');
    fx.note((s.x + rig.x - 20) * SCALE + JOINT, (s.y - 80) * SCALE + LANE, 0.92, 0.03);
    if (i === 0) crowd.acting.happen(crowd.inside, p.bean.x, p.bean.y, 420, 'paying', 0.5);
  }
}
