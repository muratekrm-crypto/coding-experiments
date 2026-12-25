/** Something that goes where it is wanted, begins softly and ends softly, and never past it from a standstill: an arm that makes room. */
export interface Moving {
  is: number;
  /** Per second. */
  goes: number;
}

/** So many seconds on. `quick`: rounds per second times 2π. After a long pause it is there at once. */
export function goSoftly(moving: Moving, wanted: number, dt: number, quick: number): void {
  if (dt > 1) {
    moving.is = wanted;
    moving.goes = 0;
    return;
  }
  const lacks = moving.is - wanted;
  const pulls = moving.goes + quick * lacks;
  const left = Math.exp(-quick * dt);
  moving.is = wanted + (lacks + pulls * dt) * left;
  moving.goes = (moving.goes - pulls * quick * dt) * left;
}
