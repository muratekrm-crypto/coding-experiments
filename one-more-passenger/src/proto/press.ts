import type { HandPose } from '../render/hand.ts';
import type { Mood } from '../render/people.ts';
import { INSIDE, OUTSIDE, type Pusher } from '../squeeze/index.ts';
import { REAR, type Person, type Stage, type Take } from './stage.ts';
import { T } from './tune.ts';

const HALF = 118;
const MID = T.body.floor - 164;

/** C: they pile up in the doorway by themselves; lean on the door and pump it shut. */
export class Press implements Take {
  readonly name: string = 'press';
  readonly openings: Take['openings'] = [{ id: 'door', a: { x: REAR, y: MID + 112 }, b: { x: REAR, y: MID - 112 }, open: 1 }];
  private readonly door: Pusher;
  private pile: Person[] = [];
  private held = false;
  private t = 0;
  private arm = 0;
  /** Where the leaf wants to be: it keeps part of what was won. */
  private x = T.press.openX;
  private won = T.press.openX;
  private mode: 'open' | 'shut' | 'opening' = 'open';
  private next = 0;
  private pumps = 0;

  constructor(private readonly s: Stage) {
    this.door = s.world.addPusher({ radius: 16, half: HALF - 14, force: 1, angle: 0, layer: OUTSIDE });
  }

  reset(): void {
    this.pile = [];
    this.held = false;
    this.mode = 'open';
    this.x = this.won = T.press.openX;
    this.next = T.time.firstHop;
    this.arm = this.pumps = 0;
    this.door.on = false;
    if (this.s.phase === 'board') this.door.place(this.x, MID);
    this.s.trip.lean = 0;
  }

  down(): void {
    if (this.s.phase !== 'board' || this.held || this.mode !== 'open') return;
    this.held = true;
    this.t = 0;
    this.arm = 1;
    this.pumps++;
    this.door.vx += T.press.pump * (this.pile.length ? 1 : 0.35);
    if (this.pile.length) {
      this.s.trip.shove(T.press.shock * 0.35 * this.pile.length);
      // Near the end every pump squirts somebody through; early ones only flatten them.
      const near = this.door.x > REAR - 175;
      const soft = Math.max(this.s.trip.quality(), 1 - this.s.trip.fill * 1.15);
      const first = [...this.pile].sort((a, b) => b.bean.x - a.bean.x)[0]!;
      for (const p of this.pile) {
        if (near && (p === first || soft > 0.6)) {
          this.s.world.release(p.bean.id);
          this.s.world.pop(p.bean.id, 'door', 420 + 460 * soft);
        } else this.s.world.kick(p.bean.id, 220, 0, 0);
      }
      this.s.acting.happen(this.s.beans(INSIDE), REAR, MID, 260, 'squeezed', 0.4);
      this.s.rig.sway.kick(70);
      this.s.rig.tilt.kick(0.05);
    }
  }

  up(): void {
    this.held = false;
  }

  step(dt: number): void {
    const { s, door } = this;
    if (s.phase !== 'board') return;
    if (!door.on) door.place(this.x, MID);
    this.t += dt;
    // The pile: three at most, hanging on to the frame and to each other.
    this.next -= dt;
    if (this.mode === 'open' && this.pile.length < T.press.pile && this.next <= 0 && door.x < -800 && s.queue[0] && s.queue[0].bean.x > T.queue.front - 70) {
      const p = s.queue[0];
      s.pull(p);
      this.pile.push(p);
      s.world.kick(p.bean.id, 40, -520, -1);
      this.next = 0.42;
    }
    const room = Math.max(0, (T.press.shutX - door.x) / (T.press.shutX - T.press.openX));
    this.pile.forEach((p, i) => {
      const y = MID + (this.pile.length === 1 ? 20 : this.pile.length === 2 ? [42, -52][i]! : [48, -22, -88][i]!);
      const wait = REAR - 36 - 60 * room - (i === 1 && this.pile.length > 2 ? 30 * room : 0);
      // Once the leaf has reached them they go where it goes.
      s.world.grab(p.bean.id, Math.max(wait, door.x + 16 + p.bean.a * (0.75 + 0.5 * (1 - room))), y, 2.4);
    });
    // The arm tires, so one long push does not do it: pump. A crowd with empty lungs hardly pushes back.
    this.arm *= Math.pow(2, -dt / T.press.tire);
    const soft = Math.max(s.trip.quality(), 1 - s.trip.fill * 1.15);
    if (this.mode === 'open') {
      // An empty doorway: the leaf only rattles and swings wide, or mashing would keep everybody out for good.
      if (this.held && this.pile.length) {
        const speed = (T.press.speed[0]! + T.press.speed[1]! * soft) * this.arm;
        this.x = Math.min(T.press.shutX, this.x + speed * dt + (this.t < dt * 1.5 ? T.press.jerk[0]! + T.press.jerk[1]! * soft : 0));
        this.won = Math.max(this.won, this.x - (1 - soft) * 26);
        door.force = 1.2 + (T.press.force - 1.2) * this.arm;
      } else {
        // Pushed back, but not all the way.
        const backTo = this.pile.length ? T.press.openX + (this.won - T.press.openX) * (1 - T.press.back * (0.4 + 0.6 * (1 - soft))) : T.press.openX;
        this.x += (backTo - this.x) * Math.min(1, dt * 7);
        this.won += (this.x - this.won) * Math.min(1, dt * 1.2);
        door.force = 0.7;
      }
      door.moveTo(this.x, MID);
      s.trip.lean = this.held ? this.arm * 0.8 : 0;
      if (this.held && door.x > T.press.shutX - 22) this.shut();
    } else if (this.mode === 'shut') {
      door.force = 5;
      door.moveTo(T.press.shutX, MID);
      s.trip.lean = 0;
      if (this.t > 0.34) {
        for (const p of this.pile) s.back(p);
        this.pile = [];
        this.mode = 'opening';
        this.t = 0;
      }
    } else {
      this.x += (T.press.openX - this.x) * Math.min(1, dt * 11);
      this.won = this.x;
      door.moveTo(this.x, MID);
      door.force = 1.5;
      if (this.t > 0.3) {
        this.mode = 'open';
        this.next = 0;
      }
    }
    s.world.container!.setOpen('door', 1);
  }

  private shut(): void {
    const { s } = this;
    this.mode = 'shut';
    this.t = 0;
    this.held = false;
    for (const p of this.pile) {
      s.world.release(p.bean.id);
      s.world.pop(p.bean.id, 'door', 900);
    }
    s.trip.shove(T.press.shock * Math.max(0.4, this.pile.length));
    s.thump(REAR + 10, MID, { x: 1, y: 0 }, 0.7 + 0.25 * this.pile.length);
    this.pumps = 0;
  }

  boarded(p: Person): void {
    this.pile = this.pile.filter((q) => q !== p);
  }

  mood(p: Person): Mood {
    if (this.mode === 'shut') return 'flying';
    const s = p.bean.squeeze;
    return s > 0.5 ? 'crushed' : s > 0.2 || this.held ? 'squeezed' : 'waiting';
  }

  hand(): HandPose | null {
    if (!this.held && this.mode !== 'shut') return null;
    const f = this.arm * (0.3 + 0.7 * this.s.trip.fill);
    return { x: this.door.x - 14, y: MID + 6, gesture: f > 0.45 ? 'strain' : 'push', press: 0.3 + 0.6 * this.arm, strain: f, angle: 0.03, scale: 1 };
  }

  leaf(): { x: number; y: number; half: number; angle: number; bend: number } {
    const o = this.s.rig.toView(this.door.x, MID);
    return { x: o.x, y: o.y, half: HALF, angle: this.s.rig.tilt.value, bend: Math.min(16, 26 * this.door.load) };
  }

  state(): Record<string, unknown> {
    return { mode: this.mode, held: this.held, x: this.door.x, pile: this.pile.length, load: this.door.load, arm: this.arm };
  }
}
