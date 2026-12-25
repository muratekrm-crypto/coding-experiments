import type { CityGlance, Game } from '../../core/index.ts';
import { InkBatch } from '../../render/ink.ts';
import { INK, mix, PAPER, SUNFLOWER, TOMATO } from '../../render/palette.ts';
import type { Spot } from '../stage.ts';
import type { Feel } from './feel.ts';
import type { Colossus } from './giant.ts';

/** Seconds that it takes offence: something was tried without what it wants first. */
const HURT = 0.7;
/** 1, 2, 3 and an exclamation mark, drawn with a pen: x, y, … from the middle. */
const DIGITS: readonly (readonly (readonly number[])[])[] = [
  [[-0.22, -0.26, 0.06, -0.5, 0.06, 0, 0.06, 0.5]],
  [[-0.3, -0.28, -0.1, -0.5, 0.2, -0.46, 0.28, -0.2, 0, 0.14, -0.32, 0.48], [-0.32, 0.48, 0, 0.48, 0.34, 0.48]],
  [[-0.28, -0.42, 0.08, -0.5, 0.28, -0.28, 0.12, -0.06, -0.08, -0.03], [-0.08, -0.03, 0.2, 0.02, 0.32, 0.24, 0.1, 0.5, -0.3, 0.42]],
  [[0, -0.55, 0, -0.2, 0, 0.18]],
];
const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);

/**
 * What a place asks for, drawn on the giant itself before anybody has touched it: the empty fields of a form that wants to be stamped, the way
 * a roof can be pushed down, and how many rounds of a wave have been held. Everything else the giant shows by itself (`feel`).
 *
 * On the screen, under the hand.
 */
export class Lead {
  private readonly ink = new InkBatch(null, 'lead');
  readonly view = this.ink.view;
  private hurt = 9;
  private time = 0;
  /** The rule here has been understood: then only what one needs in every round stays. */
  known: () => boolean = () => false;

  constructor(private readonly giant: Colossus, private readonly feel: Feel) {
    this.ink.boil = 0;
  }
  reset(): void {
    this.hurt = 9;
    this.view.visible = false;
  }
  /** Not like that: the fields say so. */
  refuse(): void {
    this.hurt = 0;
  }

  frame(dt: number, game: Game, city: CityGlance | null): void {
    this.time += dt;
    this.hurt += dt;
    const { giant, ink } = this;
    const on = !!city?.giant && giant.state === 'stands' && game.bus.phase === 'board' && !city.jam;
    this.view.visible = on;
    if (!on) return;
    ink.begin(0, 0);
    if (city.rules.includes('stamps')) this.fields(city);
    if (city.rules.includes('floors')) this.roof(game, city);
    if (city.rules.includes('wave')) this.rounds(game, city);
    ink.end(this.time);
  }

  /** Dashed rings where a stamp is missing; the next one is the bright one. */
  private fields(city: CityGlance): void {
    const { giant, feel, time } = this;
    const free = feel.free(city.rule, giant.pose.door ?? 0);
    const upset = this.hurt < HURT ? 1 - this.hurt / HURT : 0;
    free.forEach((f, i) => {
      const p = giant.on(f.u, f.v);
      if (!p) return;
      const next = i === 0;
      const r = 70 * giant.unit * (1 - 0.3 * Math.min(1, giant.pose.door ?? 0)) * (1 + (next ? 0.07 * Math.sin(time * 6) : 0) + 0.35 * upset * Math.abs(Math.sin(upset * 9)));
      const color = upset > 0 ? mix(PAPER, TOMATO, 0.4 + 0.6 * upset) : next ? SUNFLOWER : PAPER;
      this.ring(p, r, color, next ? 9 : 7, time * (next ? 0.7 : 0.25) + i);
      this.cross(p, r * 0.3, color);
    });
  }
  private ring(p: Spot, r: number, color: number, w: number, turn: number): void {
    const { ink } = this;
    for (const [wide, c] of [[w + 8, INK], [w, color]] as const) for (let i = 0; i < 8; i++) {
      const a = turn + (i * Math.PI) / 4;
      const line: number[] = [];
      for (let e = 0; e <= 3; e++) line.push(p.x + r * Math.cos(a + e * 0.17), p.y + r * Math.sin(a + e * 0.17));
      ink.ribbon(line, wide, c);
      ink.disc(line[0]!, line[1]!, wide / 2, c);
      ink.disc(line[6]!, line[7]!, wide / 2, c);
    }
  }
  private cross(p: Spot, r: number, color: number): void {
    const { ink } = this;
    for (const [w, c] of [[14, INK], [7, color]] as const) {
      ink.ribbon([p.x - r, p.y, p.x, p.y, p.x + r, p.y], w, c);
      ink.ribbon([p.x, p.y - r, p.x, p.y, p.x, p.y + r], w, c);
    }
  }

  /** Arrows on its roof, down along the house: large while a floor can be folded. */
  private roof(game: Game, city: CityGlance): void {
    if (this.known() || (city.rule.floors ?? 0) >= 4 || game.bus.hand !== null) return;
    const { giant, ink, time } = this;
    const at = giant.roof();
    if (!at) return;
    const { phase } = game.breath;
    const now = phase > 0.64;
    const [c, s] = [Math.cos(at.angle), Math.sin(at.angle)];
    const size = (now ? 74 : 52) * Math.max(0.7, giant.unit * 1.3);
    for (let i = 0; i < 3; i++) {
      const t = ((time * (now ? 1.7 : 0.7) + i / 3) % 1);
      const far = -size * 0.1 + t * size * 2.4;
      const fade = clamp01(Math.sin(t * Math.PI) * 2);
      const k = size * (0.5 + 0.5 * fade);
      const line = [-1, 0, 0, 0.62, 1, 0].flatMap((v, e, all) => (e % 2 ? [] : [at.x + c * (far + all[e + 1]! * k) - s * v * k, at.y + s * (far + all[e + 1]! * k) + c * v * k]));
      const w = 20 * fade;
      if (w < 3) continue;
      const color = now ? SUNFLOWER : PAPER;
      for (const [wide, col] of [[w + 11, INK], [w, color]] as const) {
        ink.ribbon(line, wide, col);
        for (let e = 0; e < 6; e += 2) ink.disc(line[e]!, line[e + 1]!, wide / 2, col);
      }
    }
  }

  /** Rounds of the wave under this hand: three are good, and after that it gets dangerous. */
  private rounds(game: Game, city: CityGlance): void {
    const held = game.bus.hand !== null;
    if (!held && this.known()) return;
    const { giant, ink, time } = this;
    const at = giant.on(0.5, 0);
    if (!at) return;
    const laps = city.rule.laps ?? 0;
    const y = at.y - 34;
    for (let i = 0; i < 4; i++) {
      const lit = i < laps;
      const r = (lit ? 33 : 26) * (i === laps && held ? 1 + 0.16 * Math.sin(time * 9) : 1);
      const x = at.x + (i - 1.5) * 84;
      const last = i === 3;
      ink.disc(x, y, r + 6, INK);
      ink.disc(x, y, r, lit ? (last ? TOMATO : SUNFLOWER) : last ? mix(PAPER, TOMATO, 0.35) : PAPER);
      for (const line of DIGITS[i]!) ink.ribbon(line.map((v, e) => (e % 2 ? y : x) + v * r * 1.05), r * 0.24, INK);
      if (last) ink.disc(x, y + r * 0.5, r * 0.15, INK);
    }
  }
}
