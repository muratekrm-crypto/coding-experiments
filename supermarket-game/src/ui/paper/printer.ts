/** The till prints line by line. A press prints the rest at once. */
import { useEffect, useState } from 'preact/hooks';
import { cue } from '../cues';
import { after } from '../timers';

/** How many of `lines` can be seen by now; show only those. `hurry` puts all of them there. */
export function usePrinter(lines: number, secondsPerLine = 0.09): { printed: number; done: boolean; hurry(): void } {
  const [printed, setPrinted] = useState(0);
  const done = printed >= lines;
  useEffect(() => {
    if (done) return;
    return after(secondsPerLine, () => {
      cue('print', { value: (printed + 1) / lines });
      setPrinted(printed + 1);
    });
  }, [printed, done, lines, secondsPerLine]);
  return { printed, done, hurry: () => setPrinted(lines) };
}
