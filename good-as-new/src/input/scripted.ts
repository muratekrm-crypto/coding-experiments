/**
 * For test scripts. While the pointer is locked, the mouse of a script is somewhere else than the
 * cursor in the game, because locked mice only report how far they moved. This shifts a place by
 * the difference, so `click('bolt')` hits the bolt with the lock and without. While walking, going
 * towards a place that way turns the head until the place is in the middle.
 */
import type { ScreenPoint } from '../test/api.ts';
import type { Input } from './input.ts';
import type { Pointer } from './pointer.ts';

export function forScripts(input: Input, pointer: Pointer, hit: (name: string) => ScreenPoint | null): (name: string) => ScreenPoint | null {
  return (name) => {
    const place = hit(name);
    if (place === null || !input.lock.held) return place;
    return { x: place.x - pointer.at.x + input.mouse.x, y: place.y - pointer.at.y + input.mouse.y };
  };
}
