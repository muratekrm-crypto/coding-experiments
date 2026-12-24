import { approach } from '../engine/spring.ts';
import { InkBatch } from '../render/ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO } from '../render/palette.ts';
import type { Sound } from './sound.ts';
import type { Spot, Stage } from './stage.ts';

/** Where in the belly, as the core names it. */
const PLACE = { x: 0.43, y: 0.56 } as const;
/** Seconds from one knock to the next. */
const EVERY = 3.4;
const GLOW = mix(SUNFLOWER, PAPER, 0.35);
const ROOM = mix(SUNFLOWER, TOMATO, 0.3);
const BRASS = mix(SUNFLOWER, mix(TOMATO, INK, 0.4), 0.25);

/**
 * After two thousand: somewhere among them a light goes on, no larger than a head. A window. Somebody stands in it, small as a thumb,
 * and knocks. That is all that Act II says about Act III.
 *
 * ATTACH (Act III): the way in begins here; `at` is its place on the screen.
 */
export class Knock {
  /** 0 = dark … 1 = there. */
  private there = 0;
  private want = 0;
  private time = 0;
  private last = -1;
  private struck = 9;
  /** The pointer is on it. */
  hot = false;
  private warm = 0;
  private pressed = 9;
  private readonly ink = new InkBatch(null, 'knock');

  constructor(private readonly stage: Stage, private readonly sound: Sound) {
    this.ink.boil = 0.5;
  }

  /** `at once` = it has been there for a while. */
  light(now: boolean): void {
    this.want = 1;
    if (now) this.there = 1;
    this.time = now ? 1 : EVERY - 0.5;
    this.last = Math.floor(this.time / EVERY);
  }
  dark(): void {
    this.want = this.there = 0;
    this.hot = false;
  }
  get on(): boolean {
    return this.want > 0;
  }
  /** On the screen. */
  get at(): Spot {
    const { dough } = this.stage;
    return dough.on ? dough.see(dough.spot(PLACE.x, PLACE.y)) : { x: 960, y: 540 };
  }

  /** Is this place of the screen on it? Generous: it is no larger than a head. */
  hit(x: number, y: number): boolean {
    if (!this.on || this.there < 0.5 || !this.stage.dough.on || this.stage.crowd.game.bus.phase === 'burst') return false;
    const { at } = this;
    return Math.hypot(x - at.x, y - at.y) < Math.max(46, 62 * this.stage.scale);
  }
  /** Somebody has pressed it: it goes in, and they knock back at once. Returns false if they have only just done so. */
  answer(): boolean {
    if (this.pressed < 0.5) return false;
    this.pressed = 0;
    this.time = Math.ceil(this.time / EVERY) * EVERY;
    return true;
  }

  frame(dt: number): void {
    const { stage, ink: b } = this;
    const { dough } = stage;
    const limp = stage.crowd.game.bus.phase === 'burst';
    b.view.visible = false;
    if (!this.want || !dough.on || limp) return;
    if (b.view.parent !== dough.over) dough.over.addChild(b.view);
    this.time += dt;
    this.there = approach(this.there, 1, 0.25, dt);
    this.struck += dt;
    this.pressed += dt;
    this.warm = approach(this.warm, this.hot ? 1 : 0, 0.05, dt);
    const n = Math.floor(this.time / EVERY);
    if (n !== this.last && dt > 0) {
      this.last = n;
      this.struck = 0;
      const quiet = stage.crowd.game.bus.phase !== 'board' ? -10 : -2;
      for (const [i, at] of [0, 0.17, 0.34].entries()) this.sound.play('glass', { force: 0.12 + 0.05 * i, x: this.at.x, delay: at, gain: quiet });
      for (const at of [0, 0.17, 0.34]) this.sound.play('davul', { deep: false, force: 0.35, x: this.at.x, delay: at, gain: quiet });
      if (n % 3 === 0) {
        const p = dough.spot(PLACE.x, PLACE.y);
        dough.look(p.x, p.y, 1.3);
      }
    }
    const p = dough.spot(PLACE.x, PLACE.y);
    const [x, y] = [p.x / stage.k, p.y / stage.k];
    const tap = this.struck < 0.5 ? Math.max(0, Math.sin((this.struck / 0.17) * Math.PI * 2)) : 0;
    const push = this.pressed < 0.4 ? Math.sin((this.pressed / 0.4) * Math.PI) : 0;
    const k = this.there * (1 + 0.05 * tap + 0.14 * this.warm - 0.2 * push);
    const r = 35 * k;
    b.view.visible = true;
    b.begin(x, y);
    // Light falls out of it, over the hats of the others.
    const beam = 0.2 + 0.16 * this.warm + 0.05 * Math.sin(this.time * 5) + 0.12 * tap;
    for (const [far, a] of [[118, 0.5], [84, 0.8], [58, 1]] as const) {
      const s: number[] = [];
      for (let i = 0; i < 18; i++) s.push(x + Math.cos(i * 0.349) * far * k, y + Math.sin(i * 0.349) * far * k);
      b.area(s, GLOW, undefined, beam * a);
    }
    b.disc(x, y, r + 9 * k, INK);
    b.disc(x, y, r + 5 * k, BRASS);
    b.disc(x, y, r - 1, INK);
    b.disc(x, y, r - 4 * k, ROOM);
    b.disc(x - 9 * k, y - 11 * k, 9 * k, GLOW);
    for (let i = 0; i < 6; i++) b.disc(x + Math.cos(i * 1.047 + 0.5) * (r + 2 * k), y + Math.sin(i * 1.047 + 0.5) * (r + 2 * k), 1.8 * k, INK);
    // Somebody: hat, head, shoulders, and an arm that waves between two knocks.
    const wave = this.struck < 0.55 ? 0 : 0.5 * Math.sin(this.time * 9);
    const hop = 1.5 * Math.abs(Math.sin(this.time * 4.5)) * k;
    const by = y + 6 * k - hop;
    b.area([x - 13 * k, y + 26 * k, x - 11 * k, by + 8 * k, x, by + 5 * k, x + 11 * k, by + 8 * k, x + 13 * k, y + 26 * k], INK);
    b.disc(x, by - 1 * k, 9 * k, INK);
    b.disc(x, by - 1 * k, 7 * k, mix(PINK, PAPER, 0.55));
    b.ribbon([x - 12 * k, by - 6 * k, x + 12 * k, by - 6 * k], 3.4 * k, INK);
    b.ribbon([x - 6 * k, by - 9 * k, x + 6 * k, by - 9 * k], 7 * k, INK);
    for (const s of [-1, 1]) b.disc(x + s * 3 * k, by - 0.5 * k, 1.3 * k, INK);
    const arm = this.struck < 0.55 ? [x + 9 * k, by + 11 * k, x + 17 * k, by + 4 * k, x + (15 - 4 * tap) * k, by - (6 + 2 * tap) * k] : [x + 9 * k, by + 11 * k, x + 17 * k, by + 2 * k, x + (17 + 9 * wave) * k, by - 11 * k];
    b.ribbon(arm, 5 * k, INK);
    // Knock, knock, knock.
    if (this.struck < 0.62) for (let i = 0; i < 3; i++) {
      const t = (this.struck - 0.17 * i) / 0.28;
      if (t <= 0 || t >= 1) continue;
      for (const a of [-1.1, -0.55, 0, 0.55]) {
        const [c, s] = [Math.cos(a - 0.5), Math.sin(a - 0.5)];
        const from = r + (16 + 26 * t) * k;
        const line = [x + c * from, y + s * from, x + c * (from + 17 * k), y + s * (from + 17 * k)];
        b.ribbon(line, [9 * (1 - t) * k, 5 * (1 - t) * k], INK);
        b.ribbon(line, [4.5 * (1 - t) * k, 2 * (1 - t) * k], PAPER);
      }
    }
    b.end(this.time);
  }
}
