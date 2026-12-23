/** What the player is told about saving: one sentence each, and only when there is something to do or to know. */
import { clockText, dayOfSeason } from '../shared/calendar';
import { formatMoney } from '../shared/money';
import { capitalise } from '../shared/text';
import type { Returned } from './fit';
import type { Header } from './header';

/** Why something could not be done. */
export const REASONS = {
  damaged: 'This shop is damaged and cannot be opened.',
  newer: 'This shop comes from a newer version of the game. Load the page again.',
  not_found: 'This shop is no longer there.',
  full: 'There are five shops already. Close one down first.',
  no_text: 'This is not the text of a shop, or a part of it is missing.',
  not_kept: 'The shop could not be saved.',
} as const;
export type SaveReason = keyof typeof REASONS;

export const NOT_LASTING = 'This browser keeps nothing: the shop is gone when you close the page.';
export const LEFT_ALONE = 'Your old shop could not be opened. It is still there; this is a new one.';

export function otherPage(name: string): string {
  return `Another page has saved this shop, too, so here it goes on as “${name}”.`;
}

export function olderCopy({ season, day, time }: Header): string {
  return `The last save was damaged, so this is your shop as of ${capitalise(season)} ${dayOfSeason(day)}, ${clockText(time)}.`;
}

export function goodsReturned({ cents }: Returned): string {
  return cents > 0
    ? `Some of your things are no longer made. They went back for ƒ${formatMoney(cents)}.`
    : 'Some of your things are no longer made and went back.';
}
