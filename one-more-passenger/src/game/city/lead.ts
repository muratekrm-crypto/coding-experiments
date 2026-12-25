import type { CityGlance, Game, GameEvent } from '../../core/index.ts';
import { EXHALE } from '../../core/breath.ts';
import { RULE } from '../../core/data/act4.ts';
import { InkBatch } from '../../render/ink.ts';
import { INK, mix, PAPER, SUNFLOWER, TOMATO, TURQUOISE } from '../../render/palette.ts';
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
/** On the drum: here the ring has closed. The rules take a little more on both sides, see `drum` there. */
const BEAT = EXHALE + 0.045;
const LATE = 0.13;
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
  /** Seconds since the last shove on the drum, and since the last one beside it, and how many were lost by that. */
  private hit = 9;
  private miss = 9;
  private fell = 0;
  /** Where the drum hangs, and its scale. */
  stand: () => Spot & { s: number } = () => ({ x: 0, y: 0, s: 1 });
  /** And where it is now, if there is one. */
  beats: Spot | null = null;
  /** The rule here has been understood: then only what one needs in every round stays. */
  known: () => boolean = () => false;

  constructor(private readonly giant: Colossus, private readonly feel: Feel) {
    this.ink.boil = 0;
  }
  reset(): void {
    this.hurt = this.hit = this.miss = 9;
    this.view.visible = false;
  }
  note(e: GameEvent): void {
    if (e.type !== 'gesture') return;
    if (e.what === 'faster') this.hit = 0;
    else if (e.what === 'stumbles') [this.miss, this.fell] = [0, Math.round(e.n * RULE.band.most)];
  }
  /** Not like that: the fields say so. */
  refuse(): void {
    this.hurt = 0;
  }

  frame(dt: number, game: Game, city: CityGlance | null): void {
    this.time += dt;
    this.hurt += dt;
    this.hit += dt;
    this.miss += dt;
    const { giant, ink } = this;
    const on = !!city?.giant && giant.state === 'stands' && game.bus.phase === 'board' && !city.jam;
    this.view.visible = on;
    this.beats = null;
    if (!on) return;
    ink.begin(0, 0);
    if (city.rules.includes('stamps')) this.fields(city);
    if (city.rules.includes('floors')) this.roof(game, city);
    if (city.rules.includes('wave')) this.rounds(game, city);
    if (city.rules[0] === 'band') this.drum(game, city);
    if (city.rules[0] === 'soap') this.bubble(game, city);
    if (city.rules[0] === 'carpet') this.carpet(city);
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

  /**
   * The drum of the wedding, always at the same place in the sky, clear of the giant, the number and the words, so that nobody needs ears for it: a ring closes round it and has arrived on the beat, the stick comes down with it, and as
   * long as a shove counts the skin is yellow. Under it as many places as the band has gears; each shove on the drum lights one, one beside it puts out half of them.
   */
  private drum(game: Game, city: CityGlance): void {
    const { ink, hit, miss } = this;
    const at = this.stand();
    const { most } = RULE.band;
    const n = Math.round((city.rule.band ?? 0) * most);
    const { phase } = game.breath;
    const r = 62 * at.s;
    const [x, y] = [at.x + (miss < 0.4 ? 10 * Math.sin(miss * 60) * (1 - miss / 0.4) : 0), at.y];
    this.beats = { x, y };
    const now = phase >= EXHALE - 0.06 && phase <= EXHALE + LATE;
    // Until the beat, 1..0, and since then.
    const wait = (((BEAT - phase) % 1) + 1) % 1;
    const since = 1 - wait;
    const knock = Math.max(0, 1 - since / 0.12);
    if (wait < 0.62) {
      const ring = r + (10 + 130 * wait) * at.s;
      const w = 7 + 6 * (1 - wait / 0.62);
      this.circle(x, y, ring, w + 9, INK);
      this.circle(x, y, ring, w, now ? SUNFLOWER : PAPER);
    }
    // The stick waits up there and falls with the ring.
    const lift = wait < 0.16 ? wait / 0.16 : clamp01((since - 0.03) / 0.3);
    const a = -0.95 - 0.75 * lift;
    const [hx, hy] = [x + r * 0.2, y - r * 0.12];
    const [gx, gy] = [x + r * 1.75, y + r * 0.55];
    const long = Math.hypot(hx - gx, hy - gy);
    const turn = Math.atan2(hy - gy, hx - gx) + (a + 0.95) * -0.9;
    const k = 1 + 0.12 * knock + (hit < 0.3 ? 0.14 * Math.sin((hit / 0.3) * Math.PI) : 0);
    ink.disc(x, y, r * k + 8, INK);
    ink.disc(x, y, r * k, TOMATO);
    ink.disc(x, y, r * k * 0.8 + 4, INK);
    ink.disc(x, y, r * k * 0.8, now ? SUNFLOWER : PAPER);
    const [ex, ey] = [gx + long * Math.cos(turn), gy + long * Math.sin(turn)];
    for (const [w, c, ball] of [[19, INK, 21], [9, mix(PAPER, TOMATO, 0.25), 14]] as const) {
      ink.ribbon([gx, gy, ex, ey], w, c);
      ink.disc(ex, ey, ball, c);
    }
    for (let i = 0; i < most; i++) {
      const [px, py] = [x + (i - (most - 1) / 2) * 34 * at.s, y + r + 40 * at.s];
      const lit = i < n;
      const fresh = lit && i === n - 1 && hit < 0.35 ? 1 + 0.7 * Math.sin((hit / 0.35) * Math.PI) : 1;
      const lost = !lit && i < this.fell && miss < 0.6;
      const drop = lost ? 90 * miss * miss : 0;
      ink.disc(px, py, 12 * fresh + 5, INK);
      ink.disc(px, py, 12 * fresh, lit ? (i === most - 1 ? TOMATO : SUNFLOWER) : mix(PAPER, INK, 0.45));
      if (lost) {
        ink.disc(px, py + drop, 14 * (1 - miss / 0.6) + 4, INK);
        ink.disc(px, py + drop, 14 * (1 - miss / 0.6), TOMATO);
      }
    }
  }
  /**
   * At the bathhouse, for as long as the hand holds: a soap bubble grows into its ring, all through their breath out and into the next one in. When it fills the ring it is
   * yellow and trembles: let go. After that it is too late, and it bursts.
   */
  private bubble(game: Game, city: CityGlance): void {
    const { hand } = game.bus;
    const held = hand !== null && hand.held > 0;
    if (!held) return void (this.blown = this.full = 0);
    const { ink, time } = this;
    const { x, y, s } = this.stand();
    this.beats = { x, y };
    const { phase } = game.breath;
    const { from, to } = RULE.soap;
    const ready = city.rule.sticks === true;
    // How far it is until they are full of air again, in breaths.
    const wait = (((from - phase) % 1) + 1) % 1;
    if (ready) this.full = 1;
    if (this.blown === 0) this.blown = Math.max(0.2, wait);
    const late = this.full > 0 && !ready;
    if (this.full > 0 && late && phase > to + 0.12) this.blown = this.full = 0;
    const big = 104 * s;
    const u = this.full > 0 ? 1 : clamp01(1 - wait / this.blown);
    const color = ready ? SUNFLOWER : late ? mix(PAPER, TOMATO, 0.6) : mix(PAPER, TURQUOISE, 0.45);
    this.ring({ x, y }, big, ready ? SUNFLOWER : PAPER, 8 * s, 0);
    if (late) return void this.pops(x, y, big, s, clamp01((phase - to) / 0.12));
    const r = Math.max(8, big * (0.16 + 0.76 * u)) * (ready ? 1 + 0.04 * Math.sin(time * 30) : 1);
    ink.disc(x, y, r + 6 * s, INK);
    ink.disc(x, y, r, color);
    ink.disc(x - r * 0.36, y - r * 0.4, r * 0.18, PAPER);
    ink.disc(x - r * 0.08, y - r * 0.6, r * 0.09, PAPER);
  }
  /** How long this one has to grow, in breaths, and whether it was full. */
  private blown = 0;
  private full = 0;
  private pops(x: number, y: number, r: number, s: number, u: number): void {
    for (let i = 0; i < 9; i++) {
      const a = i * 0.698 + 0.2;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      const [near, far] = [r * (0.45 + 0.5 * u), r * (0.75 + 0.45 * u)];
      for (const [w, color] of [[15, INK], [7, PAPER]] as const) this.ink.ribbon([x + c * near, y + d * near, x + c * far, y + d * far], w * s * (1 - 0.6 * u), color);
    }
  }

  /** At the bazaar: a carpet lies there as long as one shove has just rolled it out, and rolls itself up again. While there is any of it the next one glides. */
  private carpet(city: CityGlance): void {
    const u = city.rule.carpet ?? 0;
    if (u <= 0) return;
    const { ink, time } = this;
    const { x, y, s } = this.stand();
    this.beats = { x, y };
    const [long, high] = [330 * s, 58 * s];
    const x0 = x - long / 2;
    const end = x0 + long * u;
    const wide = (a: number, b: number, h: number, color: number): void => ink.ribbon([a, y, b, y], h, color);
    const hop = 1 + 0.06 * Math.sin(time * 22);
    wide(x0 - 7 * s, x0 + long + 7 * s, high + 14 * s, INK);
    wide(x0, x0 + long, high, mix(PAPER, INK, 0.45));
    wide(x0, Math.max(x0 + 1, end), high, TOMATO);
    for (let i = 0; i < 6; i++) {
      const at = x0 + (i + 0.5) * (long / 6);
      if (at > end - 10 * s) break;
      for (const [w, color] of [[24, SUNFLOWER], [11, TURQUOISE]] as const) ink.disc(at, y, (w / 2) * s * 1.2, color);
    }
    // What is rolled up.
    const r = (30 + 14 * (1 - u)) * s * hop;
    ink.disc(end, y - 4 * s, r + 7 * s, INK);
    ink.disc(end, y - 4 * s, r, SUNFLOWER);
    ink.disc(end, y - 4 * s, r * 0.62, TOMATO);
    ink.disc(end, y - 4 * s, r * 0.28, INK);
  }
  private circle(x: number, y: number, r: number, w: number, color: number): void {
    const line: number[] = [];
    for (let i = 0; i <= 40; i++) line.push(x + r * Math.cos((i * Math.PI) / 20), y + r * Math.sin((i * Math.PI) / 20));
    this.ink.ribbon(line, w, color);
  }
}
