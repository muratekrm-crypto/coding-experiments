import { AFTER, SHOUT } from '../core/data/text.ts';
import { DOUGH_AFTER, DOUGH_SHOUT } from '../core/data/text2.ts';
import { INSIDE_AFTER, INSIDE_SHOUT } from '../core/data/text3.ts';
import type { Game, GameEvent } from '../core/index.ts';
import { Spring } from '../engine/spring.ts';
import { LANE } from '../render/scene.ts';
import type { Hud, HudModel } from '../ui/index.ts';
import { JOINT, SCALE } from './camera.ts';
import { Cloth } from './cloth.ts';
import { Knock } from './knock.ts';
import { FLOOR } from './shape.ts';
import { widthOf } from '../ui/prints.ts';
import type { Sound } from './sound.ts';
import type { Speech } from './speech.ts';
import type { Stage } from './stage.ts';

/** Where the seams give, in the order in which they do: along the belly 0 = cab … 1 = door, up 0 = floor … 1 = roof. */
const SEAMS = [[0.12, 1], [0.86, 1], [0.38, 1], [1, 0.45], [0.62, 1], [0.2, 0], [0.98, 0.86], [0.8, 0]] as const;
/** What is left of the split for good, once the hundred have been reached. */
const SCAR = 0.42;

/**
 * The ends of the acts. The hundredth goes in, and what everybody has feared for half an hour happens the nice way: every seam splits at
 * once, and the tin still holds, just. What follows is in `leap.ts`. The two thousandth goes in, everybody cheers, and in the silence
 * after that somebody knocks, from inside: see `knock.ts`.
 *
 * ATTACH (Act III): the act that follows begins where `actDone` is handled below. From then on `goal` is no longer null, and the sign
 * finds its way back to numbers by itself.
 */
export class Finale {
  private readonly cloth = new Cloth();
  private readonly rip = new Spring(0, { freq: 1.9, damping: 0.3 });
  private readonly later: { at: number; fn: () => void }[] = [];
  private time = 0;
  /** Seconds since the hundredth; < 0 = not now. */
  private since = -1;
  readonly knock: Knock;
  /** The line under the road that says who is there: seconds left. */
  private calls = 0;

  constructor(private readonly stage: Stage, private readonly hud: Hud, private readonly sound: Sound, private readonly speech: Speech, private game: Game) {
    // Behind bus and people, before the houses.
    stage.room.addChildAt(this.cloth.view, 0);
    this.knock = new Knock(stage, sound);
  }

  private reached(id: string): boolean {
    return this.game.state.news.some((n) => n.what === 'milestone' && n.id === id);
  }
  private get over(): boolean {
    return this.reached('hundred');
  }
  /** The seams go on tearing. */
  tear(k: number): void {
    this.rip.target = Math.min(1, k);
    this.rip.kick(1.4);
  }

  reset(game: Game): void {
    this.game = game;
    this.later.length = 0;
    this.since = -1;
    this.speech.quiet = false;
    this.cloth.gone();
    this.rip.snap(this.over ? SCAR : 0);
    this.stage.rip = this.rip.value;
    this.calls = 0;
    this.hud.chalk.wipe('calls');
    this.hud.chalk.wipe('calls2');
    this.knock.dark();
    if (game.belly && !game.inside && this.reached('two-thousand')) this.knock.light(true);
  }

  after(seconds: number, fn: () => void): void {
    this.later.push({ at: this.time + seconds, fn });
  }

  note(e: GameEvent): void {
    if ('level' in e && e.level !== 0) return;
    if (e.type === 'milestone' && e.id === 'hundred') this.split();
    else if (e.type === 'milestone' && e.id === 'two-thousand') this.thousands();
    else if (e.type === 'milestone' && e.id === 'fifty-thousand') this.fifty();
    else if (e.type === 'actDone') {
      if (e.act === 'inside') this.after(0.55, () => this.cloth.hang('ferry'));
    } else if (e.type === 'act') {
      this.rip.target = 0;
      if (this.calls > 0) this.calls = 1e-6;
    }
    else if (e.type === 'phase' && e.phase === 'pull') {
      this.cloth.lift();
      this.speech.quiet = false;
    } else if (e.type === 'burst') {
      this.cloth.blow(1);
      this.later.length = 0;
      this.speech.quiet = false;
    }
  }

  /** The hundredth is in. */
  private split(): void {
    const { stage, hud, sound, speech } = this;
    const { fx, warp, rig, camera, crowd } = stage;
    this.since = 0;
    speech.quiet = true;
    hud.bubbles.hush();
    // Everybody holds still for a moment, then everything is slow.
    warp.hitStop(0.14);
    this.after(0.02, () => warp.slow(0.32, 0.85));
    this.rip.target = 1;
    this.rip.kick(3);
    const { w, h } = crowd.body;
    SEAMS.forEach(([u, v], i) => this.after(0.04 + 0.055 * i, () => {
      const [x, y] = [(-w * u + rig.x) * SCALE + JOINT, (FLOOR - h * v + rig.sag.value) * SCALE + LANE];
      const out = Math.atan2(v < 0.2 ? 1 : v > 0.9 ? -1 : 0, u > 0.95 ? -1 : 0);
      fx.pop(x, y, 'dull', { angle: out });
      fx.rivet(x, y, out + 0.4, { ground: LANE + 10 });
      fx.rivet(x, y, out - 0.4, { ground: LANE + 10 });
      rig.sag.kick(i % 2 ? 90 : -120);
      stage.shake.add(0.12);
      sound.play(i % 2 ? 'rivet' : 'stretch', { x: stage.toScreen(x, y).x, strain: 0.5 + 0.06 * i });
    }));
    const c = stage.lane(-w / 2, FLOOR - h / 2);
    this.after(0.5, () => {
      const at = stage.toScreen(c.x, c.y);
      fx.stamp(SHOUT.hundred, at.x, at.y - 30, { grade: 3, size: 1.12, hold: 1.5, tilt: -0.05 });
      fx.confetti(170);
      camera.kick(-4, c.x, c.y);
      rig.sag.kick(-420);
      crowd.acting.happen(crowd.inside, -w / 2, FLOOR - h / 2, 2600, 'paying', 3.4, 2600);
      sound.play('applause', { people: 40, time: 2.6, x: 900 });
      this.rip.target = SCAR;
      this.cloth.hang('hundred');
    });
    for (let i = 0; i < 26; i++) this.after(0.7 + 0.075 * i, () => {
      const list = [...crowd.people.values()].filter((p) => p.role === 'aboard' && p.kind !== 'cat');
      const p = list[(i * 37) % Math.max(1, list.length)];
      if (!p) return;
      const at = stage.lane(p.bean.x, p.bean.y + p.bean.a * 0.4);
      fx.clap(at.x, at.y, 0.95);
    });
    this.after(1.2, () => fx.confetti(90));
    this.after(2.5, () => {
      speech.quiet = false;
      speech.driver(AFTER.driver, { hold: 2.4 });
    });
  }

  /** The two thousandth is in. */
  private thousands(): void {
    const { stage, hud, sound, speech, knock } = this;
    const { fx, warp, rig, camera, dough } = stage;
    this.since = 0;
    speech.quiet = true;
    hud.bubbles.hush();
    warp.hitStop(0.16);
    this.after(0.02, () => warp.slow(0.32, 0.85));
    dough.belly?.bump(900);
    rig.sag.kick(-300);
    this.after(0.45, () => {
      const c = dough.see(dough.spot(0.5, 0.5));
      const l = dough.lane(dough.spot(0.5, 0.5));
      fx.stamp(DOUGH_SHOUT.twoThousand, c.x, c.y - 30, { grade: 3, size: 1.1, hold: 1.6, tilt: -0.05 });
      fx.confetti(190);
      camera.kick(-4, l.x, l.y);
      dough.belly?.bump(700);
      sound.play('applause', { people: 40, time: 3, x: 900 });
      sound.play('wobble', { size: 1, force: 1, x: 900 });
      this.cloth.hang('thousands');
    });
    for (let i = 0; i < 3; i++) this.after(0.7 + 0.9 * i, () => {
      dough.wave = 0;
      if (i) fx.confetti(70);
    });
    for (let i = 0; i < 24; i++) this.after(0.8 + 0.09 * i, () => {
      const p = dough.lane(dough.spot(0.1 + 0.8 * ((i * 0.618) % 1), 0.2 + 0.6 * ((i * 0.38) % 1)));
      fx.clap(p.x, p.y, 0.95);
    });
    // Then it is quiet, and somebody knocks.
    this.after(3.9, () => {
      knock.light(false);
      const p = dough.spot(0.43, 0.56);
      dough.look(p.x, p.y, 4.5);
    });
    this.after(4.9, () => (this.calls = 6));
    this.after(5.6, () => (speech.quiet = false));
  }

  /** The fifty thousandth is in: from here on the street is too small. */
  private fifty(): void {
    const { stage, hud, sound, speech } = this;
    const { fx, warp, rig, camera, dough } = stage;
    this.since = 0;
    speech.quiet = true;
    hud.bubbles.hush();
    warp.hitStop(0.16);
    this.after(0.02, () => warp.slow(0.32, 0.85));
    dough.belly?.bump(900);
    rig.sag.kick(-300);
    this.after(0.45, () => {
      const v = stage.app.visible;
      const l = dough.lane(dough.spot(0.5, 0.5));
      fx.stamp(INSIDE_SHOUT.fiftyThousand, v.x + v.width / 2, v.y + v.height * 0.46, { grade: 3, size: 1.15, hold: 1.7, tilt: -0.05 });
      fx.confetti(200);
      camera.kick(-4, l.x, l.y);
      sound.play('applause', { people: 40, time: 3.4, x: 900 });
      sound.play('wobble', { size: 1, force: 1, x: 900 });
    });
    for (let i = 0; i < 4; i++) this.after(0.7 + 0.8 * i, () => {
      dough.wave = 0;
      if (i) fx.confetti(70);
    });
    this.after(4.2, () => {
      speech.quiet = false;
      speech.driver(INSIDE_AFTER.driver, { hold: 2.8 });
    });
  }

  /** One line of chalk, with an arrow to the window. */
  private call(dt: number): void {
    if (this.calls <= 0) return;
    const { hud, stage, knock } = this;
    // Where the pot of a mood stands is no room for chalk: later, then.
    const busy = this.game.mood !== null;
    if (!busy) this.calls -= dt;
    if (busy) {
      hud.chalk.wipe('calls');
      return hud.chalk.wipe('calls2');
    }
    if (this.calls <= 0) {
      hud.chalk.wipe('calls');
      return hud.chalk.wipe('calls2');
    }
    const s = hud.scale;
    const v = stage.app.visible;
    const { x, y } = knock.at;
    // On the road beside the board, on two lines: under the belly the board would hide it.
    const cut = DOUGH_AFTER.note.indexOf(' ', DOUGH_AFTER.note.length / 2);
    const lines = [DOUGH_AFTER.note.slice(0, cut), DOUGH_AFTER.note.slice(cut + 1)] as const;
    const left = v.x + 30 * s;
    const beside = Math.min(hud.shelf.rect.x, v.x + v.width) - 30 * s - left;
    // A narrow window has no room there: above the board, then.
    const above = beside < 300 * s;
    const room = above ? v.width - 60 * s : beside;
    const size = Math.min(48 * s, (48 * s * room) / Math.max(...lines.map((l) => widthOf(l, 48 * s, 'Tabela Display'))));
    const foot = (above ? hud.shelf.rect.y - 14 * s : v.y + v.height) - 22 * s;
    hud.chalk.write('calls', lines[0], left, foot - size * 1.02, { size, align: 'left', rot: -0.012, to: { x: x - 34 * s, y: y + 56 * s }, bow: 0.16 });
    hud.chalk.write('calls2', lines[1], left + 4 * s, foot, { size, align: 'left', rot: -0.012 });
  }

  /** Once there is nothing left to reach the sign shows the open road. */
  shape(m: HudModel): HudModel {
    if (!m.goal && this.over) m.goal = { id: 'road', at: 0, name: this.game.inside ? INSIDE_AFTER.name : this.game.belly ? DOUGH_AFTER.name : AFTER.name, best: this.game.state.best, share: 1, kinds: [], parts: [], open: true };
    return m;
  }

  frame(dt: number): void {
    this.time += dt;
    if (this.since >= 0) this.since += dt;
    for (let i = this.later.length - 1; i >= 0; i--) {
      const l = this.later[i]!;
      if (this.time < l.at) continue;
      this.later.splice(i, 1);
      l.fn();
    }
    this.rip.step(dt);
    this.stage.rip = Math.max(0, this.rip.value);
    this.hang(dt);
    this.call(dt);
    this.knock.frame(dt);
  }

  /** Between the cord and the dream if there is room, else below them. The belly fills that place: there it hangs in the sky before it. */
  private hang(dt: number): void {
    const { stage, hud, cloth } = this;
    const s = hud.scale;
    const v = stage.app.visible;
    const [w] = cloth.size(cloth.writing ?? 'road');
    const [a, b] = [hud.cord.grip.x + 96 * s, hud.sign.at.x - 520 * s];
    const { dough } = stage;
    if (dough.on) {
      const side = dough.see(dough.spot(1, 0.5)).x - 16 * s;
      const left = v.x + 26 * s;
      const at = stage.base((left + side) / 2, v.y + 292 * s);
      return cloth.update(dt, at.x, at.y, Math.min(s, (side - left) / w) / stage.still);
    }
    const beside = b - a > 440 * s;
    const mid = beside ? (a + b) / 2 : v.x + v.width / 2;
    const k = Math.min(s, (beside ? b - a : v.width - 60) / w);
    const at = stage.base(mid, v.y + (beside ? 20 : 300) * s);
    cloth.update(dt, at.x, at.y, k / stage.still);
  }

  state(): Record<string, unknown> {
    return { cloth: this.cloth.writing, rip: Math.round(this.rip.value * 100) / 100, since: this.since, knocks: this.knock.on };
  }
}
