/** Checks a state the way a save file would find it: plain data, and every number a real one. */
import assert from 'node:assert/strict';

/** Fails with the path to the first thing that has no business in a car. */
export function stand(value: unknown, path: string): void {
  if (typeof value === 'number') assert.ok(Number.isFinite(value), `${path} is ${value}`);
  else if (Array.isArray(value)) value.forEach((one, i) => stand(one, `${path}[${i}]`));
  else if (typeof value === 'object' && value !== null) {
    assert.equal(Object.getPrototypeOf(value), Object.prototype, `${path} isn't plain`);
    for (const [key, one] of Object.entries(value)) stand(one, `${path}.${key}`);
  } else assert.ok(value === null || typeof value === 'string' || typeof value === 'boolean', `${path} is a ${typeof value}`);
}
