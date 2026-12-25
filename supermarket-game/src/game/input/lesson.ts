/**
 * Where the mouse cannot be caught the cursor turns the view near the edges, which everybody finds out, and when it is
 * dragged, which nobody guesses. A slip says so where nothing else is to be said, until it was done once, or has been read.
 */
import type { Settings } from '../../settings';

export interface Lesson {
  readonly isNeeded: boolean;
  /** The view was dragged so many pixels. */
  drags(pixels: number): void;
  /** The slip was there for so many seconds more. */
  shows(seconds: number): void;
}

/** In `settings.known`. */
const NAME = 'look.drag';
/** About a quarter of a turn. */
const ENOUGH = 200;
const READ = 12;

export function createLesson(settings: Settings): Lesson {
  let [pixels, seconds] = [0, 0];
  const lesson: Lesson = {
    get isNeeded() { return !settings.get('known')[NAME]; },
    drags(more) {
      pixels += more;
      end();
    },
    shows(more) {
      seconds += more;
      end();
    },
  };
  function end(): void {
    if ((pixels >= ENOUGH || seconds >= READ) && lesson.isNeeded) settings.set('known', { ...settings.get('known'), [NAME]: 1 });
  }
  return lesson;
}
