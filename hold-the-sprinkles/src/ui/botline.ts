// The line under the counter for a busbot done with its block (job M6-25b; CMF-038). docs/SPEC.md, "Attention": "No
// information is carried by sound alone or by voice." When a busbot finishes its block and takes no other (it has no
// route planner, or the planner has nothing left for it), the rules send botDone: its beep is heard wherever the
// player is (audio/sfx.ts), but the bot is seen coming back only where it is in view (botBack), and the map says
// "Block done" only while it is open. So the heads-up display says it too, on the hint line under the counter.
//
// It is news, not the answer to what the player did: a lasting hint (covered by another, it comes back after) that
// waits its turn rather than covering what is on the line (a passing answer to the player's own press, covered,
// would be lost), and not a notice that can wait (the handbook's pages): it is about what just happened. Busbots
// done while it waits or while it is up are counted into the one line, which is said again with the new count and
// stays its whole time from the last one; a busbot given a block meanwhile, by the player on the map or by the
// planner, is waiting no longer and is taken out of it (the line goes when none is left). Time away sends no
// botDone: the away credit folds the crew's chatter into its receipt (sim/away.ts), so a return brings no burst of
// these lines. At the last one the crew stops for good (sim/crew.ts crewWork) and its banner says "Everything else
// has stopped": the line goes then, and the busbots done in that tick say nothing (hud.ts), so it does not talk
// over the end. No DOM here: the heads-up display draws what the hint line holds.

import { FEEDBACK } from '../content/feedback.ts';
import { fmtInt, t } from '../i18n/index.ts';
import type { HintLine } from './hintqueue.ts';

/** The id the line goes by on the hint line. */
export const BOT_LINE = 'hint.botDone';
/** Seconds it stays on the line, counted from the last busbot done: the feedback table's for the row. */
export const BOT_LINE_SECONDS = FEEDBACK.botDone.secs;

export class BotLine {
  /** The busbots the line speaks for, by index, in the order they finished (while it is on the line or waiting for it). */
  readonly bots: number[] = [];
  private readonly line: HintLine;
  /** Called whenever the line starts to show, and when it shows one busbot more (the feedback table's `hint` sight). */
  private readonly shown: () => void;

  constructor(line: HintLine, shown: () => void = () => {}) {
    this.line = line;
    this.shown = shown;
  }

  /** Busbot `bot` finished its block and waits for another. True when the words on the line changed now. */
  done(bot: number): boolean {
    return this.change(bot, true);
  }

  /** Busbot `bot` was given a block, or had its block taken away: it is not waiting for one any more. True when the words on the line changed now. */
  given(bot: number): boolean {
    return this.change(bot, false);
  }

  /** No busbot is waiting any more (the crew has stopped at the last one): the line goes. True when it was there. */
  clear(): boolean {
    const there = this.line.has(BOT_LINE);
    this.bots.length = 0;
    if (there) this.line.drop(BOT_LINE);
    return there;
  }

  /** What the line says, in the language of the moment: the busbot by its number on the map, or how many. */
  words(): string {
    const b = this.bots;
    return b.length === 1 ? t('hint.botDone', { n: fmtInt(b[0] + 1) }) : t('hint.botsDone', { n: fmtInt(b.length) });
  }

  private change(bot: number, done: boolean): boolean {
    const bots = this.bots;
    // nothing of it on the line or waiting: the busbots it spoke for before have had their say
    if (!this.line.has(BOT_LINE)) bots.length = 0;
    const at = bots.indexOf(bot);
    if (done ? at >= 0 : at < 0) return false;
    if (done) bots.push(bot);
    else bots.splice(at, 1);
    if (bots.length === 0) {
      this.line.drop(BOT_LINE);
      return true;
    }
    // up now: said again with the new count, and its whole time again from a busbot just done
    if (this.line.restate(BOT_LINE, done ? BOT_LINE_SECONDS : 0)) {
      if (done) this.shown();
      return true;
    }
    // waiting: queued anew (a copy waiting to come back after it was covered holds the words it had then), its
    // words made when it shows, from the busbots waiting at that moment
    this.line.drop(BOT_LINE);
    this.line.wait({ id: BOT_LINE, secs: BOT_LINE_SECONDS, kind: 'lasting', low: false, make: () => this.make() });
    return false;
  }

  /** The line's turn has come: its words, made again on a change of language, or nothing when no busbot is left waiting. */
  private make(): (() => string) | null {
    if (this.bots.length === 0) return null;
    this.shown();
    return () => this.words();
  }
}
