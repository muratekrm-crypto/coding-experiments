import { type Container, Sprite, Texture } from 'pixi.js';
import type { Command, Game, GameEvent, Refusal } from '../core/index.ts';
import { approach } from '../engine/spring.ts';
import { InkBatch, rrect, sheet } from '../render/ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TURQUOISE } from '../render/palette.ts';
import { LANE } from '../render/scene.ts';
import type { Hud } from '../ui/index.ts';
import { hash } from '../ui/kit.ts';
import { JOINT, SCALE } from './camera.ts';
import { FLOOR } from './shape.ts';
import type { Sound } from './sound.ts';
import type { Spot, Stage } from './stage.ts';

/** Things on the bus that a hand can touch. `face`: the headlights and the grin; good for nothing but a honk. */
export type Gadget = 'megaphone' | 'face';

const USED = mix(PAPER, INK, 0.45);

/**
 * The parts at work. Each one shows the moment in which it does what it was bought for: the charm looks at everybody and is spent, the
 * tray hops, the plunger comes round and pushes, the disco ball throws lights over the crowd for as long as a streak lasts.
 */
export class Gadgets {
  /** The one under the pointer. */
  over: Gadget | null = null;
  private readonly lights = new InkBatch(null, 'disco lights');
  private readonly arm = new InkBatch(null, 'plunger arm');
  private readonly key: Sprite;
  private readonly eye: Sprite;
  private eyeAge = 9;
  private time = 0;
  private streak = 0;
  private spin = 0;
  private thrust = 9;
  private grown = 1;
  private honks = 0;
  /** Seconds for which a call through the megaphone still waits for lungs that are full. */
  private wish = 0;

  constructor(private readonly stage: Stage, private readonly hud: Hud, private readonly sound: Sound, private readonly give: (c: Command) => Refusal | null, private game: Game) {
    this.lights.view.blendMode = 'add';
    stage.rig.before.addChild(this.arm.view, this.lights.view);
    // The key for the megaphone, on a little tin.
    const { canvas, p } = sheet(52, 50, 2, 26, 25);
    p.solid(rrect(-19, -18, 38, 36, 8), PAPER, 5, { shade: 0.35, slip: 0.4 }).text('M', 0, 9, 27, INK, { font: 'Tabela Text', slip: 0 });
    this.key = new Sprite(Texture.from(canvas));
    this.key.anchor.set(0.5);
    this.eye = hud.bolted.sprite('evil-eye', 'bolt');
    this.eye.anchor.set(0.5, 0.42);
    this.eye.visible = false;
    stage.fx.over.addChildAt(this.key, 0);
    stage.fx.over.addChildAt(this.eye, 0);
  }

  /** All that is drawn here. */
  get views(): Container[] {
    return [this.lights.view, this.arm.view, this.key, this.eye];
  }

  reset(game: Game): void {
    this.game = game;
    this.eyeAge = 9;
    this.thrust = 9;
    this.streak = 0;
    this.wish = 0;
    this.over = null;
  }

  private has(part: string): boolean {
    return (this.game.state.parts[part] ?? 0) > 0;
  }
  private used(key: string): boolean {
    return (this.game.bus.trip.used[key] ?? 0) > 0;
  }
  /** On the screen: the middle of a part. */
  private place(part: string): Spot | null {
    const m = this.hud.bolted.middle(part);
    return m && this.see(m.x, m.y);
  }
  private see(x: number, y: number): Spot {
    const { stage } = this;
    return stage.toScreen((x + stage.rig.x) * SCALE + JOINT, y * SCALE + LANE);
  }
  private get ready(): boolean {
    return this.has('megaphone') && this.game.bus.phase === 'board' && !this.used('megaphone.shout');
  }

  // ------------------------------------------------------------------------------------------------------------------- touch

  move(x: number, y: number): Gadget | null {
    this.over = null;
    const { zoom } = this.stage.camera.now;
    const horn = this.has('megaphone') ? this.place('megaphone') : null;
    if (horn && Math.hypot(x - horn.x, y - horn.y) < 66 * Math.max(0.8, zoom)) this.over = 'megaphone';
    else if (this.game.bus.phase !== 'burst') {
      const nose = this.stage.rig.bus.spot('cab.nose');
      const at = this.see(nose.x, nose.y - 60);
      if (Math.hypot((x - at.x) * 0.95, (y - at.y) * 0.8) < 118 * zoom) this.over = 'face';
    }
    return this.over;
  }

  /** The button goes down here. True = it was for one of these. */
  press(): boolean {
    if (!this.over) return false;
    if (this.over === 'megaphone') this.shout();
    else {
      // Everybody has always wanted to.
      const { stage, sound } = this;
      sound.play('horn', { mood: (['happy', 'proud', 'nervous'] as const)[this.honks++ % 3], x: 1500 });
      stage.rig.tilt.kick(0.06);
      stage.street.honk();
      stage.crowd.acting.happen(stage.crowd.inside, 60, FLOOR - 90, 900, 'shocked', 0.35);
    }
    return true;
  }
  /** The button answers at once. If nobody can breathe out just now, because they are doing it already, the call comes with the next breath. */
  shout(): void {
    if (!this.has('megaphone')) return;
    const { bolted } = this.hud;
    const { rig, fx } = this.stage;
    bolted.hop('megaphone', this.ready ? 1.8 : 0.6);
    const m = bolted.middle('megaphone');
    if (m && this.ready) fx.tick((m.x + rig.x - 30) * SCALE + JOINT, m.y * SCALE + LANE, Math.PI, 34, 1);
    this.sound.play('press', { down: true, x: this.place('megaphone')?.x ?? 1500 });
    this.wish = this.ready ? 6 : 0;
    this.call(0);
  }
  private call(dt: number): void {
    if (this.wish <= 0) return;
    this.wish -= dt;
    if (!this.ready) this.wish = 0;
    else if (this.game.breath.phase < this.game.breath.exhale && this.give({ type: 'use', part: 'megaphone' }) === null) this.wish = 0;
  }

  // -------------------------------------------------------------------------------------------------------------- the core says

  note(e: GameEvent): void {
    if ('level' in e && e.level !== 0) return;
    const { bolted } = this.hud;
    if (e.type === 'shoved' && e.shove.by === 'you') {
      this.streak = e.shove.streak;
      if (this.has('plunger') && e.shove.parties.length > 2) this.thrust = 0;
      if (e.shove.opening === 'hatch') bolted.hop('hatch', 1.4);
      if (e.shove.opening === 'door') bolted.hop('wide-door', 0.8);
      if (this.streak > 1) bolted.hop('disco-ball', 0.7);
    } else if (e.type === 'rescued') {
      this.eyeAge = 0;
      bolted.hop('evil-eye', 2);
    } else if (e.type === 'cue') {
      // Whoever is thanked by the event is a part or a person; for a person there is nothing to hop.
      bolted.hop(e.from, e.cue === 'tip' ? 1.6 : 1.3);
    } else if (e.type === 'phase' && e.phase !== 'board') this.streak = 0;
  }

  // -------------------------------------------------------------------------------------------------------------------- time

  /** After the bus has moved. */
  frame(dt: number): void {
    this.time += dt;
    this.call(dt);
    this.megaphone(dt);
    this.disco(dt);
    this.plunger(dt);
    this.charm(dt);
    const straps = this.hud.bolted.act('suspenders');
    if (straps) straps.grow = 1 + 0.05 * this.stage.shown + 0.035 * this.game.breath.air;
  }

  private megaphone(dt: number): void {
    const act = this.hud.bolted.act('megaphone');
    const { key, ready } = this;
    const hot = this.over === 'megaphone';
    // It calls when it would help.
    const call = ready ? Math.max(0, Math.min(1, (this.stage.shown - 0.6) / 0.22)) : 0;
    const waits = this.wish > 0 ? 1 : 0;
    this.grown = approach(this.grown, ready ? 1.12 + (hot ? 0.24 : 0) + 0.3 * waits + 0.09 * call * Math.sin(this.time * 9) : 1, 0.05, dt);
    key.visible = false;
    if (!act) return;
    act.grow = this.grown;
    act.turn = 0.07 * Math.max(call, waits) * Math.sin(this.time * (waits ? 31 : 13));
    act.tint = this.has('megaphone') && this.used('megaphone.shout') ? USED : 0xffffff;
    const at = this.place('megaphone');
    if (!at || !ready || !(hot || call > 0.05)) return;
    const s = this.hud.scale;
    key.visible = true;
    key.position.set(at.x + 30 * s, at.y - 34 * this.stage.zoom * this.grown - 10 * s);
    key.setSize(64 * s, 62 * s);
  }

  private disco(dt: number): void {
    const { lights: b, stage, streak } = this;
    const on = this.has('disco-ball') && this.game.bus.phase === 'board' ? Math.min(1, streak / 5) : 0;
    this.spin = approach(this.spin, on, on > this.spin ? 0.08 : 0.25, dt);
    b.begin(0, 0);
    if (this.spin > 0.03) {
      const { w, h } = stage.crowd.body;
      const n = 8 + Math.min(16, streak * 2);
      const t = this.time * (0.35 + 0.09 * Math.min(12, streak));
      const o = { x: 0, y: 0 };
      for (let i = 0; i < n; i++) {
        // Rows of small mirrors: each light runs along a flat ellipse, seen from the front half only.
        const a = t + i * 2.399;
        const row = ((i * 0.618) % 1) * 2 - 1;
        const x = -w / 2 + Math.sin(a) * w * 0.47;
        const y = FLOOR - h / 2 + row * h * 0.42 + Math.cos(a) * h * 0.06;
        const near = 0.5 + 0.5 * Math.cos(a);
        if (near < 0.12) continue;
        stage.rig.toView(x, y, o);
        const color = [PINK, SUNFLOWER, TURQUOISE, PAPER][i % 4]!;
        // A spot of coloured light with a bright heart, bent by the faces it runs over.
        const r = (22 + 16 * hash(i)) * (0.55 + 0.45 * near) * this.spin;
        b.disc(o.x, o.y, r, mix(color, INK, 0.52 - 0.1 * near));
        b.disc(o.x, o.y, r * 0.55, mix(color, INK, 0.62));
      }
    }
    b.end(this.time);
  }

  /** Comes round to the door on its arm, and pushes the third one in. */
  private plunger(dt: number): void {
    const { arm: b } = this;
    const act = this.hud.bolted.act('plunger');
    this.thrust += dt;
    b.begin(0, 0);
    if (act) {
      const t = this.thrust;
      const k = t < 0.11 ? t / 0.11 : t < 0.2 ? 1 : Math.max(0, 1 - (t - 0.2) / 0.24);
      const door = this.stage.crowd.opening('door')!;
      const from = this.stage.rig.bus.spot('rear.top');
      const push = t < 0.2 ? Math.sin((Math.min(1, t / 0.2) * Math.PI) / 2) : 0.6 * k;
      const to = this.stage.rig.toView(door.cx - 150 + 80 * push, door.cy - 10);
      act.x = (to.x - from.x) * k;
      act.y = (to.y - from.y) * k;
      act.turn = Math.PI * k;
      if (k > 0.02) {
        const line = [from.x, from.y, from.x - 60 * k, from.y + (act.y * 0.4), from.x + act.x, from.y + act.y];
        b.ribbon(line, 7, INK);
        b.ribbon(line, 3.4, mix(PAPER, TURQUOISE, 0.34));
      }
    }
    b.end(this.time);
  }

  /** The eye of the charm grows over the whole bus, looks, and is spent for this trip. */
  private charm(dt: number): void {
    const { eye, stage } = this;
    this.eyeAge += dt;
    const act = this.hud.bolted.act('evil-eye');
    if (act) act.tint = this.used('evil-eye.charm') && this.eyeAge > 1.2 ? USED : 0xffffff;
    const t = this.eyeAge;
    eye.visible = t < 1.25;
    if (!eye.visible) return;
    const mirror = this.place('evil-eye');
    const c = stage.see(-stage.crowd.body.w / 2, FLOOR - stage.crowd.body.h * 0.62);
    const k = t < 0.16 ? 1 - Math.pow(1 - t / 0.16, 3) : t < 0.95 ? 1 : 1 - Math.pow((t - 0.95) / 0.3, 2);
    const from = mirror ?? c;
    eye.position.set(from.x + (c.x - from.x) * k, from.y + (c.y - from.y) * k);
    const size = (90 + 450 * k * (1 + 0.05 * Math.sin(t * 26) * Math.max(0, 1 - t))) * stage.zoom;
    eye.setSize(size * 0.64, size);
    eye.rotation = 0.1 * Math.sin(t * 9) * Math.max(0, 1 - t);
  }

  state(): Record<string, unknown> {
    return { over: this.over, ready: this.ready, wish: this.wish, megaphone: this.has('megaphone') ? this.place('megaphone') : null };
  }
}
