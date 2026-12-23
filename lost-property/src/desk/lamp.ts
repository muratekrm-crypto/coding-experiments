/**
 * The desk lamp. High at its home it lights the whole desk; in the hand, or set down beside a thing, it is low and rakes over
 * the surface: scratches, dents and pressed-in writing stand out. There is nothing else like it in the room.
 */
import { clock } from '../core/clock.ts';
import type { Drag, Input, Key, Pointer } from '../core/input.ts';
import { FEEL, Spring } from '../core/spring.ts';
import type { Stage } from '../render/stage.ts';
import type { Thing } from '../render/things.ts';
import type { V2 } from '../render/types.ts';

/** Height above what is looked at, px; how far the light carries; how strong it is. */
export const HIGH = { z: 640, reach: 1050, power: 2.05 }, LOW = { z: 78, reach: 620, power: 1.9 };

export interface LampOptions {
  home?: V2;
  /** The lamp one sees. Its origin is where the light comes out. */
  head?: Thing;
  /** Height of the surface that is looked at now: that of the held thing, or the desk. */
  plane?: () => number;
  /** Middle of what is looked at: where the lamp goes by key. */
  centre?: V2;
}
export type LampEvent = { type: 'take' | 'put' | 'up'; x: number };

export class Lamp {
  /** home: high, in its place. hand: low, follows the pointer. down: low, where it was left. */
  at: 'home' | 'hand' | 'down' = 'home';
  private readonly x: Spring; private readonly y: Spring; private readonly low = new Spring(0, FEEL.lamp, .001); private readonly base = new Spring(0, FEEL.lamp);
  private readonly ears = new Set<(e: LampEvent) => void>(); private readonly home: V2; private readonly centre: V2; private angle = -148;

  constructor(readonly stage: Stage, input: Input, private readonly o: LampOptions = {}) {
    this.home = o.home ?? [1290, 420]; this.centre = o.centre ?? [905, 650]; this.x = new Spring(this.home[0], FEEL.lamp); this.y = new Spring(this.home[1], FEEL.lamp);
    if (o.head) stage.put(o.head, 'hands', 50); input.add({ down: p => this.press(p), move: p => { const on = this.under(p); if (on) input.cursor('grab'); return on; }, key: k => this.key(k) }, 20); clock.onStep(dt => this.step(dt), 6); this.write();
  }
  on(fn: (e: LampEvent) => void): () => void { this.ears.add(fn); return () => this.ears.delete(fn); }
  private say(type: LampEvent['type']) { for (const f of this.ears) f({ type, x: this.x.x }); }

  /** Up again, to its place. */
  up() { this.at = 'home'; this.x.to = this.home[0]; this.y.to = this.home[1]; this.low.to = 0; this.say('up'); clock.wake(); }
  /** Low, at this place. Without one: at the upper left of what is looked at. */
  down(x?: number, y?: number) { const a = this.angle * Math.PI / 180; this.at = 'down'; this.x.to = x ?? this.centre[0] + Math.cos(a) * 430; this.y.to = y ?? this.centre[1] + Math.sin(a) * 330; this.low.to = 1; this.say('put'); clock.wake(); }
  toggle() { if (this.low.to) this.up(); else this.down(); }
  /** Go there at once, for tests and pictures. */
  now() { for (const s of [this.x, this.y, this.low, this.base]) s.jump(s.to); this.write(); }

  private under(p: { x: number; y: number }) { const h = this.o.head; return !!h && this.stage.pick(p.x, p.y, { layers: ['hands'] })?.thing === h; }
  private press(p: Pointer): Drag | boolean {
    if (p.button || !this.under(p)) return false; const off = [this.x.x - p.x, this.y.x - p.y] as const, was = this.at; let far = 0;
    return {
      move: q => { far += Math.abs(q.dx) + Math.abs(q.dy); if (far < 6) return; if (this.at !== 'hand') { this.at = 'hand'; this.low.to = 1; this.say('take'); } this.x.jump(q.x + off[0]); this.y.jump(q.y + off[1]); this.write(); clock.wake(); },
      up: () => { if (far < 6) { if (was === 'home') this.down(); else this.up(); return; } if (Math.hypot(this.x.x - this.home[0], this.y.x - this.home[1]) < 70) this.up(); else this.down(this.x.x, this.y.x); },
      cancel: () => this.up(),
    };
  }
  private key(k: Key): boolean { if (k.key !== 'l' || k.ctrl) return false; if (k.shift && this.low.to) { this.angle += 45; this.down(); } else if (!k.repeat) this.toggle(); return true; }

  private step(dt: number): boolean {
    this.base.to = this.o.plane?.() ?? 0; let on = false; for (const s of [this.x, this.y, this.low, this.base]) if (s.step(dt)) on = true;
    if (on || this.turned !== this.stage.view.x) this.write(); return on;
  }
  private turned = 0;
  private write() {
    this.turned = this.stage.view.x;
    const l = this.stage.lamp, k = this.low.x, mix = (a: number, b: number) => a + (b - a) * k; l.x = this.x.x + this.stage.view.x; l.y = this.y.x; l.z = this.base.x + mix(HIGH.z, LOW.z); l.reach = mix(HIGH.reach, LOW.reach); l.power = mix(HIGH.power, LOW.power);
    const h = this.o.head; if (h) { Object.assign(h.pose, { x: this.x.x, y: this.y.x, z: 40 + this.base.x * k + 60 * k, leanX: Math.max(-12, Math.min(12, this.x.v * .01)), leanY: Math.max(-12, Math.min(12, -this.y.v * .01)) }); h.stand(); } this.stage.invalidate();
  }
}
