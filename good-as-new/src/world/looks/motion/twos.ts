/** People, smoke, dust and noises move twelve times a second, like puppets that somebody touches between two pictures. */
export const RATE = 12;

export class Twos {
  #owed = 0;
  /** How many poses have been set so far. */
  step = 0;

  /** Lets `dt` seconds pass and calls `pose` once for every new pose that is due. */
  pass(dt: number, pose: (step: number) => void): void {
    this.#owed += dt * RATE;
    // A trace of slack, so that twelve frames of a twelfth of a second are twelve poses.
    while (this.#owed >= 1 - 1e-6) {
      this.#owed = Math.max(0, this.#owed - 1);
      this.step++;
      pose(this.step);
    }
  }
}

/** Chance that is the same in every run: a number 0..1 for a whole number. */
export function luck(n: number, salt = 0): number {
  const x = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}
