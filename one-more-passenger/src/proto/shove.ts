import type { HandPose } from '../render/hand.ts';
import type { Mood } from '../render/people.ts';
import { INSIDE, type Opening, type Pusher } from '../squeeze/index.ts';
import { REAR, type Person, type Stage, type Take } from './stage.ts';
import { HOLES } from './stuff.ts';
import { T } from './tune.ts';

type Mode = 'none' | 'wait' | 'lift' | 'carry' | 'press' | 'follow';

/**
 * A: hold to press the next one into the doorway, let go to pop them in. All timing.
 *
 * With `free` it is the mix (take 4): the same hold and release, but while you hold you may carry them to another hole, and
 * you may take anybody from the queue. Whoever only holds at the door plays take A and misses nothing.
 */
export class Shove implements Take {
  readonly name: string;
  readonly openings: Take['openings'];
  readonly rack?: { at: number; size: number };
  /** People crowd where somebody just came in, until they have shuffled on. Only the mix has this. */
  readonly heat: Record<string, number> = {};
  private readonly push: Pusher;
  private guest: Person | null = null;
  private mode: Mode = 'none';
  private hole = 'door';
  private t = 0;
  private held = false;
  private charge = 0;
  private rest = 0;
  private stuck = false;
  private from = { x: 0, y: 0 };
  private dragged = false;
  /** A hole has got hold of the person in the hand. */
  private drawn = false;

  constructor(private readonly s: Stage, private readonly free = false) {
    this.name = free ? 'mix' : 'shove';
    this.openings = free ? HOLES : [{ id: 'door', a: { x: REAR, y: T.shove.y + 60 }, b: { x: REAR, y: T.shove.y - 60 }, open: 1 }];
    if (free) this.rack = { at: 0.77, size: 0.55 };
    this.push = s.world.addPusher({ radius: 30, force: T.shove.force, angle: 0 });
  }

  reset(): void {
    this.guest = null;
    this.mode = 'none';
    this.hole = 'door';
    this.t = 0;
    this.held = this.stuck = false;
    this.push.on = false;
    this.push.only = -1;
    this.rest = T.time.firstHop;
    this.s.trip.lean = 0;
    this.s.rig.sway.target = 0;
    for (const o of this.openings ?? []) this.heat[o.id] = 0;
  }

  private at(id = this.hole): Opening {
    return this.s.world.container!.opening(id)!;
  }

  down(p: { x: number; y: number } | null): void {
    const { s } = this;
    if (s.phase !== 'board' || this.held) return;
    let who = p ? s.pick(p.x, p.y) : undefined;
    if (who && who === this.guest && this.mode === 'follow') who = undefined;
    if (!who) {
      if (p && p.x > REAR + 260) return;
      who = this.guest && this.mode !== 'follow' ? this.guest : s.queue[0];
    }
    if (!who) return;
    if (this.mode === 'follow') this.finish();
    if (who !== this.guest) {
      if (this.guest) s.back(this.guest);
      s.pull(who);
      this.guest = who;
      this.stuck = false;
      this.hole = 'door';
    }
    this.held = true;
    this.dragged = false;
    this.t = 0;
    this.charge = 0;
    this.from = p ? { ...p } : { ...s.pointer };
    const b = who.bean;
    const o = this.at();
    this.push.only = b.id;
    this.push.force = T.shove.force;
    this.push.angle = Math.atan2(-o.ny, -o.nx);
    this.push.place(b.x + o.nx * (b.a + 4), b.y + o.ny * (b.a + 4));
    // Seen in the very next frame: the back flattens under the palm, the neighbours look up.
    s.world.kick(b.id, -o.nx * 260, -o.ny * 260 - 20, 0.6);
    const far = Math.hypot(b.x - this.waitX(), b.y - o.cy) > 75 && !this.stuck;
    this.go(far ? 'lift' : 'press');
    s.acting.happen(s.beans(INSIDE), o.cx, o.cy, 210, 'squeezed', 0.5);
  }

  up(): void {
    if (!this.held) return;
    this.held = false;
    if (this.mode !== 'carry' || !this.guest) return;
    // Let go in the open: they drop, dust themselves off and queue again.
    this.s.back(this.guest);
    this.finish();
  }

  private go(mode: Mode): void {
    this.mode = mode;
    this.t = 0;
    if (mode === 'press') this.s.world.release(this.guest!.bean.id);
    this.push.on = mode === 'press' || mode === 'follow';
  }

  private waitX(): number {
    return this.at('door').ax - 30 - (this.guest?.bean.a ?? 50) * 0.85;
  }

  /** The hole at the pointer: their own one keeps hold a little longer. */
  private seek(): string | null {
    const { x, y } = this.s.pointer;
    let best: string | null = null;
    let least = 1;
    for (const o of this.s.world.container!.openings) {
      const along = Math.abs((x - o.cx) * -o.ny + (y - o.cy) * o.nx);
      const out = (x - o.cx) * o.nx + (y - o.cy) * o.ny;
      const d = Math.hypot(along / 105, (out < 0 ? out * 0.55 : out) / 150) * (o.id === this.hole ? 0.75 : 1);
      if (d < least) {
        least = d;
        best = o.id;
      }
    }
    return best;
  }

  step(dt: number): void {
    const { s, push } = this;
    for (const k in this.heat) this.heat[k]! *= Math.pow(2, -dt / T.mix.heatHalfLife);
    if (s.phase !== 'board') return;
    this.t += dt;
    if (!this.guest) {
      this.rest -= dt;
      if (this.rest <= 0 && s.queue[0] && s.queue[0].bean.x > T.queue.front - 70) {
        this.guest = s.queue[0];
        s.pull(this.guest);
        this.hole = 'door';
        this.go('wait');
        s.world.kick(this.guest.bean.id, 60, -460, -1);
      }
      return;
    }
    const b = this.guest.bean;
    if (this.free && this.held && this.mode !== 'follow') this.steer();
    const o = this.at();
    const [dx, dy] = [-o.nx, -o.ny];
    const back = b.a + push.radius - 14;
    if (this.mode === 'wait') {
      const bob = Math.sin(this.t * 5) * 3;
      if (this.stuck) s.world.grab(b.id, o.cx - dx * 0.25 * b.a, o.cy - dy * 0.25 * b.a, 1.6);
      else s.world.grab(b.id, this.waitX(), o.cy + bob, 2);
    } else if (this.mode === 'lift') {
      s.world.grab(b.id, this.waitX() + 10, o.cy, 3.4);
      if ((Math.abs(b.x - this.waitX()) < 60 && Math.abs(b.y - o.cy) < 40) || this.t > 0.5) this.goPress();
    } else if (this.mode === 'carry') {
      if (!this.drawn) s.world.grab(b.id, s.pointer.x, s.pointer.y + b.a * 0.8, 3.2);
    } else if (this.mode === 'press') {
      this.charge = 1 - Math.exp(-this.t / T.shove.charge);
      const e = -0.95 + (T.shove.deep + 0.95) * this.charge;
      push.moveTo(o.cx + dx * (e * b.a - back), o.cy + dy * (e * b.a - back) + 2);
      s.trip.lean = this.charge;
      s.rig.sway.target = 5 * this.charge * dx;
      if (!this.held && this.t >= T.shove.minHold) this.letGo();
    } else if (this.mode === 'follow') {
      push.moveTo(o.cx - dx * 6, o.cy - dy * 6);
      if (this.t > 0.42) {
        // Did not fit: they hang in the frame and wait for another push.
        this.stuck = true;
        this.go('wait');
      }
    }
    if (this.mode !== 'press') {
      s.trip.lean = 0;
      s.rig.sway.target = 0;
    }
  }

  private goPress(): void {
    const { push } = this;
    const b = this.guest!.bean;
    const o = this.at();
    push.angle = Math.atan2(-o.ny, -o.nx);
    push.place(b.x + o.nx * (b.a + 8), b.y + o.ny * (b.a + 8));
    this.charge = 0;
    this.go('press');
  }

  /** The mix: as long as the button is down the pointer says where to. */
  private steer(): void {
    const { s } = this;
    const { x, y } = s.pointer;
    if (!this.dragged) {
      if (Math.hypot(x - this.from.x, y - this.from.y) < 45) return;
      this.dragged = true;
    }
    const at = this.seek();
    this.drawn = at !== null;
    if (this.mode === 'press' && at === this.hole) return;
    if (!at) {
      if (this.mode !== 'carry') this.go('carry');
      return;
    }
    this.hole = at;
    const b = this.guest!.bean;
    const o = this.at();
    const out = (b.x - o.cx) * o.nx + (b.y - o.cy) * o.ny;
    const along = Math.abs((b.x - o.cx) * -o.ny + (b.y - o.cy) * o.nx);
    if (along < 45 && out < b.a + 60 && out > 0) this.goPress();
    else {
      // The hole draws them in.
      if (this.mode !== 'carry') this.go('carry');
      s.world.grab(b.id, o.cx + o.nx * (b.a + 24), o.cy + o.ny * (b.a + 24), 3.6);
    }
  }

  /** 0 = room here, 1 = jammed. */
  tight(id: string): number {
    if (!this.free) return 0.5;
    const o = this.at(id);
    const p = this.s.tightAt(o.cx - o.nx * 60, o.cy - o.ny * 60);
    return Math.min(1, p * 0.45 + this.heat[id]! * (0.35 + this.s.trip.fill));
  }

  private letGo(): void {
    const { s } = this;
    const b = this.guest!.bean;
    const o = this.at();
    const tight = this.tight(this.hole);
    const place = this.free ? 0.7 + T.mix.local * tight : 1;
    s.trip.shove((1.3 - 0.35 * this.charge) * place);
    this.push.force = T.shove.force * 1.6;
    s.world.pop(b.id, this.hole, T.shove.pop + T.shove.popCharged * this.charge);
    s.thump(o.cx - o.nx * 20, o.cy - o.ny * 20, { x: -o.nx, y: -o.ny });
    if (this.free) this.heat[this.hole]! += T.mix.heat;
    this.go('follow');
  }

  private finish(): void {
    this.guest = null;
    this.go('none');
    this.stuck = false;
    this.rest = 0.05;
  }

  boarded(p: Person): void {
    if (p !== this.guest) return;
    this.held = false;
    this.finish();
  }

  mood(): Mood {
    if (this.mode === 'press') return this.charge > 0.55 ? 'crushed' : 'squeezed';
    if (this.mode === 'follow') return 'flying';
    if (this.mode === 'lift' || this.mode === 'carry') return 'shocked';
    return this.stuck ? 'crushed' : this.t < 0.3 ? 'flying' : 'waiting';
  }

  hand(): HandPose | null {
    if (this.mode === 'none' || this.mode === 'wait') return null;
    const { push } = this;
    const b = this.guest!.bean;
    if (this.mode === 'carry' || this.mode === 'lift') {
      return { x: b.x + Math.sin(b.tilt) * b.a * 0.8, y: b.y - b.a * 1.12, gesture: 'grab', angle: 0.35, scale: 0.86 };
    }
    const c = Math.cos(push.angle);
    const n = Math.sin(push.angle);
    const o = this.s.rig.toView(push.x + c * (push.radius - 6), push.y + n * (push.radius - 6));
    const strain = this.mode === 'press' ? this.charge * (0.25 + 0.75 * this.s.trip.fill) : 0;
    return { x: o.x, y: o.y, gesture: strain > 0.45 ? 'strain' : 'push', press: this.mode === 'press' ? 0.35 + 0.6 * this.charge : 0.2, strain, angle: push.angle + 0.05, scale: this.free ? 0.86 : 1 };
  }

  state(): Record<string, unknown> {
    const b = this.guest?.bean;
    return {
      mode: this.mode, hole: this.hole, charge: this.charge, stuck: this.stuck, guest: b ? { id: b.id, x: b.x, y: b.y, squeeze: b.squeeze } : null, load: this.push.load,
      tight: Object.fromEntries((this.openings ?? []).map((o) => [o.id, this.s.world.container!.opening(o.id) ? this.tight(o.id) : 0])),
    };
  }
}
