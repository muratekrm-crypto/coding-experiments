import { AFTER, SHOUT } from '../core/data/text.ts';
import type { Game, GameEvent } from '../core/index.ts';
import { Spring } from '../engine/spring.ts';
import { LANE } from '../render/scene.ts';
import type { Hud, HudModel } from '../ui/index.ts';
import { JOINT, SCALE } from './camera.ts';
import { Cloth } from './cloth.ts';
import { FLOOR } from './shape.ts';
import type { Sound } from './sound.ts';
import type { Speech } from './speech.ts';
import type { Stage } from './stage.ts';

/** Where the seams give, in the order in which they do: along the belly 0 = cab … 1 = door, up 0 = floor … 1 = roof. */
const SEAMS = [[0.12, 1], [0.86, 1], [0.38, 1], [1, 0.45], [0.62, 1], [0.2, 0], [0.98, 0.86], [0.8, 0]] as const;
/** What is left of the split for good, once the hundred have been reached. */
const SCAR = 0.42;

/**
 * The end of the act. The hundredth goes in, and what everybody has feared for half an hour happens the nice way: every seam splits at
 * once, and the belly just gives. A cloth comes down over the street; at the next stop there is another one, and the road goes on.
 *
 * ATTACH (M2, The Dough): the act that follows begins where `actDone` is handled below. From then on `goal` is no longer null, and the
 * sign finds its way back to numbers by itself.
 */
export class Finale {
  private readonly cloth = new Cloth();
  private readonly rip = new Spring(0, { freq: 1.9, damping: 0.3 });
  private readonly later: { at: number; fn: () => void }[] = [];
  private time = 0;
  /** Seconds since the hundredth; < 0 = not now. */
  private since = -1;

  constructor(private readonly stage: Stage, private readonly hud: Hud, private readonly sound: Sound, private readonly speech: Speech, private game: Game) {
    // Behind bus and people, before the houses.
    stage.street.actors.addChildAt(this.cloth.view, 0);
  }

  private get over(): boolean {
    return this.game.state.news.some((n) => n.what === 'milestone' && n.id === 'hundred');
  }

  reset(game: Game): void {
    this.game = game;
    this.later.length = 0;
    this.since = -1;
    this.speech.quiet = false;
    this.cloth.gone();
    this.rip.snap(this.over ? SCAR : 0);
    this.stage.rip = this.rip.value;
  }

  private after(seconds: number, fn: () => void): void {
    this.later.push({ at: this.time + seconds, fn });
  }

  note(e: GameEvent): void {
    if ('level' in e && e.level !== 0) return;
    if (e.type === 'milestone' && e.id === 'hundred') this.split();
    else if (e.type === 'actDone') this.after(0.55, () => this.cloth.hang('road'));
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

  /** Once there is nothing left to reach the sign shows the open road. */
  shape(m: HudModel): HudModel {
    if (!m.goal && this.over) m.goal = { id: 'road', at: 0, name: AFTER.name, best: this.game.state.best, share: 1, kinds: [], parts: [], open: true };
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
  }

  /** Between the cord and the dream if there is room, else below them. */
  private hang(dt: number): void {
    const { stage, hud, cloth } = this;
    const s = hud.scale;
    const v = stage.app.visible;
    const [w] = cloth.size(cloth.writing ?? 'road');
    const [a, b] = [hud.cord.grip.x + 96 * s, hud.sign.at.x - 520 * s];
    const beside = b - a > 440 * s;
    const mid = beside ? (a + b) / 2 : v.x + v.width / 2;
    const k = Math.min(s, (beside ? b - a : v.width - 60) / w);
    const at = stage.base(mid, v.y + (beside ? 20 : 300) * s);
    cloth.update(dt, at.x, at.y, k / stage.camera.base.zoom);
  }

  state(): Record<string, unknown> {
    return { cloth: this.cloth.writing, rip: Math.round(this.rip.value * 100) / 100, since: this.since };
  }
}
