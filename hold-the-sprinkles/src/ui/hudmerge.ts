// The heads-up display's share of the feedback table's caps (src/content/feedback.ts, FEEDBACK_CAPS; job M6-21):
// "when a limit is reached events are merged rather than dropped". Two of the display's pop-ups merge here:
//   - the money pop under the wages: money paid while one is up is added to it, so the pop says the sum (with its
//     note if every part had the same one, without one if not), and it stays its two seconds from the last;
//   - the stat flash after a purchase: the same item bought again updates its own line to the newest value; other
//     items bought while it is up each get a line, the newest first, up to FEEDBACK_CAPS.statLines; past that
//     the oldest fold into one line, "and N more".
// The sales slip over the pouch merges pours already (slipdata.ts).

import { FEEDBACK_CAPS } from '../content/feedback.ts';
import { t, type StrKey } from '../i18n/index.ts';

export interface MoneyPop {
  mc: number;
  note: StrKey | null;
}

/** The pop that stands for `open` (still up, or null) and `mc` more paid now with `note`. */
export function mergePop(open: MoneyPop | null, mc: number, note: StrKey | null): MoneyPop {
  if (!open) return { mc, note };
  return { mc: open.mc + mc, note: open.note === note ? note : null };
}

export interface StatLine {
  item: string;
  words: () => string;
}

/** The stat flash's lines after `item` was bought (`words` says its new value), `open` being the lines still up. */
export function stackStat(open: readonly StatLine[], item: string, words: () => string): StatLine[] {
  return [{ item, words }, ...open.filter((l) => l.item !== item)];
}

/** What the flash says for its lines, in the language of the moment: at most FEEDBACK_CAPS.statLines lines. */
export function statText(lines: readonly StatLine[]): string[] {
  const cap = FEEDBACK_CAPS.statLines;
  if (lines.length <= cap) return lines.map((l) => l.words());
  return [...lines.slice(0, cap - 1).map((l) => l.words()), t('hud.statMore', { n: lines.length - (cap - 1) })];
}
