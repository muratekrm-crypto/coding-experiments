/**
 * With a free cursor the right button does two things: held still it does what the prompt says, moved it turns the
 * view. So its press waits for a moment to see which of the two is meant. Any other button turns the view as well
 * where it has nothing to do.
 */
import type { ActionId } from './actions';
import type { Change } from './input';

/** Pixels of movement that make it a drag, and seconds after which it is none any more. */
const MOVES = 5;
const WAITS = 0.13;

export interface Drag {
  readonly isDragging: boolean;
  /** Presses for the hands: without those that turn the view, and with those that had to wait. */
  sift(changes: readonly Change[], moved: { right: number; down: number }, dt: number, isFree: boolean): readonly Change[];
  /** This press found nothing to do. */
  begin(action: ActionId): void;
  end(): void;
}

export function createDrag(): Drag {
  let by: ActionId | null = null;
  let waiting: { change: Change; seconds: number; way: number } | null = null;

  return {
    get isDragging() {
      return by !== null;
    },
    begin(action) {
      by ??= action;
    },
    end() {
      [by, waiting] = [null, null];
    },
    sift(changes, moved, dt, isFree) {
      if (!isFree) {
        [by, waiting] = [null, null];
        return changes;
      }
      if (changes.length === 0 && !waiting) return changes;
      const passed: Change[] = [];
      if (waiting) {
        waiting.way += Math.abs(moved.right) + Math.abs(moved.down);
        waiting.seconds += dt;
        if (waiting.way > MOVES) [by, waiting] = [waiting.change.action, null];
        else if (waiting.seconds > WAITS) {
          passed.push(waiting.change);
          waiting = null;
        }
      }
      for (const change of changes) {
        const { action, isDown } = change;
        if (action === by && !isDown) by = null;
        else if (action === 'take_back' && isDown) waiting = { change, seconds: 0, way: 0 };
        else {
          if (waiting && action === 'take_back') passed.push(waiting.change);
          if (action === 'take_back') waiting = null;
          passed.push(change);
        }
      }
      return passed;
    },
  };
}
