import { ACT_3 } from '../audio/music/index.ts';
import { DOUGH_AFTER } from '../core/data/text2.ts';
import { INSIDE_SHOUT, NEPHEW } from '../core/data/text3.ts';
import type { Game, GameEvent } from '../core/index.ts';
import { LANE } from '../render/scene.ts';
import type { Hud } from '../ui/index.ts';
import { type Below, PANE } from './below.ts';
import type { Finale } from './finale.ts';
import type { Sound } from './sound.ts';
import type { Speech } from './speech.ts';
import type { Stage } from './stage.ts';

/** On the last ride of Act II somebody knocks from inside, faster and harder: seconds since the bus has left. */
const KNOCKS = [0.25, 0.75, 1.15, 1.45, 1.7, 1.88, 2.02] as const;
/** So close one looks through the window: a part of the way in. */
const PEEK = 0.62;

/**
 * From Act II to Act III. The knocking gets out of hand, the belly bulges, and then a window springs open in it: there is a street in there, with a
 * stop, and on it comes a dolmuş like ours, only smaller, honks, and is gone. The curtain falls again. As soon as there are enough people in the
 * belly for somebody to want a bus, it opens for good: see `usher.ts`.
 */
export class Plunge {
  /** Seconds since the act began; < 0 = not now. */
  private t = -1;
  private readonly later: { at: number; fn: () => void }[] = [];
  private game!: Game;
  /** How often it has happened: for tests. */
  done = 0;

  constructor(private readonly stage: Stage, private readonly hud: Hud, private readonly sound: Sound, private readonly speech: Speech, private readonly finale: Finale, private readonly below: Below) {
    below.knock = finale.knock;
  }

  reset(game: Game): void {
    this.game = game;
    this.t = -1;
    this.later.length = 0;
    this.below.peep(0);
  }

  /** The signs make way. */
  get on(): boolean {
    return this.t >= 0 && this.t < 3.6;
  }

  note(e: GameEvent): void {
    if (e.type === 'act' && e.act === 'inside') this.open();
    else if (e.type === 'phase' && e.level === 0 && e.phase === 'ride' && this.game.belly && !this.game.inside && this.game.state.best >= 2000) KNOCKS.forEach((at, i) => this.finale.after(at, () => this.knock(0.3 + 0.1 * i)));
    else if (e.type === 'phase' && e.level === 0 && e.phase === 'board' && this.t >= 0) this.reset(this.game);
  }
  private after(seconds: number, fn: () => void): void {
    this.later.push({ at: seconds, fn });
  }

  private knock(k: number): void {
    const { stage, sound } = this;
    const { dough } = stage;
    if (!dough.on) return;
    const { x } = dough.see(dough.spot(PANE.x, PANE.y));
    dough.jolt(PANE.x, PANE.y, k);
    stage.shake.add(0.1 * k);
    stage.rig.sag.kick(-120 * k);
    sound.play('glass', { force: 0.2 + 0.3 * k, x, gain: -4 });
    sound.play('davul', { deep: k > 0.6, force: 0.3 + 0.6 * k, x });
  }

  /** The belly has a window. */
  private open(): void {
    const { stage, hud, sound, speech, finale, below } = this;
    const { fx, warp, dough, rig, camera } = stage;
    this.t = 0;
    this.done++;
    this.later.length = 0;
    speech.quiet = true;
    hud.bubbles.hush();
    warp.hitStop(0.12);
    this.after(0.01, () => warp.slow(0.4, 0.45, 0.4));
    sound.play('calling', { first: true });
    sound.music.play((sound.song = ACT_3));
    for (const at of [0.02, 0.15, 0.28]) this.after(at, () => this.knock(0.9));
    this.after(0.42, () => {
      finale.knock.dark();
      below.open = true;
      const p = dough.lane(dough.spot(PANE.x, PANE.y));
      const at = dough.see(dough.spot(PANE.x, PANE.y));
      dough.look(dough.spot(PANE.x, PANE.y).x, dough.spot(PANE.x, PANE.y).y, 3.4);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + 0.2;
        const [x, y] = [p.x + (Math.cos(a) * 92) / stage.k, p.y + (Math.sin(a) * 60) / stage.k];
        fx.rivet(x, y, a, { ground: LANE + 10 });
        if (i % 3 === 0) fx.pop(x, y, 'dull', { angle: a });
      }
      dough.jolt(PANE.x, PANE.y, 1);
      dough.belly?.bump(520);
      rig.sag.kick(-420);
      stage.shake.add(0.6);
      hud.shake(1.2);
      camera.kick(2, p.x, p.y);
      sound.play('pop', { grade: 'perfect', streak: 0, size: 2, x: at.x, gain: 3 });
      sound.play('stretch', { strain: 0.9, x: at.x });
      for (let i = 0; i < 4; i++) sound.play('rivet', { x: at.x - 150 + 100 * i, delay: 0.05 + 0.05 * i, gain: -3 });
    });
    this.after(0.62, () => below.peep(PEEK));
    this.after(1.0, () => below.floor(1)?.visit(2.5));
    this.after(1.85, () => {
      const v = stage.app.visible;
      fx.stamp(INSIDE_SHOUT.window, v.x + v.width / 2, v.y + 112 * hud.scale, { grade: 3, size: 0.72, hold: 1.1, tilt: -0.03 });
      fx.confetti(90);
      sound.play('applause', { people: 24, time: 1.8, x: 900, gain: -4 });
    });
    this.after(1.8, () => sound.play('horn', { mood: 'happy', x: 1060, level: 1, gain: 4 }));
    this.after(2.1, () => {
      const small = below.floor(1);
      if (!small || !below.ready) return;
      const head = small.stage.rig.bus.spot('cab.window');
      const l = small.stage.onBus(head.x, head.y);
      const at = small.stage.toScreen(l.x, l.y);
      hud.say(NEPHEW.hello[0]!, at.x, at.y - 10, { who: 'nephew', hold: 1.2, head: 40 });
    });
    this.after(3.15, () => below.peep(0));
    this.after(3.5, () => {
      speech.quiet = false;
      speech.driver(DOUGH_AFTER.driver, { hold: 2.2 });
    });
  }

  frame(dt: number): void {
    if (this.t < 0) return;
    this.t += dt;
    for (let i = this.later.length - 1; i >= 0; i--) if (this.t >= this.later[i]!.at) this.later.splice(i, 1)[0]!.fn();
  }

  state(): Record<string, unknown> {
    return { t: Math.round(this.t * 100) / 100, done: this.done };
  }
}
