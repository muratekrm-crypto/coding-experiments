import type { InkBatch } from '../render/ink.ts';
import { INK, PAPER } from '../render/palette.ts';
import { LOOSE } from '../squeeze/index.ts';
import { LINE, type Person } from './crowd.ts';
import type { Sound } from './sound.ts';
import type { Speech } from './speech.ts';
import type { Spot, Stage } from './stage.ts';

/** Where somebody was let go, when there is no way in. In the street they simply stand. */
export type Place = 'cab' | 'wall' | 'sky' | 'street';

interface Fall {
  who: Person;
  over: Exclude<Place, 'street'>;
  x: number;
  y: number;
  t: number;
  /** Seconds they stay there first. */
  hangs: number;
  gone: boolean;
}

/** Seconds that the spring needs. */
const TUG = 0.62;

/**
 * Letting go of somebody over the cab, the side of the bus or the sky: the place answers, and a spring takes them back to the queue. The
 * core has put them there already; this is only how they get there.
 */
export class LetGo {
  private readonly falls: Fall[] = [];

  constructor(private readonly stage: Stage, private readonly sound: Sound, private readonly speech: Speech) {}

  /** What there is at a place of the engine's room. */
  over({ x, y }: Spot): Place {
    const { rear, roof } = this.stage.crowd.body;
    const { k } = this.stage;
    if (x > 0 && x < 460 / k && y > -640 / k && y < -60 / k) return 'cab';
    if (x > rear && x <= 0 && y > roof && y < -90) return 'wall';
    return y < -400 ? 'sky' : 'street';
  }

  drop(who: Person, over: Place): void {
    if (over === 'street') return;
    const { bean } = who;
    const x = this.stage.see(bean.x, bean.y).x;
    this.falls.push({ who, over, x: bean.x, y: bean.y, t: 0, hangs: over === 'sky' ? 0.55 : 0.42, gone: false });
    this.speech.nope(over);
    if (over === 'sky') this.sound.play('hmm', { x });
    else {
      this.sound.play('thud', { force: 0.45, x, oof: true });
      this.sound.play(over === 'cab' ? 'cannotAfford' : 'glass', { x: over === 'cab' ? 1500 : x, delay: 0.12 });
      this.stage.rig.sway.kick(over === 'cab' ? -90 : 70);
      this.stage.crowd.world.kick(bean.id, 0, 900, 0);
    }
  }

  /** With the bodies. */
  step(dt: number): void {
    const { crowd } = this.stage;
    const { world, body } = crowd;
    for (let i = this.falls.length - 1; i >= 0; i--) {
      const f = this.falls[i]!;
      const { who } = f;
      const b = who.bean;
      f.t += dt;
      const home = body.rear - LINE.front;
      // In the first frame the crowd still thinks they are in the hand.
      const free = crowd.person(who.id) !== who || (who.role !== 'queue' && f.t > 0.05);
      if (free || f.t > f.hangs + TUG) {
        if (!free) {
          world.release(b.id);
          who.act = null;
        }
        this.falls.splice(i, 1);
        continue;
      }
      b.layer = LOOSE;
      who.act = f.gone ? 'flying' : f.over === 'sky' ? 'shocked' : 'crushed';
      if (f.t < f.hangs) {
        // On the glass they slide down a little; in the air it takes a moment until they look down.
        const slip = f.over === 'sky' ? 0 : 90 * f.t * f.t * 4;
        world.grab(b.id, f.x + (f.over === 'sky' ? 5 * Math.sin(f.t * 40) * f.t : 0), f.y + slip, 7);
      } else {
        if (!f.gone) {
          f.gone = true;
          this.sound.play('boing', { x: this.stage.see(b.x, b.y).x, size: Math.max(0.7, b.a / 60) });
          world.kick(b.id, (home - b.x) * 2.6, (-160 - b.y) * 2 - 420, -5);
        }
        world.grab(b.id, home, -b.legs - b.a, 2.4);
      }
    }
  }

  /** The spring, over everything. On the screen. */
  draw(over: InkBatch): void {
    const { stage } = this;
    for (const f of this.falls) {
      const b = f.who.bean;
      const a = stage.seeStreet(stage.crowd.body.rear - LINE.front - 40, -26);
      const e = stage.seeStreet(b.x - b.a * 0.7, b.y + b.a * 0.3);
      const [dx, dy] = [e.x - a.x, e.y - a.y];
      const long = Math.hypot(dx, dy);
      if (long < 60) continue;
      const k = stage.scale;
      const turns = 9;
      const wide = Math.min(30, 9000 / long) * k;
      const line: number[] = [];
      for (let i = 0; i <= turns * 8; i++) {
        const p = i / (turns * 8);
        const s = Math.sin(p * turns * Math.PI * 2) * wide * Math.min(1, p * 8, (1 - p) * 8);
        const c = Math.cos(p * turns * Math.PI * 2) * wide * 0.4;
        line.push(a.x + dx * p + (-dy / long) * s + (dx / long) * c, a.y + dy * p + (dx / long) * s + (dy / long) * c);
      }
      over.ribbon(line, 13 * k, INK);
      over.ribbon(line, 6.5 * k, PAPER);
    }
  }
}
