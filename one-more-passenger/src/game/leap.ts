import { ACT_2 } from '../audio/music/index.ts';
import type { Game, GameEvent } from '../core/index.ts';
import { DOUGH_SHOUT, GIFTS } from '../core/data/text2.ts';
import { printShop } from '../render/ink.ts';
import { LANE, seaside } from '../render/scene.ts';
import type { Hud } from '../ui/index.ts';
import type { Finale } from './finale.ts';
import type { Show } from './show.ts';
import type { Sound } from './sound.ts';
import type { Speech } from './speech.ts';
import type { Stage } from './stage.ts';

/** From so many on the next act is painted, a little in every frame. It takes half a minute, and there are ten to do it in. */
const PAINT_FROM = 60;
/** Along the belly 0 = cab … 1 = door, up 0 = floor … 1 = roof: where plates fly off. */
const PLATES = [[0.08, 0.96], [0.3, 1], [0.55, 1], [0.8, 1], [0.98, 0.8], [0.99, 0.35], [0.7, 0.02], [0.35, 0.02]] as const;

/**
 * From Act I to Act II, in one go. On the last trip the seams tear further with every metre, the bus brakes, everybody inside goes on for
 * a moment, and the tin gives: what comes out is the belly. The hit is also the start: it bounces off out of the old town, down to the
 * sea, into another tune, and on the way the old parts and what the mechanic adds are thrown on.
 */
export class Leap {
  /** Seconds since the tin gave way; < 0 = not now. */
  t = -1;
  private due = 0;
  private gifts: readonly string[] = [];
  private readonly later: { at: number; fn: () => void }[] = [];
  /** How often it has happened: for tests. */
  done = 0;

  constructor(private readonly stage: Stage, private readonly hud: Hud, private readonly sound: Sound, private readonly speech: Speech, private readonly show: Show, private readonly finale: Finale, private game: Game) {}

  reset(game: Game): void {
    this.game = game;
    this.t = -1;
    this.due = 0;
    this.later.length = 0;
  }

  /** The next stop is by the sea. */
  private get near(): boolean {
    return this.game.belly === null && this.game.state.best >= 100;
  }

  note(e: GameEvent): void {
    if (e.type === 'gifts') this.gifts = e.parts;
    else if (e.type === 'act' && e.act === 'dough') this.give();
    else if (e.type === 'phase' && e.level === 0) {
      if (e.phase === 'ride' && this.near) this.tear();
      if (e.phase === 'arrive' && this.t >= 0) this.arrive();
    }
  }
  private after(seconds: number, fn: () => void): void {
    this.later.push({ at: seconds, fn });
  }

  /** On the road, and nobody says anything any more. */
  private tear(): void {
    const { stage, sound, finale } = this;
    this.t = -1;
    for (let i = 0; i < 5; i++) finale.after(0.35 + 0.34 * i, () => {
      finale.tear(0.5 + 0.12 * i);
      sound.play('stretch', { strain: 0.5 + 0.1 * i, x: 900 });
      sound.play('rubber', { strain: 0.4 + 0.12 * i, x: 1000, gain: -4 });
      stage.rig.sag.kick(i % 2 ? 130 : -160);
      stage.shake.add(0.06 + 0.05 * i);
    });
  }

  /** The tin gives way. */
  private give(): void {
    const { stage, hud, sound, speech, game } = this;
    const { fx, warp, rig, camera, crowd, dough } = stage;
    const { w, h } = crowd.body;
    const plates = PLATES.map(([u, v]) => stage.lane(-w * u, crowd.body.roof + h * (1 - v)));
    const mid = stage.lane(-w / 2, crowd.body.roof + h / 2);
    dough.split(game, rig.tin, crowd.melt());
    this.done++;
    this.t = 0;
    this.due = 2;
    this.later.length = 0;
    speech.quiet = true;
    hud.bubbles.hush();
    warp.hitStop(0.13);
    this.after(0.01, () => warp.slow(0.34, 0.75, 0.5));
    for (const [i, p] of plates.entries()) {
      const out = Math.atan2(p.y - mid.y, p.x - mid.x);
      fx.pop(p.x, p.y, 'dull', { angle: out, size: 1.1 });
      for (const s of [-0.4, 0.4]) fx.rivet(p.x, p.y, out + s, { ground: LANE + 10 });
      fx.loose.throw(i % 3 === 2 ? 'spring' : 'hubcap', p.x, p.y, Math.cos(out) * (700 + 90 * i), Math.sin(out) * 700 - 420, LANE + 14 + 6 * i, 0, 0.9);
    }
    camera.kick(-5.5, mid.x, mid.y);
    stage.shake.add(0.85);
    rig.sag.kick(-520);
    rig.tilt.kick(-0.3);
    hud.shake(1.4);
    sound.play('boing', { size: 1.8, x: 900, gain: 4 });
    sound.play('stretch', { strain: 1, x: 900, gain: 2 });
    sound.play('raspberry', { size: 0.35, x: 860, delay: 0.1 });
    for (let i = 0; i < 5; i++) sound.play('rivet', { x: 500 + 200 * i, delay: 0.05 + 0.06 * i, gain: -2 });
    sound.music.play((sound.song = ACT_2));
    this.after(0.12, () => sound.play('wobble', { size: 1, force: 1, x: 900 }));
    // First one sees it swell. Then it is said.
    this.after(0.5, () => {
      const c = stage.dough.see(stage.dough.spot(0.5, 0.86));
      fx.stamp(DOUGH_SHOUT.gives, c.x, c.y, { grade: 3, size: 0.8, hold: 0.8, tilt: -0.05 });
      sound.play('fanfare', { tier: 3, delay: 0.1, gain: -3 });
    });
    this.after(0.5, () => {
      fx.confetti(120);
      stage.dough.wave = 0;
      sound.play('applause', { people: 40, time: 2.2, x: 900 });
    });
    this.after(1.7, () => (stage.dough.wave = 0));
    // It has not come to rest yet, and already things are thrown on it.
    const n = this.gifts.length;
    this.gifts.forEach((id, i) => this.after(1.0 + (1.9 * i) / Math.max(1, n), () => this.show.gift(id)));
    if (n > 0) this.after(1.25, () => hud.sell(GIFTS.mechanic));
    this.after(2.4, () => stage.dough.belly?.bump(420));
  }

  private arrive(): void {
    const { stage, sound, speech } = this;
    speech.quiet = false;
    this.t = -1;
    this.later.length = 0;
    this.gifts = [];
    stage.dough.belly?.bump(300);
    sound.play('wobble', { size: 0.9, force: 0.7, x: 900 });
  }

  /** `stage.update` has just been. */
  frame(dt: number): void {
    const { stage } = this;
    // Painted long before it is needed.
    if (this.game.belly === null && this.game.state.best >= PAINT_FROM) {
      stage.dough.prepare();
      stage.street.prepare(seaside);
      if (this.near && printShop.jobs.length > 0) printShop.work(5);
      if (printShop.jobs.length === 0) stage.dough.warm();
    }
    if (this.t < 0) return;
    // One picture later the street knows that this stop has been reached, and can leave it.
    if (this.due > 0 && --this.due === 0) {
      stage.street.cross(seaside);
      stage.shift = 1;
      stage.rig.tilt.kick(-0.3);
      this.sound.play('driveOff', { load: 1, x: 1300, toX: 1500 });
    }
    this.t += dt;
    for (let i = this.later.length - 1; i >= 0; i--) if (this.t >= this.later[i]!.at) this.later.splice(i, 1)[0]!.fn();
  }

  state(): Record<string, unknown> {
    return { t: this.t, done: this.done, prepared: this.stage.street.prepared, ready: this.stage.dough.ready, jobs: printShop.jobs.length };
  }
}
