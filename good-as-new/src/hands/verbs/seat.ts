/**
 * What the driver has, reached for from outside through the window: the key, the knob for the lights, the horn.
 * A click means "start it". The left hand comes in past the frame, turns the key, gives the lamps a breath, holds
 * it against its spring until the engine has caught, and lets go; or it gives up when a driver would, and stays on
 * the key for a moment as if it had heard something. Whoever keeps the button down holds the key themselves, for as
 * long as they like. On an engine that runs a click turns it off.
 *
 * The rules hear of it when the hand is there, never at the click. Whoever has walked off meanwhile hasn't turned
 * anything, and a key that nobody holds is brought back by its spring.
 */
import { Vector3 } from 'three';
import { chokeFor } from '../../sim/car/driver.ts';
import type { Elsewhere, Act, Arm, Put, Stand } from '../elsewhere.ts';
import { turnedBy } from '../elsewhere.ts';
import { FLAT, PALM, PINCH, STRAP } from '../holds.ts';
import type { Ask } from './feel/ask.ts';

/** Something on the dashboard, wherever that is by now. */
export interface Knob {
  /** Where two fingers take it, or a palm lies on it. */
  readonly at: Vector3;
  /** Out of the dashboard, towards whoever sits there. */
  readonly axis: Vector3;
}

export interface Dash {
  readonly key: Knob;
  readonly horn: Knob;
  readonly lights: Knob;
}

export interface Cabin {
  /** Of the car that is there now. */
  readonly dash: () => Dash;
  /** Its key, as one sees it. */
  readonly key: () => Key;
  /** Where one leans in there. */
  readonly stand: Stand;
  /** The street has the voice of a horn (`Street.toot`). */
  readonly toot: (at: Vector3) => void;
  /** A switch has clicked. */
  readonly clicks: (at: Vector3) => void;
  /** Something has been done that a save should know. */
  readonly did: () => void;
}

/** How far a key goes, in radians, and its three places as shares of that. */
const WAY = (95 * Math.PI) / 180;
const PLACES = { off: 0, on: 54 / 95, start: 1 } as const;
type Place = keyof typeof PLACES;
/** A spring against a cam: quick, stiffer towards the starter, and it doesn't ring for long. Per second squared, and per second. */
const [STIFF, DAMP, STEPS] = [900, 46, 240] as const;
/** What hangs from it: how it swings back, how it dies down, and how the key takes it along. */
const FOB = { back: 130, dies: 2.6, taken: 7, shaken: 6 } as const;

/** The key as one sees it, and what hangs from it. It goes where the rules have it, as fast as a hand turns it. */
export class Key {
  /** Radians, clockwise for whoever sits there. */
  turned = 0;
  /** Radians what hangs from it is off the plumb line. */
  swing = 0;
  #speed = 0;
  #swings = 0;
  #place: Place | null = null;
  /** Has gone on in this frame already, for the hand that is on it. */
  #gone = false;

  /** It has reached another of its places. */
  readonly #notch: (place: Place) => void;

  constructor(notch: (place: Place) => void = () => {}) {
    this.#notch = notch;
  }

  /** As a share of its way, for whoever draws it. */
  get share(): number {
    return this.turned / WAY;
  }

  /** `shake`: metres the engine rocks the car by. Whoever asks first in a frame moves it, and whoever asks later finds it there. */
  step(dt: number, place: Place, shake = 0): void {
    if (this.#gone) return;
    this.#gone = true;
    if (this.#place === null) this.turned = PLACES[place] * WAY;
    else if (this.#place !== place) this.#notch(place);
    this.#place = place;
    const steps = Math.max(1, Math.ceil(dt * STEPS));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.#speed += ((PLACES[place] * WAY - this.turned) * STIFF - this.#speed * DAMP) * h;
      this.turned += this.#speed * h;
      this.#swings += (-this.swing * FOB.back - this.#swings * FOB.dies - this.#speed * FOB.taken + Math.sin(this.turned * 40 + i) * shake * FOB.shaken) * h;
      this.swing += this.#swings * h;
    }
  }

  /** The picture is made. */
  drawn(): void {
    this.#gone = false;
  }
}

type Switch = keyof Dash;
/**
 * How a hand lies on each of them. Between key and door there is less room than a hand is wide. So it comes over the
 * sill from above, thumb down, and has its back towards the wheel; that way it stands before none of the clocks, too.
 */
interface Lies {
  readonly back: Vector3;
  readonly part: Vector3;
  readonly hold: Put['hold'];
  readonly elbow: number;
  readonly shoulder: Put['shoulder'];
}
const LIES: Readonly<Record<Switch, Lies>> = {
  key: { back: new Vector3(0.81, 0.34, 0.3).normalize(), part: PINCH, hold: STRAP, elbow: 49, shoulder: [0.28, -0.1, -0.01] },
  lights: { back: new Vector3(0.65, 0.66, 0.55).normalize(), part: PINCH, hold: STRAP, elbow: -27, shoulder: [0.24, -0.08, -0.12] },
  horn: { back: new Vector3(-0.1, 0.8, 0.55).normalize(), part: PALM, hold: FLAT, elbow: 40, shoulder: [0.2, -0.1, 0.1] },
};
/** What the wrist does of the turn of a key. An arm that comes in like that hasn't much more left in it, and the rest is done by the fingers. */
const WRIST = 0.35;
/** The way in from there, in metres: down past the frame of the little window, and the last of it straight at the key. */
const IN = new Vector3(0.042, 0.011, 0.09);
/** Outside, above the sill. A hand that went straight from a pocket to the key would go through the door. */
const OVER = { at: new Vector3(-0.825, 1.206, -0.002), elbow: 14, shoulder: [0.477, 0.094, -0.25] } as const;
/** Metres from there it is far enough round the corner, and short of the key it counts as being there; and seconds nobody waits longer for either. */
const [ROUND, THERE, LATE] = [0.175, 0.006, 0.7];
/** Seconds a hand has to be on a new way before anybody asks how far it still has to go. */
const LEAVES = 0.04;
/** Seconds: the fingers close, they stay a moment when all is well, and longer when somebody listens for what went wrong. */
const [CLOSES, STAYS, LISTENS] = [0.07, 0.32, 1.3];
/** Seconds a palm lies on a horn, and a knob is held after it has gone. */
const TOUCHES = 0.24;

/** A hand on one of them: over the sill, to it, and the same way out again. */
abstract class Reaching implements Act {
  readonly side = 'left';
  readonly stand: Stand;
  readonly name: Switch;
  protected readonly cabin: Cabin;
  protected time = 0;
  #way: 'over' | 'to' | 'there' | 'back';

  /** `inside`: that hand is in there already. */
  constructor(cabin: Cabin, name: Switch, inside: boolean) {
    [this.cabin, this.stand, this.name, this.#way] = [cabin, cabin.stand, name, inside ? 'to' : 'over'];
  }

  step(dt: number, arm: Arm): boolean {
    this.time += dt;
    this.#puts(dt, arm);
    if (this.#way === 'there') {
      if (!this.has()) this.#heads('back');
      return true;
    }
    if (this.time < LEAVES || (arm.left > (this.#way === 'to' ? THERE : ROUND) && this.time < LATE)) return true;
    if (this.#way === 'back') return false;
    this.#heads(this.#way === 'over' ? 'to' : 'there');
    return true;
  }

  #puts(dt: number, arm: Arm): void {
    const { at, axis } = this.cabin.dash()[this.name];
    const { back, ...lies } = LIES[this.name];
    const turned = turnedBy(back, axis, -this.turned(dt) * WRIST);
    if (this.#way === 'over' || this.#way === 'back') arm.puts({ ...lies, ...OVER, where: this.#way, back: turned, closed: 0.1 });
    else arm.puts({ ...lies, where: this.name, at, back: turned, closed: this.#way === 'there' ? 1 : 0.1, clear: IN });
  }

  #heads(way: 'to' | 'there' | 'back'): void {
    [this.#way, this.time] = [way, 0];
  }

  /** It is wanted there once more, before it has gone. */
  protected returns(): void {
    if (this.#way === 'back') this.#heads('to');
  }

  /** Radians it is turned while the hand is on it. */
  protected turned(_dt: number): number {
    return 0;
  }

  /** The hand is there. False when it has nothing more to do. */
  protected abstract has(): boolean;
}

/** The knob is pulled or pushed, and the horn pressed: once, as soon as the hand is there. */
class Touching extends Reaching {
  readonly #does: () => void;
  #done = false;

  constructor(cabin: Cabin, name: Switch, inside: boolean, does: () => void) {
    super(cabin, name, inside);
    this.#does = does;
  }

  protected has(): boolean {
    if (!this.#done && this.time > CLOSES) {
      this.#done = true;
      this.time = 0;
      this.#does();
    }
    return !this.#done || this.time < TOUCHES;
  }
}

/**
 * `takes`: two fingers close round it. `wakes`: whoever knows this car turns it, breathes, starts and lets go.
 * `holds`: the player holds it against the spring. `listens`: it hasn't caught. `stays`: it is done, off or running.
 */
type Phase = 'takes' | 'wakes' | 'holds' | 'listens' | 'stays';

class Turning extends Reaching {
  readonly #ask: Ask;
  #phase: Phase = 'takes';
  /** The button is still down since the press that asked for this. */
  #down: () => boolean;
  /** The starter has been on since somebody asked for it. */
  #cranked = false;

  constructor(cabin: Cabin, ask: Ask, inside: boolean, down: () => boolean) {
    super(cabin, 'key', inside);
    [this.#ask, this.#down] = [ask, down];
  }

  /** Another click, before the hand has gone. */
  again(down: () => boolean): void {
    this.#down = down;
    // Whoever clicks while the starter turns has heard enough.
    if (this.#phase === 'wakes' && this.#ask.run.live.controls.key === 'start') this.#lets();
    else if (this.#phase === 'listens' || this.#phase === 'stays') {
      this.#goes('takes');
      this.returns();
    }
  }

  /** Nobody holds it any more: they have walked off. */
  left(): void {
    if (this.#phase === 'wakes' || this.#phase === 'holds') springs(this.#ask);
  }

  protected override turned(dt: number): number {
    const key = this.cabin.key();
    key.step(dt, this.#ask.run.live.controls.key, this.#ask.now.shake.amp);
    return key.turned;
  }

  #goes(phase: Phase): void {
    this.#phase = phase;
    this.time = 0;
  }

  protected has(): boolean {
    const { live } = this.#ask.run;
    switch (this.#phase) {
      case 'takes':
        if (this.time >= CLOSES) this.#turns();
        return true;
      case 'wakes':
        if (live.controls.key === 'start') {
          this.#cranked = true;
          if (this.#down()) {
            // From here on it is the player's own hand, and the spring comes when that lets go.
            this.#ask.controls({ key: 'start' });
            this.#goes('holds');
          }
        } else if (this.#cranked || live.wheel.wish === 'nothing') this.#lets();
        return true;
      case 'holds':
        if (!this.#down()) this.#lets();
        return true;
      case 'listens':
        if (this.time < LISTENS) return true;
        this.#ask.controls({ key: 'off', choke: 0 });
        this.#done();
        return true;
      case 'stays':
        return this.time < STAYS;
    }
  }

  #turns(): void {
    const { live } = this.#ask.run;
    if (live.running) {
      this.#ask.controls({ key: 'off', throttle: 0, choke: 0 });
      return this.#done();
    }
    this.#cranked = false;
    this.#ask.wish('start');
    this.#goes('wakes');
  }

  /** Back to where the spring brings it. */
  #lets(): void {
    springs(this.#ask);
    if (this.#ask.run.live.running) this.#done();
    else this.#goes('listens');
  }

  #done(): void {
    this.cabin.did();
    this.#goes('stays');
  }
}

/** The key goes back from the starter by itself, and whoever sat at the wheel in one's mind has nothing more to wish. */
function springs(ask: Ask): void {
  const { key } = ask.run.live.controls;
  ask.controls({ key: key === 'start' ? 'on' : key, throttle: 0 });
}

/** So far a choke may be from where it belongs before somebody sees to it. */
const CARES = 0.05;

/**
 * What one can do through the window. `press` says what somebody has clicked on; `step` belongs into every frame,
 * before the rules go on or after them.
 */
export class Sitting {
  readonly #elsewhere: () => Elsewhere;
  readonly #ask: Ask;
  readonly #cabin: Cabin;
  #act: Reaching | null = null;

  constructor(elsewhere: () => Elsewhere, ask: Ask, cabin: Cabin) {
    [this.#elsewhere, this.#ask, this.#cabin] = [elsewhere, ask, cabin];
  }

  /** The hand is on its way to one of them, or there. */
  get on(): Switch | null {
    return this.#act?.name ?? null;
  }

  /** `down`: whether the button is still down. */
  press(name: Switch, down: () => boolean): void {
    if (this.#act instanceof Turning && name === 'key') return this.#act.again(down);
    // Whoever has just had it somewhere in there doesn't take it out first.
    const inside = this.#act !== null;
    this.#lets();
    this.#act = name === 'key' ? new Turning(this.#cabin, this.#ask, inside, down) : new Touching(this.#cabin, name, inside, name === 'horn' ? this.#toots : this.#switches);
    this.#elsewhere().start(this.#act);
  }

  readonly #toots = (): void => this.#cabin.toot(this.#cabin.dash().horn.at);
  readonly #switches = (): void => {
    this.#cabin.clicks(this.#cabin.dash().lights.at);
    // Whoever has the engine idle goes on having it so.
    const { wheel: { wish, aim }, controls: { lights } } = this.#ask.run.live;
    this.#ask.controls({ lights: !lights });
    if (wish === 'idle') this.#ask.wish(wish, aim);
    this.#cabin.did();
  };

  step(): void {
    if (this.#act !== null && this.#elsewhere().arms.left.act !== this.#act) this.#lets();
    this.#chokes();
  }

  #lets(): void {
    if (this.#act instanceof Turning) this.#act.left();
    this.#act = null;
  }

  /** Nobody sits there who would push it in as the engine gets warm. The hand that has started it does that, too. */
  #chokes(): void {
    const { live, car } = this.#ask.run;
    if (!live.running || live.road !== null || live.wheel.wish !== 'nothing' || live.controls.key === 'off') return;
    const goal = chokeFor(car.heat.engine);
    if (Math.abs(live.controls.choke - goal) > CARES || (goal === 0 && live.controls.choke > 0)) this.#ask.controls({ choke: goal });
  }

  /** The car is gone. */
  leaves(): void {
    this.#act = null;
  }

  /** Another car, or a save: nobody has a hand there, and what it held springs back. */
  recall(): void {
    this.leaves();
    const { controls, wheel } = this.#ask.run.live;
    if (controls.key === 'start' || wheel.wish === 'start') springs(this.#ask);
  }
}
