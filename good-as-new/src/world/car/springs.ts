/** The body on its four springs: it goes down where somebody leans on it, and takes a moment to calm down. */
import { clamp } from './sums.ts';

const TAU = 2 * Math.PI;
const STEP = 1 / 240;
/** N/m of one spring, metres to the wheels from the middle, kg of the body. */
const SPRING = 17_000;
const HALF = { x: 0.6, z: 1.2 };
const MASS = 820;
const TURNS = { roll: 260, pitch: 880 };
const DIES = 0.24;
/** Metres and radians that nobody sees any more. */
const CALM = 2e-5;
/** Metres before the rubber stops. */
const STOP = 0.055;

export interface Load {
  kg: number;
  /** In the space of the car. */
  x: number;
  z: number;
}

export class Springs {
  readonly #loads = new Map<string, Load>();
  /** Metres up, radians round Z and round X, and how fast. */
  up = 0;
  roll = 0;
  pitch = 0;
  #up = 0;
  #roll = 0;
  #pitch = 0;
  #shook = 0;

  /** Puts a weight on it, or takes it off with 0 kg. */
  load(key: string, load: Load | null): void {
    if (load === null || load.kg === 0) this.#loads.delete(key);
    else this.#loads.set(key, load);
  }

  /** Where it comes to rest. */
  #goal(): void {
    goal.up = goal.roll = goal.pitch = 0;
    this.#loads.forEach(add);
    goal.up = clamp(goal.up / (4 * SPRING), -STOP, STOP);
    goal.roll /= 4 * SPRING * HALF.x * HALF.x;
    goal.pitch /= 4 * SPRING * HALF.z * HALF.z;
  }

  /** `shake`: how the engine pulls while it stands. */
  settle(shake: number): void {
    this.#goal();
    goal.roll += (0.02 * shake) / (ROLL * ROLL);
    this.#rest();
  }

  #rest(): void {
    this.up = goal.up;
    this.roll = goal.roll;
    this.pitch = goal.pitch;
    this.#up = this.#roll = this.#pitch = 0;
  }

  /** `shake`: rad/s² with which the engine pulls at its mounts. */
  update(dt: number, shake: number): void {
    this.#goal();
    const steps = Math.min(40, Math.ceil(dt / STEP));
    if (steps === 0) return;
    const h = Math.min(dt, 40 * STEP) / steps;
    const [a, b, c] = [HEAVE, ROLL, PITCH];
    for (let k = 0; k < steps; k++) {
      this.#up += (a * a * (goal.up - this.up) - 2 * DIES * a * this.#up) * h;
      this.up += this.#up * h;
      this.#roll += (b * b * (goal.roll - this.roll) - 2 * DIES * b * this.#roll + 0.02 * shake) * h;
      this.roll += this.#roll * h;
      this.#pitch += (c * c * (goal.pitch - this.pitch) - 2 * DIES * c * this.#pitch) * h;
      this.pitch += this.#pitch * h;
    }
    // By itself it would never quite stop, and light on polished steel shows even that.
    const steady = shake === this.#shook;
    this.#shook = shake;
    if (!steady) return;
    goal.roll += (0.02 * shake) / (b * b);
    const calm = Math.max(Math.abs(goal.up - this.up), Math.abs(goal.roll - this.roll), Math.abs(goal.pitch - this.pitch)) < CALM
      && Math.max(Math.abs(this.#up), Math.abs(this.#roll), Math.abs(this.#pitch)) < CALM * a;
    if (calm) this.#rest();
  }

  /** A shove: a bonnet that falls shut, a bolt that lets go. Metres a second. */
  shove(up: number, roll = 0): void {
    this.#up += up;
    this.#roll += roll;
  }
}

const HEAVE = Math.sqrt((4 * SPRING) / MASS);
const ROLL = Math.sqrt((4 * SPRING * HALF.x ** 2) / TURNS.roll);
const PITCH = Math.sqrt((4 * SPRING * HALF.z ** 2) / TURNS.pitch);
/** Swings a second, for whoever wants to know how long it takes. */
export const HEAVES = HEAVE / TAU;

const goal = { up: 0, roll: 0, pitch: 0 };
function add({ kg, x, z }: Load): void {
  goal.up -= kg * 9.81;
  goal.roll -= kg * 9.81 * x;
  goal.pitch += kg * 9.81 * z;
}
