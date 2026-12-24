import { Container } from 'pixi.js';
import { BusView, type BusPose, type Spot } from '../bus.ts';
import { CAB, CHASSIS, DARK, WHEEL_R } from '../bus/art.ts';
import { INK } from '../palette.ts';
import { clamp01, ramp } from './shape.ts';

const MINE = ['cab.roof', 'cab.hood', 'cab.mirror', 'cab.window', 'cab.nose', 'bumper', 'whistle', 'wheel.front'] as const;

/**
 * The cab of Act I, without its cabin: the same `BusView`, the same picture, the same face, driver and wheel. It must never look any
 * different, so nothing of it is drawn anew here: this file only calls the parts of `BusView` that draw a cab, in the same order.
 * (They are private there. Written with brackets the compiler still checks their types, and complains here if they change.)
 */
export class Cab {
  readonly view: Container;
  private spin = 0;
  private gone = 0;
  /** So many times its size it is drawn, from the joint to the right and from the street up: behind a belly that is a town nobody would find it. */
  grow = 1;

  constructor(readonly bus: BusView) {
    this.view = new Container({ label: 'cab' });
  }

  /** Take the views out of the `BusView`. From now on only the cab of it is drawn, by `update`. */
  take(): void {
    this.view.addChild(this.bus['rear'].view, this.bus['driver'].view, this.bus['over'].view);
  }

  /** Give the views back to the `BusView`, so that it can draw the whole bus again. */
  release(): void {
    const { bus } = this;
    bus.back.addChildAt(bus['rear'].view, 0);
    bus.front.addChildAt(bus['driver'].view, 0);
    bus.front.addChildAt(bus['over'].view, 1);
  }

  /** `cab` = the joint and how it leans; `sign` = how much the belly leans on the sign, 0..1; `mid` = where the belly is, for worried looks. */
  update(pose: BusPose, at: { x: number; y: number; tilt: number }, mid: { x: number; y: number }, sign: number, dt: number): void {
    const { bus } = this;
    bus['time'] += dt;
    const t = bus['time'];
    const strain = clamp01(pose.strain);
    const burst = pose.state === 'burst';
    const driving = pose.state === 'driving';
    const since = pose.since ?? 9;
    const shake = burst ? 0 : ramp(strain, 0.62, 1) * 3.2;
    const cx = at.x + shake * Math.sin(t * 71) + (driving ? 0.8 * Math.sin(t * 31) : 0);
    const cy = at.y + shake * Math.sin(t * 83 + 1) + (driving ? 1.6 * Math.sin(t * 27) : 0.7 * Math.sin(t * 21));
    const cos = Math.cos(at.tilt);
    const sin = Math.sin(at.tilt);
    const C = (x: number, y: number): { x: number; y: number } => ({ x: cx + x * cos - y * sin, y: cy + x * sin + y * cos });
    const place = (x: number, y: number, rot = 0, sx = 1, sy = sx): { x: number; y: number; rot: number; sx: number; sy: number } => ({ ...C(x, y), rot: rot + at.tilt, sx, sy });
    const { pics } = bus['art'];
    const spots = bus['spots'];
    spots['belly.mid'].x = mid.x;
    spots['belly.mid'].y = mid.y;

    // Its room, behind the driver.
    const r = bus['rear'];
    r.boil = bus.boil;
    r.begin(cx, cy);
    const room = [[6, -356], [180, -354], [230, -216], [226, -170], [6, -170]].flatMap(([x, y]) => {
      const q = C(x!, y!);
      return [q.x, q.y];
    });
    r.area(room, DARK, (_x, y) => 0.4 * clamp01((y - cy + 330) / 160));
    r.pic(pics.seat, place(62, -118, 0, 1.05));
    r.end(t);
    bus['drawDriver'](pose, strain, burst, since, C, at.tilt, dt);

    const b = bus['over'];
    b.boil = bus.boil;
    b.begin(cx, cy);
    // The wheel stays on the street as long as the spring can reach it, and then hangs from it.
    const top = C(CAB.wheel.x, CHASSIS);
    const reach = 74;
    const wy = Math.min(pose.ground - WHEEL_R, top.y + reach + WHEEL_R);
    const air = Math.max(0, pose.ground - WHEEL_R - wy);
    const dangle = air > 0 ? 0.05 * Math.sin(t * 3.1) + 0.02 * Math.sin(t * 7) : 0;
    const wx = top.x + dangle * 120;
    // In the air it only turns because nobody told it to stop.
    const far = pose.distance ?? 0;
    if (air > 4) this.spin += dt * 1.6;
    const squat = 1 - 0.1 * ramp(strain, 0.3, 1) * (1 - ramp(air, 0, 12));
    const cap = wy - WHEEL_R * squat - 5;
    const gap = Math.max(5, cap - top.y + 8);
    b.pic(pics.spring, { x: top.x, y: top.y - 5, rot: -dangle, sx: 1 + 0.25 * (1 - Math.min(1, gap / 44)), sy: gap / 40 });
    b.ribbon([wx - 44, cap + 4, wx + 44, cap + 4 + dangle * 60], 6, INK);
    b.ribbon([wx, cap + 4, wx, wy], 7, INK);
    b.pic(pics.wheel, { x: wx, y: wy + (1 - squat) * WHEEL_R, rot: far / WHEEL_R + this.spin, sx: 2 - squat, sy: squat });

    const lag = Math.sin(t * 5.2) * 0.02 + shake * 0.02 * Math.sin(t * 60);
    b.pic(pics.sign, place(CAB.sign.x + 10 * sign, CAB.sign.y + 4 + 10 * sign, lag + 0.13 * sign, 1 + 0.05 * sign, 1 - 0.3 * sign));
    bus['drawWhistle'](b, place, strain, t);
    b.pic(pics.steering, place(CAB.steering.x, CAB.steering.y, 0.05 * Math.sin(t * 3) + (burst ? 0.5 * Math.sin(t * 2) : 0)));
    b.pic(pics.cab, place(0, 0));
    b.pic(pics.mirror, place(CAB.mirror.x, CAB.mirror.y, lag * 2 + ramp(strain, 0.4, 0.9) * 0.25));
    bus['drawFace'](b, pose, strain, burst, since, C, at.tilt, dt);
    b.end(t);

    const set = (s: Spot, x: number, y: number): void => {
      const q = C(x, y);
      s.x = q.x;
      s.y = q.y;
      s.angle = at.tilt;
    };
    set(spots['cab.roof'], 116, -388);
    set(spots['cab.hood'], 310, -224);
    set(spots['cab.mirror'], CAB.mirror.x + 40, CAB.mirror.y - 20);
    set(spots['cab.window'], 110, -284);
    set(spots['cab.nose'], CAB.nose.x, CAB.nose.y);
    set(spots.bumper, CAB.bumper.x, CAB.bumper.y);
    set(spots.whistle, CAB.whistle.x, CAB.whistle.y - 50);
    spots['wheel.front'].x = wx;
    spots['wheel.front'].y = wy;
    spots['wheel.front'].angle = far / WHEEL_R + this.spin;
    this.gone = air;
    const { grow } = this;
    this.view.scale.set(grow);
    this.view.position.set(at.x * (1 - grow), pose.ground * (1 - grow));
    if (grow === 1) return;
    for (const a of MINE) {
      const q = spots[a];
      q.x = at.x + (q.x - at.x) * grow;
      q.y = pose.ground + (q.y - pose.ground) * grow;
    }
  }

  /** How high the front wheel hangs above the street. */
  get air(): number {
    return this.gone;
  }

  /** Move everything that Act I has bolted on to where its anchor is now. Those at the cab, and those at the belly. */
  carry(): void {
    const spots = this.bus['spots'];
    for (const { anchor, node, turn } of this.bus['bolted']) {
      node.position.set(spots[anchor].x, spots[anchor].y);
      if (turn) node.rotation = spots[anchor].angle;
    }
  }
}
