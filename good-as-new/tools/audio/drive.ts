/**
 * A stand-in for the simulation: just enough car to press the pedal, turn the key and get
 * believable parameters out, sixty times a second. Used by the sound scripts, the tests and the
 * bench page. The game itself never touches it.
 */
import { CHARACTERS } from '../../src/audio/dsp/engine.ts';
import type { CharacterId, EngineParams } from '../../src/audio/dsp/engine.ts';

/** What a person does to the car. */
export interface Controls {
  character: CharacterId;
  /** Ignition: with it off nothing burns. */
  on: boolean;
  /** The key held against its spring. */
  key: boolean;
  pedal: number;
  /** Uphill, 0 to 1. */
  hill: number;
  /** Degrees late. */
  spark: number;
  heat: number;
  /** Health of the four cylinders. */
  push: number[];
  battery: number;
}

export function parked(character: CharacterId = 'saloon'): Controls {
  return { character, on: false, key: false, pedal: 0, hill: 0, spark: 0, heat: 1, push: [1, 1, 1, 1], battery: 1 };
}

const STEP = 1 / 240;

export class Drive {
  rpm = 0;
  crank = 0.31;
  /** Turns the starter has made; the first drops of petrol need a moment to arrive. */
  #turned = 0;
  #caught = false;
  #flare = 0;
  #left = 0;
  #seed = 12345;

  /** Moves the car on by `dt` seconds and says what the engine sound needs to know. */
  tick(dt: number, controls: Controls): Partial<EngineParams> {
    this.#left += dt;
    while (this.#left >= STEP) {
      this.#left -= STEP;
      this.#move(controls);
    }
    const { character, pedal, spark, heat } = controls;
    const burning = controls.on && this.#caught;
    return {
      character,
      rpm: this.rpm,
      crank: this.crank,
      throttle: burning || controls.key ? Math.max(pedal, this.#choke(controls)) : pedal,
      load: 0,
      spark,
      heat,
      push: controls.push.map((p) => (burning ? p * this.#eager() : 0)),
      starter: controls.key && !this.running ? controls.battery : 0,
      oil: Math.min(1, this.rpm / 700) * (this.#turned > 9 ? 1 : 0.15),
    };
  }

  /** On its own feet, without the starter. */
  get running(): boolean {
    return this.#caught && this.rpm > 480;
  }

  get burning(): boolean {
    return this.#caught;
  }

  /** The first few turns after it catches, some cylinders are still dry. */
  #eager(): number {
    if (this.#turned > 9) return 1;
    return this.#chance() < 0.3 + this.#turned / 12 ? 1 : 0.15;
  }

  #choke({ heat }: Controls): number {
    return 0.05 * (1 - heat);
  }

  #chance(): number {
    this.#seed = (this.#seed * 1103515245 + 12345) & 0x7fffffff;
    return this.#seed / 0x7fffffff;
  }

  #move(c: Controls): void {
    const spec = CHARACTERS[c.character];
    const litres = spec.swept * 4;
    const w = (this.rpm * Math.PI) / 30;
    const turning = this.rpm / 60;
    if (!c.on) this.#caught = false;
    if (c.on && !this.#caught && this.rpm > 90) {
      const health = c.push.reduce((a, b) => a + b, 0) / 4;
      if (this.#turned > (c.heat > 0.6 ? 2.2 : 6.5) && health > 0.4) {
        this.#caught = true;
        // Whoever starts an old car gives it a little pedal.
        this.#flare = 0.055;
      }
    }
    if (this.rpm < 40 && !c.key) {
      this.#caught = false;
      this.#turned = 0;
    }
    this.#turned += turning * STEP;

    // Air that gets past the throttle in a second is about constant, so filling falls with speed.
    this.#flare *= 1 - STEP / 0.7;
    const open = 0.05 + this.#flare + this.#choke(c) * 0.7 + 0.95 * c.pedal ** 1.5 * (spec.throat / 3.4) * (1.3 / litres);
    const filling = Math.min(0.93, open / Math.max(0.12, this.rpm / 6000));
    const breath = 1 - 0.35 * Math.max(0, this.rpm / 6000 - 0.55) ** 1.2;
    const timing = Math.max(0.2, 1 - (c.spark / 48) ** 2);
    const health = this.#caught ? c.push.reduce((a, b) => a + b, 0) / 4 : 0;
    // Below a quarter full there is too much old gas in the way to push at all.
    const burn = 120 * litres * Math.max(0, filling * breath - 0.25) * timing * health;
    const drag = (9 + this.rpm * 0.0035 + 6 * (1 - filling) + 7 * (1 - c.heat)) * litres * 0.75
      + (this.rpm / 6000) ** 2 * 14;
    const hill = c.hill * 62 * litres * Math.min(1.2, this.rpm / 2400);
    const pulling = c.key && !this.running;
    const starter = pulling ? 75 * litres * c.battery * Math.max(0, 1 - this.rpm / (265 * Math.sqrt(c.battery) + 1)) : 0;

    // In gear the whole car hangs on the flywheel.
    const mass = spec.inertia * 1.15 * (1 + 5 * Math.min(1, c.hill * 3));
    const next = w + ((burn + starter - drag - hill) / mass) * STEP;
    this.rpm = Math.max(0, (next * 30) / Math.PI);
    if (this.rpm < 25 && !pulling) this.rpm = 0;
    this.crank = (this.crank + (this.rpm / 60) * STEP) % 2;
  }
}
