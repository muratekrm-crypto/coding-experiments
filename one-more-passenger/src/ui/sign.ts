import { approach, Spring } from '../engine/spring.ts';
import { arc, ell, poly, type Painter } from '../render/ink.ts';
import { INK, mix, PAPER, SUNFLOWER, TOMATO, TURQUOISE } from '../render/palette.ts';
import { KINDS, makeLook, PeopleView, restRing, type Kind, type Look, type PersonDraw } from '../render/people.ts';
import { oneOf } from '../render/gang.ts';
import { GOAL } from '../core/data/text.ts';
import { widthOf } from './prints.ts';
import { clamp01, lerp, numberWidth, outBack, printNumber, type Desk } from './kit.ts';
import { commas, type GoalView, type HudModel } from './model.ts';

/** The board: origin in its middle. */
const W = 272;
const H = 148;
const FLIP = 0.95;
const ROAD = 50;
/** Seconds that it shows what has come with the goal that has just been reached. */
const GOT = 3.8;

/**
 * The next goal, on a road sign that hangs in from the edge: the number, the name of the place, how many are missing now, with those who are aboard. A tin bus
 * rolls along its foot with every one of them towards the point of the arrow. Whoever waits there looks over the top; a part shows only its outline. When it has
 * been reached the board turns over and says who or what is new, in colour; and then it turns to the next goal.
 */
export class Sign {
  readonly at = { x: 1764, y: 206, top: 0, scale: 1 };
  readonly pauseAt = { x: 0, y: 0 };
  pauseHot = false;
  /** Behind the board. */
  readonly people = new PeopleView({ max: 2, boil: 0.5 });
  private goal: GoalView | null = null;
  private next: GoalView | null = null;
  /** The flourish: 0 at rest, else seconds of it. */
  private flip = 0;
  /** What has just been reached is shown, for so long still. */
  private got = 0;
  /** It has turned over to that side. */
  private turned = false;
  private aboard = -1;
  private share = 0;
  private readonly swing = new Spring(0, { freq: 1.1, damping: 0.13 });
  private readonly bounce = new Spring(0, { freq: 3.2, damping: 0.25 });
  private readonly peek = new Spring(0, { freq: 2.3, damping: 0.4 });
  private readonly pauseSwing = new Spring(0, { freq: 1.7, damping: 0.1 });
  private look: Look | null = null;
  private person: PersonDraw | null = null;
  private readonly glance = { x: 700, y: 560 };
  private bus = 0;
  private n = 100;

  update(dt: number, m: HudModel, lookAt: { x: number; y: number }): void {
    const g = m.goal;
    this.glance.x = lookAt.x;
    this.glance.y = lookAt.y;
    this.aboard = m.count;
    // Whoever goes into the bus has no eyes for it.
    if (!g) this.got = 0;
    if (this.got > 0 && this.flip === 0 && (this.got -= dt) <= 0) this.turnTo(g);
    else if (g?.id !== this.goal?.id && this.flip === 0 && this.got <= 0) {
      if (!this.goal) this.show(g);
      else {
        // With nobody and nothing to show for it, it goes on at once.
        if ((this.goal.who || this.goal.what) && g && g.best >= this.goal.at) this.got = GOT;
        this.turnTo(this.got > 0 ? this.goal : g);
      }
    } else if (g && this.goal && g.id === this.goal.id && this.got <= 0) {
      if (g.best > this.goal.best) {
        this.bounce.kick(-2.2);
        this.bus = 1;
      }
      this.goal = g;
      this.share = g.open ? g.share : clamp01(m.count / g.at);
    }
    if (this.flip > 0) {
      const before = this.flip;
      this.flip += dt;
      if (before < FLIP * 0.6 && this.flip >= FLIP * 0.6) {
        this.show(this.next);
        this.turned = this.got > 0;
        this.rolled = 0;
      }
      if (this.flip >= FLIP) this.flip = 0;
    }
    this.bus = Math.max(0, this.bus - dt * 2);
    // On the open road it never arrives.
    this.rolled = this.goal?.open ? (this.rolled + dt * 0.07) % 1 : approach(this.rolled, this.share, 0.16, dt);
    this.swing.step(dt);
    this.bounce.step(dt);
    this.peek.step(dt);
    this.pauseSwing.step(dt);
    this.pose(dt);
  }
  private rolled = 0;

  /** The board turns over, and then this is on it. */
  private turnTo(g: GoalView | null): void {
    this.next = g;
    this.flip = 1e-6;
    this.swing.kick(2.6);
    this.bounce.kick(-7);
    this.peek.target = 0;
    this.share = 1;
  }

  private show(g: GoalView | null): void {
    this.goal = g;
    this.share = g?.share ?? 1;
    const kind = g?.kinds.find((k): k is Kind => (KINDS as readonly string[]).includes(k));
    const group = g?.kinds.map(oneOf).find((l) => l !== null) ?? null;
    this.look = kind ? makeLook(kind, 11) : group;
    this.person = null;
    this.peek.target = 1;
  }

  /** Something shook the street. */
  shake(k: number): void {
    this.swing.kick(k * 0.5);
    this.pauseSwing.kick(-k * 1.4);
  }

  private turn(): number {
    return this.swing.value * 0.09 + 0.012;
  }

  private pose(dt: number): void {
    const s = this.at.scale;
    if (!this.look || !this.goal || this.peek.value < 0.03) {
      this.people.update([], dt);
      return;
    }
    const rest = 42 * s;
    if (!this.person) {
      const ray = restRing(this.look, rest);
      this.person = { look: this.look, mood: 'calm', crowd: false, legs: 0, arms: 'none', lookAt: this.glance, pose: { id: ++this.n, x: 0, y: 0, vx: 0, vy: 0, tilt: 0, rest, ray, squeeze: 0, wall: 0 } };
    }
    const p = this.person.pose;
    if (p.rest !== rest) {
      p.rest = rest;
      restRing(this.look, rest, p.ray as Float32Array);
    }
    const top = this.edge(PEEK_X);
    const up = this.peek.value;
    p.x = top.x;
    p.y = top.y + lerp(60, -16, up) * s;
    p.tilt = this.turn() + 0.05 * Math.sin(this.bounce.value);
    this.person.mood = this.turned ? 'paying' : up < 0.8 ? 'shocked' : this.share > 0.72 ? 'paying' : 'calm';
    // While the board turns, nobody is behind it.
    this.people.update(this.flip > 0 && this.flip < FLIP * 0.86 && this.flip > FLIP * 0.2 ? [] : [this.person], dt);
  }

  /** A place on the upper edge of the board. */
  private edge(x: number): { x: number; y: number } {
    const a = this.turn();
    const s = this.at.scale;
    const [px, py] = [x * s, (-H / 2 + this.bounce.value * 2) * s];
    return { x: this.at.x + px * Math.cos(a) - py * Math.sin(a), y: this.at.y + px * Math.sin(a) + py * Math.cos(a) };
  }

  hitPause(x: number, y: number): boolean {
    return Math.hypot(x - this.pauseAt.x, y - this.pauseAt.y) < 42 * this.at.scale;
  }

  draw(desk: Desk): void {
    const { back: b, backPrint: t, art } = desk;
    const s = this.at.scale;
    const a = this.turn();
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const { x: X, y: Y0 } = this.at;
    const Y = Y0 + this.bounce.value * 2 * s;
    const P = (x: number, y: number): [number, number] => [X + (x * cos - y * sin) * s, Y + (x * sin + y * cos) * s];

    const g = this.goal;
    if (!g) {
      // Nothing left to reach: only the small disc hangs there, on a long cord.
      this.drawPause(desk, [X + 104 * s, this.at.top - 10], (Y0 + 10 * s - this.at.top) / s);
      return;
    }
    // Two rods from above.
    for (const x of [-126, 128]) {
      const [x1, y1] = P(x, -H / 2 + 8);
      const rod = [x1 + 3 * s, y1 - 300 * s, x1, y1];
      b.ribbon(rod, 6 * s, INK);
      b.ribbon(rod, 2.6 * s, mix(PAPER, TURQUOISE, 0.35));
    }
    const part = g.parts[0];
    if (part && !(this.flip > FLIP * 0.2 && this.flip < FLIP * 0.86)) {
      const [px, py] = P(this.look ? -66 : 0, -H / 2 + lerp(10, -78, this.peek.value));
      const shows = this.turned;
      b.pic(art.pic[`${shows ? 'hang' : 'dark'}:${part}`] ?? art.pic['dark:']!, { x: px, y: py, rot: a, sx: s * 0.74 });
    }
    // The board turns over three times and is another one.
    let sx = 1;
    let zoom = 1;
    if (this.flip > 0) {
      const u = this.flip / FLIP;
      const w = (1 - (1 - u) ** 2.2) * Math.PI * 3;
      sx = Math.max(0.03, Math.abs(Math.cos(w)));
      zoom = 1 + 0.13 * Math.sin(u * Math.PI);
      for (let i = 0; i < 7; i++) {
        const r = outBack(clamp01(u * 1.5), 0.6) * (150 + 26 * (i % 2));
        const w2 = (i / 7) * Math.PI * 2 + 0.4;
        const k = Math.max(0, 1 - Math.abs(u - 0.45) * 2.2);
        desk.front.pic(art.pic.glint!, { x: X + Math.cos(w2) * r * s, y: Y + Math.sin(w2) * r * 0.72 * s, rot: u * 2, sx: 0.95 * k * s });
      }
    }
    const box = [-W / 2 - 14, -H / 2 - 14, W / 2 + 34, H / 2 + 16] as const;
    const got = this.turned;
    const print = desk.prints.get(`goal:${g.id}:${got}`, box, (p) => (g.open ? paintOpen(p, g.name) : got ? paintGot(p, g) : paintBoard(p, g)));
    t.pic(print, { x: X, y: Y, rot: a, sx: s * sx * zoom, sy: s * zoom });

    if (!g.open && !got && sx > 0.9) this.drawLeft(desk, P, a, s * zoom, g);

    // Hands over the edge. The board is a print and lies over this batch, so they go in front.
    if (this.look && this.peek.value > 0.6 && this.flip === 0) {
      const k = clamp01((this.peek.value - 0.6) / 0.4);
      for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
        const e = this.edge(PEEK_X + side * 48 + (i - 1) * 11);
        const y = e.y + (4 + 2 * (i === 1 ? 1 : 0)) * s * k;
        desk.front.ribbon([e.x, e.y - 7 * s, e.x, y + 4 * s], 7.6 * s * k, INK);
        desk.front.disc(e.x, y + 4 * s, 7.6 * s * k, INK);
        desk.front.ribbon([e.x, e.y - 7 * s, e.x, y + 4 * s], 4.6 * s * k, this.look.skin);
        desk.front.disc(e.x, y + 4 * s, 4.6 * s * k, this.look.skin);
      }
    }
    // The tin bus.
    if (sx > 0.9 && !got) {
      const r = clamp01(this.rolled);
      const [bx, by] = P(lerp(-W / 2 + 40, W / 2 - 40, r), ROAD + 9 - Math.abs(Math.sin(desk.time * 22)) * 3 * this.bus);
      desk.front.pic(art.pic.toy!, { x: bx, y: by, rot: a + 0.02 * Math.sin(desk.time * 3), sx: s * 0.92 * (g.open ? clamp01(Math.min(r, 1 - r) * 9) : 1) });
    }
    this.drawPause(desk, P(W / 2 - 26, H / 2 - 4), 48);
  }

  /** How many are missing, with those who are aboard: with each one that gets in it is one less. */
  private drawLeft(desk: Desk, P: (x: number, y: number) => [number, number], rot: number, s: number, g: GoalView): void {
    const left = Math.max(1, g.at - Math.max(0, this.aboard));
    const text = left < 1e4 ? commas(left) : `${Math.round(left / 1000)}K`;
    const { at } = numberOf(g);
    const room = W / 2 - 24 - at;
    const word = widthOf(GOAL.more, 27, 'Tabela Display');
    const k = Math.min(1, room / (numberWidth(desk.art, text, 32) + 6 + word));
    const y = -14;
    const [x0, y0] = P(at, y);
    printNumber(desk, 'n', text, x0, y0, 32 * k * s, s, { rot, color: SUNFLOWER });
    const [x1, y1] = P(at + (numberWidth(desk.art, text, 32) + 6) * k, y);
    desk.backPrint.pic(desk.prints.get('more', [-6, -30, word + 8, 12], (p) => void p.text(GOAL.more, 0, 0, 27, SUNFLOWER, { align: 'left', shadow: 2.2 })), { x: x1, y: y1, rot, sx: s * k });
  }

  private drawPause(desk: Desk, [x0, y0]: readonly [number, number], cord: number): void {
    const { back: b, art } = desk;
    const s = this.at.scale;
    const a = this.pauseSwing.value * 0.2;
    const long = cord * s;
    const [x1, y1] = [x0 + Math.sin(a) * long, y0 + Math.cos(a) * long];
    this.pauseAt.x = x1;
    this.pauseAt.y = y1;
    b.ribbon([x0, y0, x1, y1], 2.6 * s, INK);
    b.pic(art.pic.pause!, { x: x1, y: y1, rot: -a, sx: s * (this.pauseHot ? 1.12 : 0.98) });
  }
}

/** Where people look over the board. */
const PEEK_X = 58;

/** No number any more: the sun at the end of the road. */
function paintOpen(p: Painter, name: string): void {
  const [x1, y0] = [W / 2, -H / 2];
  paintTin(p);
  const [sx, sy] = [x1 - 54, 33];
  const sun = arc(sx, sy, 32, 32, Math.PI, Math.PI * 2, 9);
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (1.06 + 0.147 * i);
    p.line([sx + Math.cos(a) * 38, sy + Math.sin(a) * 38, sx + Math.cos(a) * 49, sy + Math.sin(a) * 49], 4.6, { color: SUNFLOWER, ends: [1, 0.4] });
  }
  p.solid([...sun, sx + 32, sy, sx - 32, sy], SUNFLOWER, 4.5, { shade: 0.6 });
  // In two lines, of which the second is short: the sun has the rest.
  const words = name.split(' ');
  const half = Math.ceil(words.length / 2);
  [words.slice(0, half).join(' '), words.slice(half).join(' ')].forEach((line, i) => {
    const size = Math.min(40, (40 * (W - 136)) / widthOf(line, 40, 'Tabela Display'));
    p.text(line, -W / 2 + 22, y0 + 45 + 39 * i, size, i ? SUNFLOWER : PAPER, { align: 'left', shadow: 3 });
  });
  p.flecks(-W / 2, y0, W, H, 0.7);
}

/** Height of the number: the frame above it stays free. */
const NUMBER = 66;

/** The number on the board, and where what is written beside it begins: that keeps its size as long as it can, the number gives way. */
function numberOf(g: GoalView): { text: string; size: number; at: number } {
  const text = commas(g.at);
  const least = widthOf(`${g.at < 1e4 ? commas(g.at) : `${Math.round(g.at / 1000)}K`} ${GOAL.more}`, 25, 'Tabela Display');
  const size = NUMBER * Math.min(1, (W - 62 - least) / widthOf(text, NUMBER, 'Tabela Display'));
  return { text, size, at: -W / 2 + 38 + widthOf(text, size, 'Tabela Display') };
}

function paintBoard(p: Painter, g: GoalView): void {
  const [x0, x1, y0] = [-W / 2, W / 2, -H / 2];
  paintTin(p);
  const { text, size } = numberOf(g);
  p.text(text, x0 + 26, -13 + (size - NUMBER) * 0.36, size, PAPER, { align: 'left', shadow: 3.6 });
  const name = 26 * Math.min(1, (W - 46) / widthOf(g.name, 26));
  p.text(g.name, x0 + 26, 19, Math.max(20, name), PAPER, { font: 'Tabela Text', align: 'left' });
  for (const [x, y] of [[x0 + 18, y0 + 20], [x1 - 36, y0 + 18]] as const) p.blot(ell(x, y, 3));
  p.flecks(x0, y0, W, H, 0.7);
}

/** The other side: who gets in from now on, or what hangs in the shop. */
function paintGot(p: Painter, g: GoalView): void {
  const [x0, y0] = [-W / 2, -H / 2];
  paintTin(p, SUNFLOWER);
  const lines: [string, number, boolean][] = [];
  if (g.who) lines.push([g.who, 34, true]);
  // Where it is comes first, in letters as large as the thing itself.
  if (g.what) lines.push(...(g.who ? [[`${GOAL.at} ${g.what}`, 34, true] as [string, number, boolean]] : ([[g.what, 34, true], [GOAL.shop, 28, true]] as [string, number, boolean][])));
  p.text(GOAL.got, x0 + 22, y0 + 48, 40, TOMATO, { align: 'left', shadow: 0 });
  let y = y0 + 48;
  for (const [text, most, head] of lines) {
    const font = head ? 'Tabela Display' : 'Tabela Text';
    const size = Math.min(most, (most * (W - 44)) / widthOf(text, most, font));
    y += head ? 38 : 32;
    p.text(text, x0 + 22, y, size, INK, { font, align: 'left' });
  }
  p.flecks(x0, y0, W, H, 0.7);
}

/** The tin itself, with the road along its foot. */
function paintTin(p: Painter, color = TURQUOISE): void {
  const [x0, x1, y0, y1] = [-W / 2, W / 2, -H / 2, H / 2];
  const shape = poly(x0, y0 + 2, x1 - 20, y0, x1 + 16, 4, x1 - 22, y1, x0 + 2, y1 - 2);
  p.solid(shape, color, 7.5, { shade: 0.4 });
  p.line(poly(x0 + 10, y0 + 12, x1 - 25, y0 + 10, x1 + 3, 4, x1 - 27, y1 - 11, x0 + 12, y1 - 12), 3.6, { closed: true, press: 0, color: PAPER });
  if (color !== TURQUOISE) return;
  // Road for the tin bus.
  const road = poly(x0 + 14, ROAD - 15, x1 - 4, ROAD - 15, x1 - 25, y1 - 13, x0 + 14, y1 - 14);
  p.fill(road, mix(TURQUOISE, INK, 0.5), { slip: 0, under: null });
  for (let x = x0 + 24; x < x1 - 40; x += 24) p.line([x, ROAD + 3, x + 12, ROAD + 3], 3, { color: PAPER, ends: [1, 1] });
  // A flag where the road ends.
  p.line([x1 - 34, ROAD + 9, x1 - 34, ROAD - 26], 4, { ends: [1, 1] }).fill(poly(x1 - 34, ROAD - 27, x1 - 14, ROAD - 20, x1 - 34, ROAD - 12), SUNFLOWER, { slip: 0.3, under: null }).line(poly(x1 - 34, ROAD - 27, x1 - 14, ROAD - 20, x1 - 34, ROAD - 12), 3, { closed: true, press: 0 });
}
