/** The sounds as they are shipped keep to docs/style.md 4.2, and no event is forgotten. */
import { expect, it } from 'vitest';
import { coverage, findSoundPython, judge, LARGEST, measureSounds } from '../../tools/lib/sounds.mjs';
import { describeOnce } from '../lib/once.mjs';

const python = findSoundPython();

describeOnce('the pack of sounds', ['public/audio', 'art/kit/pack.py', 'art/sound', 'tools/lib/sounds.mjs', 'tests/audio/loudness.test.mjs'], () => {
  it.skipIf(!python)('has the right loudness, peaks, starts, ends and joints, and says what lies on the belt', () => {
    const { kinds, sounds, bytes, belt } = measureSounds(python);
    expect(sounds.flatMap((sound) => judge(sound, kinds).map((text) => `${sound.id}, ${text}`))).toEqual([]);
    expect(bytes).toBeLessThan(LARGEST);
    expect(Object.keys(belt).toSorted()).toEqual(['belt_bag', 'belt_card', 'belt_glass', 'belt_tin']);
    for (const [name, margin] of Object.entries(belt)) expect(margin, name).toBeGreaterThan(1);
  }, 180_000);
});

it('finds the events in the code, and knows them all', async () => {
  const { events, cues, unknown, contradictions } = await coverage();
  expect(events).toEqual(expect.arrayContaining(['carton.opened', 'slot.swept', 'slot.poured', 'phase.changed', 'front.changed', 'price.changed']));
  expect(events.filter((name) => !name.includes('.'))).toEqual([]);
  expect(cues).toEqual(expect.arrayContaining(['press', 'page.open', 'print']));
  // What has no sound yet is shown by `node tools/loudness.mjs --coverage` and does not stop anybody's work.
  expect({ unknown, contradictions }).toEqual({ unknown: [], contradictions: [] });
});
