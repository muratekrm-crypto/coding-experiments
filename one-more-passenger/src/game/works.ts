import { Container, type Sprite } from 'pixi.js';
import type { Game, GameEvent } from '../core/index.ts';
import { AIR_TALK } from '../core/data/text2.ts';
import { approach } from '../engine/spring.ts';
import type { HandPose } from '../render/hand.ts';
import { INK, mix, PAPER } from '../render/palette.ts';
import { LANE } from '../render/scene.ts';
import type { Hud } from '../ui/index.ts';
import { JOINT, SCALE } from './camera.ts';
import type { Sound } from './sound.ts';
import type { Speech } from './speech.ts';
import type { Spot, Stage } from './stage.ts';

const USED = mix(PAPER, INK, 0.45);
/** The piston winds up this long before its beat, and is this far out. */
const WINDUP = 0.55;
const STROKE = 62;

/**
 * The parts of Act II at work, as `Gadgets` for those of Act I. Whatever moves the air shows how: the bellows breathe against the belly,
 * the piston winds up and knocks, the safety pin springs open and is spent, the organ sounds with every vent, the teacher rises.
 */
export class Works {
  /** The rolling pin goes under the hand, the foot into the back of whoever is at the door. */
  readonly under = new Container({ label: 'rolling pin' });
  private readonly pin: Sprite;
  private readonly boot: Sprite;
  /** Things of the crowd's own that come up between the heads for as long as they are of use. */
  private readonly guests: { sprite: Sprite; own: number; size: number; at: [number, number]; t: number; stays: number }[] = [];
  private corked = true;
  private time = 0;
  private kick = 9;
  private knock = 9;
  private turn = 9;
  private calm = 0;
  private puffs = 0;
  private roll = Math.PI / 2;
  private shown = 0;
  private readonly was: Spot = { x: 0, y: 0 };
  private readonly foot: Spot = { x: 0, y: 0 };

  constructor(private readonly stage: Stage, private readonly hud: Hud, private readonly sound: Sound, private readonly speech: Speech, private game: Game) {
    this.pin = hud.bolted.sprite('pin', 'bolt');
    this.boot = hud.bolted.sprite('foot', 'bolt');
    this.pin.visible = this.boot.visible = false;
    this.under.addChild(this.pin);
    stage.room.addChildAt(this.boot, stage.room.children.length - 1);
    for (const [part, size, stays] of [['siphon', 1.25, 1.5], ['ballroom', 1.5, 1.7]] as const) {
      const sprite = hud.bolted.sprite(part, 'free');
      sprite.visible = false;
      stage.room.addChildAt(sprite, stage.room.children.length - 1);
      this.guests.push({ sprite, own: sprite.scale.x, size, at: [0.5, 0.5], t: 9, stays });
    }
  }

  /** All that is drawn here. */
  get views(): Container[] {
    return [this.under, this.boot, ...this.guests.map((g) => g.sprite)];
  }

  reset(game: Game): void {
    this.game = game;
    this.kick = this.knock = this.turn = 9;
    this.calm = this.puffs = this.shown = 0;
    for (const g of this.guests) g.t = 9;
  }
  private has(part: string): boolean {
    return (this.game.state.parts[part] ?? 0) > 0;
  }
  /** On the lane: the middle of a part. */
  private place(part: string): Spot | null {
    const m = this.hud.bolted.middle(part);
    const { rig } = this.stage;
    return m && { x: (m.x + rig.x) * SCALE + JOINT, y: m.y * SCALE + LANE };
  }

  note(e: GameEvent): void {
    if ('level' in e && e.level !== 0) return;
    if (!this.stage.dough.on) return;
    const { bolted } = this.hud;
    const { sound, stage } = this;
    if (e.type === 'shoved') {
      if (this.has('revolving')) this.turn = 0;
      bolted.hop('snorkels', 0.6);
      if (e.shove.opening === 'gangway') bolted.hop('second-belly', 1.5);
      if (e.shove.parties.some((p) => p.people > 1)) bolted.hop('group-ticket', 1.4);
      if (e.shove.by === 'you' && this.has('foot') && e.shove.opening === 'door') {
        this.kick = 0;
        const d = stage.crowd.opening('door')!;
        Object.assign(this.foot, stage.lane(d.cx, d.cy + 34));
      }
    } else if (e.type === 'crew' && e.together && e.who === 0) {
      // Without the whistle it was the foghorn that has called them.
      if (this.has('pea')) {
        bolted.hop('pea', 2);
        sound.play('whistle', { mood: 'go', x: 300, gain: -7 });
      }
    } else if (e.type === 'piston') {
      this.knock = 0;
      const at = this.place('piston');
      if (at) stage.fx.steam(at.x - 60, at.y - 40, -2.2, 0.8);
    } else if (e.type === 'pinned') {
      bolted.hop('safety-pin', 3);
      const at = this.place('safety-pin');
      if (at) stage.fx.tick(at.x, at.y, -Math.PI / 2, 60, 1);
      sound.play('rivet', { x: at ? stage.toScreen(at.x, at.y).x : 960 });
    } else if (e.type === 'merged' && e.coins > 0) this.come(0, e.x, e.y);
    else if (e.type === 'waltz') this.come(1, 0.5, 0.34);
    else if (e.type === 'relief') bolted.hop('cord', 3);
    else if (e.type === 'scream' || e.type === 'spilled') bolted.hop('net', 2);
    else if (e.type === 'pfft') this.air(e.size, e.vent !== null, e.seconds);
  }

  /** Up between the heads it comes, at this place of the belly, and does what it can. */
  private come(which: 0 | 1, x: number, y: number): void {
    const g = this.guests[which]!;
    g.at = [x, y];
    g.t = 0;
  }
  private visitors(dt: number): void {
    const { stage } = this;
    for (const [i, g] of this.guests.entries()) {
      g.t += dt;
      g.sprite.visible = g.t < g.stays && stage.dough.on;
      if (!g.sprite.visible) continue;
      const up = Math.min(1, g.t / 0.16);
      const k = Math.min(1, (g.stays - g.t) / 0.14) * (up * (2.4 - 1.4 * up));
      const p = stage.dough.lane(stage.dough.spot(...g.at));
      const size = g.own * g.size * k;
      // The siphon shakes with its own fizz; the floor turns with those who dance on it.
      g.sprite.position.set(p.x, p.y + (i === 0 ? 50 : 0));
      g.sprite.rotation = i === 0 ? 0.16 * Math.sin(g.t * 31) * Math.max(0, 1 - g.t) : 0.3 * Math.sin((g.t / g.stays) * Math.PI * 2);
      g.sprite.scale.set(size, size);
      if (i === 0 && dt > 0 && g.t < 0.8) stage.fx.steam(p.x - 44 * k, p.y - 26, Math.PI * 0.9, 0.55);
    }
  }

  private air(size: number, vent: boolean, seconds: number): void {
    const { hud, sound, stage } = this;
    if (vent && this.has('organ')) {
      hud.bolted.hop('organ', 1 + 1.6 * size);
      const at = this.place('organ');
      const x = at ? stage.toScreen(at.x, at.y).x : 1400;
      sound.play('organ', { size, x });
      if (at) for (let i = 0; i < 2 + Math.round(size * 5); i++) stage.fx.note(at.x + 34 * Math.sin(i * 2.4), at.y - 70 - 12 * (i % 3), 0.9 + 0.5 * size, i * 0.13);
    }
    if (vent) hud.bolted.hop('bellows', 1.6);
    if (this.has('yoga')) {
      this.calm = seconds + 2.6;
      if (this.puffs++ % 5 === 0 && size > 0.1 && !this.speech.quiet) {
        const at = this.place('yoga');
        if (at) {
          const s = stage.toScreen(at.x, at.y - 50);
          hud.say(this.speech.line('yoga', AIR_TALK.yoga), s.x, s.y, { who: 'yoga', hold: 1.8, lean: -1, head: 40 * stage.zoom });
        }
      }
    }
  }

  /** After the bus and the hand have moved. `hand` = the hand in the dough, on the screen. */
  frame(dt: number, hand: HandPose | null): void {
    this.time += dt;
    const { stage, game } = this;
    const { bolted } = this.hud;
    this.rolling(dt, hand);
    this.boots(dt);
    this.visitors(dt);
    if (!stage.dough.on) return;
    const t = this.time;
    const { breath, bus } = game;
    const act = (id: string): ReturnType<typeof bolted.act> => bolted.act(id);

    // The elbows of Act I lie on the edge of the window now, not on the motto.
    const elbows = act('open-window');
    if (elbows) elbows.y = -34;

    // Where the roof is pressed in, there is nothing it could hang from.
    const lamp = act('chandelier');
    if (lamp) lamp.grow = approach(lamp.grow, game.belly?.hand ? 0 : 1, 0.05, dt);

    const bellows = act('bellows');
    if (bellows) {
      bellows.grow = 1 + 0.07 * breath.air;
      bellows.turn = 0.09 * breath.air;
    }
    const second = act('second-belly');
    // It breathes when the other one does not. That is the jealousy.
    if (second) second.grow = 1 - 0.045 * breath.air + 0.012 * Math.sin(t * 9) * Math.max(0, stage.shown - 0.8) * 5;

    this.knock += dt;
    const piston = act('piston');
    if (piston) {
      const k = this.knock;
      const out = k < 0.05 ? k / 0.05 : k < 0.14 ? 1 : k < 0.6 ? 1 - (k - 0.14) / 0.46 : 0;
      const left = bus.phase === 'board' && game.belly && game.belly.pockets.length > 0 ? this.due() : null;
      const wind = left !== null && left < WINDUP ? 1 - left / WINDUP : 0;
      piston.x = STROKE * out * (2 - out) - 26 * wind * wind + 2.2 * wind * Math.sin(t * 90);
      piston.y = -0.12 * piston.x;
    }

    const pin = act('safety-pin');
    if (pin) {
      const used = (bus.trip.used['safety-pin.pin'] ?? 0) > 0;
      pin.turn = approach(pin.turn, used ? 0.5 : 0, 0.06, dt);
      pin.tint = used ? USED : 0xffffff;
    }

    // The cork is gone with the first big one, until the next stop.
    const cork = act('cork');
    if (cork) {
      const there = Object.keys(bus.trip.used).every((k) => !k.startsWith('cork'));
      if (there && !this.corked) bolted.hop('cork', 2);
      this.corked = there;
      cork.grow = approach(cork.grow, there ? 1 : 0, there ? 0.06 : 0.01, dt);
      cork.turn = 0.06 * breath.air;
    }
    const net = act('net');
    if (net) net.turn = 0.05 * Math.sin(t * 1.6) + (bus.scream !== null ? 0.1 * Math.sin(t * 24) : 0);

    this.turn += dt;
    const door = act('revolving');
    if (door) {
      const k = Math.exp(-this.turn * 3.6);
      door.turn = 0.2 * k * Math.sin(this.turn * 21);
      door.x = 5 * k * Math.sin(this.turn * 33);
    }
    const snorkels = act('snorkels');
    if (snorkels) snorkels.turn = 0.05 * Math.sin(t * 1.9) - 0.06 * breath.air;
    const ticket = act('group-ticket');
    if (ticket) ticket.turn = 0.05 * Math.sin(t * 1.4) + (bus.phase === 'ride' ? 0.09 * Math.sin(t * 17) : 0);
    const hose = act('hose');
    if (hose) hose.turn = 0.03 * Math.sin(t * 2.3);

    // Up she goes, with nothing under her.
    this.calm = Math.max(0, this.calm - dt);
    const yoga = act('yoga');
    if (yoga) {
      const up = this.calm > 0 ? 1 : 0;
      yoga.y = approach(yoga.y, -34 * up + 5 * Math.sin(t * 1.7) * up, up ? 0.35 : 0.12, dt);
      yoga.turn = 0.05 * Math.sin(t * 1.1) * (0.4 + up);
    }
  }

  /** Seconds until the piston's beat; null = not soon. */
  private due(): number | null {
    const e = this.game.book.parts.get('piston')?.effects?.find((x) => x.type === 'piston') as { bars: number; beat: number } | undefined;
    if (!e) return null;
    const { bar, phase, period } = this.game.breath;
    for (const b of [bar, bar + 1]) {
      const left = (b + e.beat / 9 - bar - phase) * period;
      if (b % e.bars === 0 && left > 0) return left;
    }
    return null;
  }

  /** The pin lies across the way of the hand, and turns with it. */
  private rolling(dt: number, hand: HandPose | null): void {
    const { pin, was } = this;
    const on = hand !== null && hand.gesture === 'open' && this.has('pin');
    this.shown = approach(this.shown, on ? 1 : 0, 0.05, dt);
    pin.visible = this.shown > 0.02 && this.has('pin');
    if (!pin.visible) return;
    if (hand) {
      const [dx, dy] = [hand.x - was.x, hand.y - was.y];
      if (dt > 0 && Math.hypot(dx, dy) > 1.5) {
        // Which end is which does not matter to a rolling pin.
        let to = Math.atan2(dy, dx) + Math.PI / 2;
        while (to - this.roll > Math.PI / 2) to -= Math.PI;
        while (to - this.roll < -Math.PI / 2) to += Math.PI;
        this.roll = approach(this.roll, to, 0.06, dt);
      }
      Object.assign(was, { x: hand.x, y: hand.y });
    }
    const s = 2.9 * this.stage.scale * this.shown;
    pin.position.set(was.x, was.y);
    pin.rotation = this.roll;
    pin.setSize(152 * s, 46 * s * (1 + 0.03 * Math.sin(this.time * 40)));
  }

  /** Back against the lamp post, and push. */
  private boots(dt: number): void {
    const { boot, stage } = this;
    this.kick += dt;
    const t = this.kick;
    const k = t < 0.07 ? t / 0.07 : t < 0.16 ? 1 : t < 0.42 ? 1 - (t - 0.16) / 0.26 : 0;
    boot.visible = k > 0 && stage.dough.on;
    if (!boot.visible) return;
    const s = 1.15 * (1 + 0.1 * Math.sin(Math.min(1, t / 0.16) * Math.PI));
    boot.setSize(152 * s, 88 * s);
    boot.scale.x *= -1;
    boot.rotation = -0.22 - 0.2 * (1 - k);
    boot.position.set(this.foot.x - 150 - 190 * (1 - k * (2 - k)), this.foot.y + 20 + 60 * (1 - k));
  }

  state(): Record<string, unknown> {
    return { knock: this.knock, calm: this.calm, kick: this.kick };
  }
}
