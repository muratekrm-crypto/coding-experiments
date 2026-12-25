// The page when the game cannot be drawn: the browser would not start WebGL 2, or the renderer could not be made
// with it (docs/SPEC.md, "Browsers": "If a WebGL 2 context cannot be created, or is lost while playing, the game
// says so in plain words and recovers where it can; it does not show a blank page."; job M7-1). It is the title as
// the game shows it, with the menu given over to why and what to do (and a reload once that is done), the
// language to choose, and the time cards, each saved shift with its Export: the saves need no picture, and a player
// is never locked out of a shift by a browser that will not draw it. Nothing here starts the game.

import { onLocaleChange, type Locale } from '../i18n/index.ts';
import { WebLocks } from '../platform/locks.ts';
import { browserStore } from '../platform/settings.ts';
import { IdbRecords } from '../platform/storage.ts';
import { TitleScreen } from '../ui/title.ts';
import { ClosingCopies } from './closing.ts';
import { exportSlotFile } from './shift.ts';
import { SLOTS, Slots, type Card } from './slots.ts';

export interface NoWebglParts {
  /** Where the page goes (the interface's root). */
  ui: HTMLElement;
  /** A language chosen on the page: remembered, and the page says it again in it. */
  language(l: Locale): void;
  /** The language changed: the document's own title and language say so. */
  relabelPage(): void;
}

/** Put the page up and fill in the time cards; returns the title it is made of (for tests). */
export async function noWebglPage(parts: NoWebglParts): Promise<TitleScreen> {
  let cards: Card[] = [];
  let slots: Slots | null = null;
  const title = new TitleScreen(parts.ui, {
    continue: () => undefined,
    newShift: () => undefined,
    settings: () => undefined,
    credits: () => undefined,
    language: (l) => parts.language(l),
    card: (slot, action) => {
      if (slots && (action === 'export' || action === 'exportDamaged')) void exportSlotFile(slots, cards, slot, action === 'exportDamaged', title);
    },
    reload: () => location.reload(),
  });
  onLocaleChange(() => {
    parts.relabelPage();
    title.relabel();
  });
  title.setPicture('none');
  const empty = (): Card[] => Array.from({ length: SLOTS }, (_, i) => ({ slot: i + 1, state: { t: 'empty' as const }, busy: false, hasDamaged: false }));
  title.render({ cards: empty(), continueSlot: null, storage: 'ok', preparing: false });
  title.show();
  // the saves, as the title would show them; older saves are brought forward first, as at the game's start
  const sl = new Slots(await IdbRecords.open(), WebLocks.create(), new ClosingCopies(browserStore()));
  slots = sl;
  if (sl.available) {
    await sl.migrateLegacy().catch(() => false);
    cards = await sl.cards().catch(() => empty());
  } else cards = empty();
  title.render({ cards, continueSlot: null, storage: sl.available ? 'ok' : 'off', preparing: false });
  return title;
}
