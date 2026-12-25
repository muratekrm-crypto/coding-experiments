import { TRICK_PROMPT, TRICK_TALK } from '../core/data/text3.ts';
import type { Game, GameEvent } from '../core/index.ts';
import type { HandPose } from '../render/hand.ts';
import type { Below } from './below.ts';
import type { House } from './floor.ts';
import type { Hand } from './hand.ts';
import type { Spot } from './stage.ts';
import { Clock } from './tricks-clock.ts';
import { Roof } from './tricks-roof.ts';
import { Rope } from './tricks-rope.ts';
import { TrickSet } from './tricks-set.ts';

type Step = keyof typeof TRICK_PROMPT;
/** Nobody is told before they have seen it for themselves: seconds of doing nothing about it. */
const PATIENCE: Readonly<Record<Step, number>> = { hoist: 3.2, pack: 3.5, up: 1.6, pull: 1.2, leave: 1.6 };

/**
 * The three tricks of Act III, for the eye, the ear and the hand: a parcel up on the roof, one rope for two cords, and the parcel that ticks. What they do
 * is all in `core/acts/inside.ts`; here is how it looks, and the one hint that each of them has. Without them (`TRICK.on`, or in the city) nothing here moves.
 */
export class Tricks {
  readonly set: TrickSet;
  readonly roof: Roof;
  readonly rope: Rope;
  readonly clock: Clock;
  private step: Step | null = null;
  private waited = 0;
  private line: Step | null = null;
  /** Lines written so far. */
  written = 0;
  private said = -99;

  constructor(house: House, private readonly below: Below, private readonly hand: Hand) {
    this.set = new TrickSet(house, below);
    this.roof = new Roof(this.set);
    this.rope = new Rope(this.set);
    this.clock = new Clock(this.set, this.roof);
    const { events } = house.app.input;
    events.on('up', (p) => {
      if (!this.roof.held) return;
      this.roof.drop(p.x, p.y, p.cancelled);
      hand.turns++;
    });
    events.on('down', (p) => this.asks(p.x, p.y));
    events.on('keydown', ({ code }) => {
      if (code === 'KeyR' && this.free && this.roof.toss()) hand.turns++;
    });
  }

  reset(game: Game): void {
    this.set.reset(game);
    this.roof.reset();
    this.rope.reset();
    this.clock.reset();
    this.wipe();
    this.step = null;
    this.waited = 0;
  }
  /** The hand is in the street, and nothing lies over it. */
  private get free(): boolean {
    const { below, hand } = this;
    return below.depth === 0 && !below.dive.flying && !below.city?.on && !hand.points && !hand.held && this.set.game.inside !== null;
  }

  // The hand

  over(x: number, y: number): boolean {
    if (this.free && this.set.ready) this.roof.point(x, y);
    else this.roof.hot = null;
    return this.roof.hot !== null;
  }
  grab(): void {
    const { hand, roof } = this;
    if (!this.free) return;
    roof.grab(hand.at.x, hand.at.y);
    hand.turns++;
  }
  /** Somebody reaches for a parcel while the roof is full: once in a while they are told. */
  private asks(x: number, y: number): void {
    const { set } = this;
    const { inside, bus } = set.game;
    const up = inside?.roof;
    if (!up || !this.free || bus.phase !== 'board' || up.parcels.length < up.most || set.time - this.said < 25) return;
    const p = set.inBelly(x, y);
    const { dough } = set.house.home;
    if (!dough.on || dough.parcels?.hit(p.x, p.y) == null || dough.pockets.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < q.r)) return;
    this.said = set.time;
    this.roof.full();
  }
  get drags(): boolean {
    return this.roof.held !== null && this.roof.held.back === null;
  }
  pose(at: Spot): HandPose | null {
    return this.free || this.drags ? this.roof.pose(at) : null;
  }

  // The core

  note(e: GameEvent): void {
    if (!this.set.game?.inside) return;
    this.roof.note(e);
    this.rope.note(e);
    this.clock.note(e);
    if (e.type === 'trick' && e.id === 'roof') this.set.after(0.6, () => this.set.driver(e.more ? TRICK_TALK.roof['more']![0]! : TRICK_TALK.roof['first']![0]!, 2.4));
    if (e.type === 'dived') this.wipe();
  }

  // Time

  frame(dt: number): void {
    const { set, below, hand, roof } = this;
    if (!set.game?.inside || below.city?.on || !set.ready) {
      for (const b of [set.far, set.near, set.mid]) if (b) b.view.visible = false;
      return void this.wipe();
    }
    set.step(dt);
    const { far, near, mid } = set;
    const pin = roof.pieces[0];
    far!.begin(pin?.x ?? 0, pin?.y ?? 0);
    near!.begin(roof.held?.x ?? 0, roof.held?.y ?? 0);
    mid!.begin();
    this.rope.frame(dt);
    roof.frame(dt, hand.at);
    this.teach(dt);
    this.clock.frame(dt);
    far!.end(set.time);
    near!.end(set.time);
    mid!.end(set.time);
  }

  /** The picture shows it, and after a while one line of chalk says it. What the next step is, the rules know. */
  private teach(dt: number): void {
    const { set, below, roof, hand } = this;
    const { hud } = set.house;
    const { inside, bus } = set.game;
    const step = bus.phase === 'board' && !below.dive.flying ? (inside!.trick?.step ?? null) : null;
    if (step !== this.step) {
      this.step = step;
      this.waited = 0;
      this.wipe();
    }
    if (!step || inside!.guide !== null || (below.depth > 0 && !below.focus?.there)) return void this.wipe();
    const busy = hand.held;
    if (!busy) this.waited += dt;
    if (step === 'hoist' && !busy) {
      roof.invite(dt);
      roof.arc();
    }
    if (this.waited < PATIENCE[step] || busy) return void (busy && this.wipe());
    const s = hud.scale;
    const { grip } = hud.cord;
    if (step === 'hoist') {
      const g = roof.goal;
      this.write(step, g.x - 120 * s, g.y + 205 * s, { x: g.x - 30 * s, y: g.y + 24 * s }, 0.2);
    } else if (step === 'pack') {
      const at = below.glass(2);
      if (at) this.write(step, at.x + 60 * s, at.y + 330 * s, { x: at.x, y: at.y + 130 * at.size }, 0.2);
    } else if (step === 'up') {
      const { at } = hud.above.plates[1]!;
      this.write(step, at.x + 60 * s, at.y + 230 * s, { x: at.x, y: at.y + 80 * s }, -0.2);
    } else if (step === 'pull') this.write(step, grip.x + 120 * s, grip.y + 235 * s, { x: grip.x, y: grip.y + 60 * s }, 0.24);
    else if (below.depth > 0) {
      const { at } = hud.above.plates[0]!;
      this.write(step, at.x + 60 * s, at.y + 230 * s, { x: at.x, y: at.y + 80 * s }, -0.2);
    } else this.write(step, grip.x + 90 * s, grip.y + 250 * s, { x: grip.x, y: grip.y + 60 * s }, 0.24);
  }
  private write(step: Step, x: number, y: number, to: Spot, bow: number): void {
    const { hud } = this.set.house;
    if (this.line !== step) {
      this.wipe();
      this.line = step;
      this.written++;
    }
    hud.chalk.write(`trick ${step}`, TRICK_PROMPT[step], x, y, { size: 50 * hud.scale, to, bow });
  }
  private wipe(): void {
    if (this.line) this.set.house.hud.chalk.wipe(`trick ${this.line}`);
    this.line = null;
  }

  state(): Record<string, unknown> {
    const { inside } = this.set.game;
    return { trick: inside?.trick ?? null, line: this.line, written: this.written, roof: this.roof.state(), rope: this.rope.state(), clock: this.clock.state() };
  }
}
