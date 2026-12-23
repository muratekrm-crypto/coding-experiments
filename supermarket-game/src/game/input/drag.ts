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
  /** This press found nothing to do. If the button is up again already, nothing begins. */
  begin(action: ActionId): void;
  end(): void;
}

export function createDrag(): Drag {
  /** Buttons that are down, as far as anybody was told. Only those can turn the view. */
  const held = new Set<ActionId>();
  const turning = new Set<ActionId>();
  let waiting: { change: Change; seconds: number; way: number } | null = null;

  return {
    get isDragging() {
      return turning.size > 0;
    },
    begin(action) {
      if (held.has(action)) turning.add(action);
    },
    end() {
      turning.clear();
      waiting = null;
    },
    sift(changes, moved, dt, isFree) {
      if (!isFree) {
        turning.clear();
        waiting = null;
      }
      const passed: Change[] = [];
      if (waiting) {
        waiting.way += Math.abs(moved.right) + Math.abs(moved.down);
        waiting.seconds += dt;
        if (waiting.way > MOVES) {
          turning.add(waiting.change.action);
          waiting = null;
        } else if (waiting.seconds > WAITS) {
          passed.push(waiting.change);
          waiting = null;
        }
      }
      for (const change of changes) {
        const { action, isDown, isLost } = change;
        if (isDown) {
          held.add(action);
          if (isFree && action === 'take_back') waiting = { change, seconds: 0, way: 0 };
          else passed.push(change);
          continue;
        }
        held.delete(action);
        if (waiting?.change.action === action) {
          // Up again before it was clear what it is: a click. If it was cut off, nobody has asked for anything.
          if (!isLost) passed.push(waiting.change, change);
          waiting = null;
        } else if (!turning.has(action)) passed.push(change);
        turning.delete(action);
      }
      return passed;
    },
  };
}
