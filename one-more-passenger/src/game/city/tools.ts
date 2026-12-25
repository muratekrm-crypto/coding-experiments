import { Container, type Sprite } from 'pixi.js';
import type { Game } from '../../core/index.ts';
import { InkBatch } from '../../render/ink.ts';
import { INK, mix, PAPER, SUNFLOWER } from '../../render/palette.ts';
import type { Hud } from '../../ui/index.ts';
import type { Spot, Stage } from '../stage.ts';
import type { Colossus } from './giant.ts';
import type { Grip } from './grip.ts';

/** Seconds that the crane and the ball need for one of theirs, and when in it they touch the giant. */
const LIFT = 0.75;
const SWING = 1.25;
export const HITS = { crane: 0.3, ball: 0.46 } as const;
/** Seconds for the steamroller from one end of the bus to the other. */
const CROSSES = 26;

/** What works at the door besides the hand, or in it: the stamp of the ministry, the hook of the crane, the ball with its cushion; and the steamroller, which drives about inside. */
export class Tools {
  /** On the screen, under the hand. */
  readonly under = new Container({ label: 'tools of the city' });
  private readonly ropes = new InkBatch(null, 'ropes');
  private readonly stamp: Sprite;
  private readonly hook: Sprite;
  private readonly ball: Sprite;
  private readonly roller: Sprite;
  private readonly own: Record<'stamp' | 'hook' | 'ball' | 'roller', number>;
  private lift = 9;
  private swing = 9;
  private time = 0;

  constructor(private readonly stage: Stage, hud: Hud, private readonly giant: Colossus, private readonly grip: Grip) {
    const get = (id: string): Sprite => {
      const s = hud.bolted.sprite(id, 'free');
      s.visible = false;
      return s;
    };
    this.stamp = get('stamp');
    this.hook = get('crane');
    this.ball = get('wrecking-ball');
    this.roller = get('steamroller');
    this.own = { stamp: this.stamp.scale.x, hook: this.hook.scale.x, ball: this.ball.scale.x, roller: this.roller.scale.x };
    this.under.addChild(this.stamp);
    // What swings in from above swings behind signs, cards and hand.
    const far = new Container({ label: 'crane and ball', eventMode: 'none' });
    far.addChild(this.ropes.view, this.hook, this.ball);
    hud.view.addChildAt(far, 0);
    stage.dough.view.addChild(this.roller);
  }

  reset(): void {
    this.lift = this.swing = 9;
    for (const s of [this.stamp, this.hook, this.ball, this.roller]) s.visible = false;
    this.ropes.view.visible = false;
  }
  /** It does its work; the giant feels it `HITS` later. */
  work(what: 'crane' | 'ball'): void {
    if (what === 'crane') this.lift = 0;
    else this.swing = 0;
  }

  /** Seconds since either was called, for whoever films it. */
  state(): { lift: number; swing: number } {
    return { lift: this.lift, swing: this.swing };
  }

  /** After the hand has its place. */
  frame(dt: number, game: Game): void {
    this.time += dt;
    this.lift += dt;
    this.swing += dt;
    const { stage, giant, ropes, own } = this;
    const v = stage.app.visible;
    const { stamping } = this.grip;
    // The hand is elsewhere, and yet nothing goes without it: then it knocks by itself.
    const lies = stamping ? null : this.grip.field;
    this.stamp.visible = stamping !== null || lies !== null;
    if (lies) {
      const hop = Math.abs(Math.sin(this.time * 5));
      this.stamp.position.set(lies.x, lies.y - 6 - 40 * hop);
      this.stamp.rotation = 0.16 * Math.sin(this.time * 5);
      this.stamp.scale.set(own.stamp * 1.45);
    }
    if (stamping) {
      const up = 1 - stamping.down;
      this.stamp.position.set(stamping.x, stamping.y - 34 * up);
      this.stamp.rotation = 0.1 * up;
      this.stamp.scale.set(own.stamp * 1.45, own.stamp * 1.45 * (1 - 0.14 * stamping.down));
    }
    this.hook.visible = this.lift < LIFT && giant.there;
    this.ball.visible = this.swing < SWING && giant.there;
    ropes.view.visible = this.hook.visible || this.ball.visible;
    if (ropes.view.visible) {
      ropes.begin(0, 0);
      const top = v.y - 40;
      const line = (from: Spot, to: Spot, color: number): void => {
        ropes.ribbon([from.x, from.y, (from.x + to.x) / 2, (from.y + to.y) / 2, to.x, to.y], 9, INK);
        ropes.ribbon([from.x, from.y, (from.x + to.x) / 2, (from.y + to.y) / 2, to.x, to.y], 4, color);
      };
      if (this.hook.visible) {
        const t = this.lift;
        const down = t < HITS.crane ? Math.sin((t / HITS.crane) * Math.PI * 0.5) : Math.max(0, 1 - ((t - HITS.crane) / (LIFT - HITS.crane)) ** 2);
        const at = giant.on(0.72, 0.1) ?? { x: 900, y: 600 };
        const p = { x: at.x + 14 * Math.sin(t * 9), y: top + (at.y - 70 - top) * down };
        line({ x: at.x + 60, y: top }, p, mix(PAPER, INK, 0.3));
        this.hook.position.set(p.x, p.y);
        this.hook.rotation = 0.12 * Math.sin(t * 11);
        this.hook.scale.set(own.hook * 2.8);
      }
      if (this.ball.visible) {
        const t = this.swing;
        // From behind, over the hand, against its back; and back again, slowly.
        const a = t < HITS.ball ? 0.95 * Math.cos((t / HITS.ball) * Math.PI * 0.5) : 0.9 * (1 - Math.cos(((t - HITS.ball) / (SWING - HITS.ball)) * Math.PI * 0.5));
        const wall = giant.on(0.05, 0) ?? { x: 400, y: 560 };
        const long = wall.y - top + 420;
        const pivot = { x: wall.x - 92, y: wall.y - long };
        const p = { x: pivot.x - Math.sin(a) * long, y: pivot.y + Math.cos(a) * long };
        line(pivot, p, SUNFLOWER);
        this.ball.position.set(p.x, p.y);
        this.ball.rotation = a * 0.8;
        // The cushion goes first.
        this.ball.scale.set(-own.ball * 2, own.ball * 2);
      }
      ropes.end(this.time);
    }
    this.drive(game);
  }

  /** Up and down inside, slowly. Everybody is fine. */
  private drive(game: Game): void {
    const { roller, stage, own } = this;
    const { dough } = stage;
    roller.visible = dough.on && !!game.city && (game.state.parts['steamroller'] ?? 0) > 0 && game.bus.phase !== 'burst' && game.bus.phase !== 'recover';
    if (!roller.visible) return;
    const belly = dough.belly!;
    if (roller.parent !== dough.view) dough.view.addChild(roller);
    // Over the people, behind the skin.
    const [mine, skin] = [dough.view.getChildIndex(roller), dough.view.getChildIndex(belly.front)];
    if (mine !== skin - 1) dough.view.setChildIndex(roller, mine < skin ? skin - 1 : skin);
    const u = (this.time / CROSSES) % 2;
    const there = u < 1;
    const k = there ? u : 2 - u;
    const p = dough.toRoom(dough.spot(0.12 + 0.76 * k, 0.05));
    // A fifth as high as the bus.
    const s = (own.roller * belly.body.m.h * 0.0016) / dough.k;
    roller.position.set(p.x, p.y + 2.5 * s * Math.sin(this.time * 17));
    roller.rotation = 0.012 * Math.sin(this.time * 13);
    // It looks to the left, and turns round at the walls.
    roller.scale.set(there ? s : -s, s);
  }
}
