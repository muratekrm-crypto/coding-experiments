/**
 * The director counts seconds, and a body needs as long as it needs. So this is the only thing the cast
 * ever tells it: not yet. Whoever is still on the way, or in the middle of a gesture, hasn't done it,
 * and a sentence is over when its last word is.
 */
import type { PersonId } from '../../../sim/index.ts';
import type { Story } from '../../../story/index.ts';

/** They are at it for so many seconds more at the least, whatever the clock says. */
export function stillAt(story: Story, who: PersonId, seconds: number): void {
  const body = story.bodies[who];
  if (body === undefined) return;
  const { now } = body;
  now.until = Math.max(now.until, story.now + seconds);
  for (const run of story.runs) {
    const asked = run.does[who];
    if (asked !== undefined && asked.does === now.does) asked.until = Math.max(asked.until, run.time + seconds);
  }
}

/** A mouth is open for so many seconds more. Nought: that was the last word. */
export function stillSays(story: Story, seconds: number): void {
  const { now } = story.mouth;
  if (now === null) return;
  now.until = seconds > 0 ? Math.max(now.until, story.now + seconds) : Math.min(now.until, story.now);
}
