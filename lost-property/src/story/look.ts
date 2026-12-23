/**
 * What there is to see, in words: for playing in a terminal, for the transcript, for the tidy player and the tests.
 * Whatever can be pointed at has a string: THING.region (and THING.region.low for what a low lamp adds), room.region, PERSON.look.region.
 * On papers the string is the text itself.
 */
import { HEADINGS } from './book.ts';
import type { Story } from './engine.ts';
import type { PersonId, Src, ThingId } from './types.ts';

/** Without the marks of the printer: {id|words}, _words_, *words*, ^words^. */
export const unmarked = (text: string): string => text.replace(/\{[\w-]*~?\|([^{}]*)\}/g, '$1').replace(/(?<!\\)[*_^]/g, '').replace(/\\(.)/g, '$1');

export interface Spot { src: Src; text: string; low?: string }

/** Everything on one thing, person, slip ('slip:c01.sidney') or in the room ('room') that can be pointed at now. */
export function spotsOf(story: Story, root: string): Spot[] {
  const { ix, save } = story, { strings } = ix;
  if (root.startsWith('slip:')) {
    const id = root.slice(5);
    return save.slips[id] ? HEADINGS.map(h => ({ src: `${root}#${h}`, text: strings.get(`${id}.slip.${h}`) ?? '' })) : [];
  }
  const regions = ix.regions.get(root) ?? [];
  if (ix.people.has(root)) return regions.flatMap(r => { const key = story.find(root, [`look.${r}`]); return key ? [{ src: `${root}#${r}`, text: strings.get(key)! }] : []; });
  const date = ix.days.find(d => d.n === save.day)?.date ?? '', today = (text: string): string => text.replace('{n}', String(Number(date.slice(8)))); // the leaf of the calendar
  const shut = Object.entries(ix.things.get(root)?.parts ?? {}).filter(([part]) => !save.things[root]?.open.includes(part)).flatMap(([, p]) => p.shows ?? []);
  return regions.filter(r => !shut.includes(r)).map(r => {
    const low = strings.get(`${root}.${r}.low`);
    return { src: `${root}#${r}`, text: today(unmarked(strings.get(`${root}.${r}`) ?? ix.inner.get(`${root}.${r}`) ?? '')), ...(low === undefined ? {} : { low }) };
  });
}

/** What one sees when somebody has the thing on: for 'try:t01.coat@tripp+turned' the string t01.coat.on.tripp+turned, or without the flags. */
export function triedText(story: Story, src: Src): string | undefined {
  const [head, ...flags] = src.slice(4).split('+'), key = head!.replace('@', '.on.'), { strings } = story.ix;
  return strings.get([key, ...flags].join('+')) ?? strings.get(key);
}

/** Who and what is in front of the clerk. */
export function around(story: Story): { hatch?: PersonId; others: PersonId[]; desk: ThingId[]; shelf: ThingId[]; gifts: ThingId[]; slips: string[] } {
  const { ix, save, q } = story, here = story.present(), hatch = here.find(p => q.here(p) === 'hatch');
  const at = (w: string): ThingId[] => Object.keys(save.things).filter(t => save.things[t]!.at === w);
  return {
    ...(hatch ? { hatch } : {}), others: here.filter(p => p !== hatch),
    desk: at('desk'), shelf: at('shelf').filter(t => !ix.shelf.includes(t)), gifts: at('shelf').filter(t => ix.shelf.includes(t)),
    slips: Object.keys(save.slips).filter(id => story.canStamp(id)),
  };
}

/** Every spot in front of the clerk. */
export function allSpots(story: Story): Spot[] {
  const a = around(story);
  return ['room', ...a.desk, ...(a.hatch ? [a.hatch] : []), ...a.others, ...Object.keys(story.save.slips).filter(id => story.save.now === `case:${id.split('.')[0]}`).map(id => `slip:${id}`)].flatMap(r => spotsOf(story, r));
}
