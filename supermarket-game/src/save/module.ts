/** Saves the open shop by itself, and offers `ctx.save` to everybody else. What it can do: `Saves` in saves.ts. */
import type { Module } from '../app';
import type { Occasion } from './header';
import { leaveShop, takeShopLeft } from './hot';
import type { Library } from './library';
import { openIndexed } from './places/indexed';
import { openLocal } from './places/local';
import { openMemory } from './places/memory';
import { tryOut, within, type Place } from './places/place';
import { createSaves, type Saves, type SavesInside } from './saves';

declare module '../app' {
  interface Ctx {
    /** Set from the start of the modules on; the shops in it after `ctx.save.ready`. */
    save: Saves;
  }
}

declare module '../test/api' {
  interface TestApi {
    /** The same as `ctx.save`. Without &keep=1 its shops are gone with the page. */
    saves: Saves;
  }
}

/** Milliseconds in which a place has to open. */
const OPENING = 4000;
/** Milliseconds of real time after which a shop is saved although no hour has struck: mornings can be long. */
const MEANWHILE = 3 * 60 * 1000;

export function createSaving(): Module {
  let saves: SavesInside | null = null;
  /** Written down after the tick, once every module has heard the event. */
  let due: Occasion | null = null;
  let last = 0;

  function saveIfDue(): void {
    if (!saves) return;
    if (!due && performance.now() - last > MEANWHILE) due = 'meanwhile';
    if (!due) return;
    const why = due;
    due = null;
    last = performance.now();
    void saves.save(why);
  }

  return {
    id: 'saving',

    init(ctx) {
      last = performance.now();
      const lasting = !ctx.test || new URLSearchParams(location.search).has('keep');
      const made = createSaves({
        ctx,
        say: (words) => ctx.ui.slip({ text: words, seconds: 9 }),
        rest: nextTurn,
        open: (library) => openPlaces(library, lasting),
        takeShopLeft,
        warns: lasting,
      });
      saves = made;
      ctx.save = made;
      if (ctx.test) ctx.test.saves = made;
      leaveShop(() => made.snapshot());
      // Not `beforeunload`: phones never send it, and it keeps pages from being shown again quickly.
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) made.leave();
        // Nothing happens on a hidden page, so there is nothing to save as soon as it is seen again.
        else last = performance.now();
      });
      addEventListener('pagehide', () => made.leave());
    },

    reset() {
      due = null;
      last = performance.now();
      saves?.worldChanged();
    },

    event(_ctx, event) {
      if (event.type === 'phase.changed' && event.to === 'evening') due = 'evening';
      else if (event.type === 'hour.struck') due ??= 'hour';
    },

    tick: saveIfDue,
    // The clock may stand still, or the game be paused, and there is still something to save.
    frame: saveIfDue,
  };
}

/**
 * The homes of the shops, the best first, all of them if they can be had: each may hold shops from a day on which the
 * others failed. A further place, such as a store on another computer, is added the same way; nobody waits for it if its
 * role is 'copy'.
 */
async function openPlaces(library: Library, lasting: boolean): Promise<void> {
  const attempts: (() => Promise<Place>)[] = lasting ? [openIndexed, openLocal] : [];
  const opened = await Promise.all(
    attempts.map(async (open) => {
      const opening = open().then(tryOut);
      const place = await within(OPENING, 'Opening', () => opening).catch(() => null);
      // One that opens too late is looked into all the same.
      if (!place) opening.then((late) => library.add(late), () => undefined);
      return place;
    }),
  );
  for (const place of opened) if (place) await library.add(place);
  await library.add(openMemory());
}

/** Lets the page draw and answer. A message, because timers are slowed down as soon as the page is hidden. */
function nextTurn(): Promise<void> {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.addEventListener('message', () => {
      port1.close();
      resolve();
    });
    port1.start();
    port2.postMessage(null);
  });
}
