/** What of all that happens you notice yourself, and nobody has to say. The words are in `words/noticed.ts`. */
import type { StoryEvent } from '../content/story/types.ts';
import type { Noticed } from '../content/words/index.ts';

export function noticeOf(event: StoryEvent): { what: Noticed; it?: string } | null {
  switch (event.type) {
    case 'car.stopped':
      return { what: `stopped.${event.why}` };
    case 'engine.baked':
    case 'engine.laboured':
      return { what: event.type };
    case 'fluid.runs':
      return { what: `runs.${event.fluid}` };
    case 'fluid.poured':
      return event.over > 0.05 ? { what: 'poured.over' } : null;
    case 'bolt.turned':
      return event.feels === undefined ? null : { what: `bolt.${event.feels}` };
    default:
      return null;
  }
}
