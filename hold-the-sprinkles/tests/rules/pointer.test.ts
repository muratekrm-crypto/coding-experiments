// The mouse pointer, asked for and given back in every order (docs/SPEC.md, "Known failures", "Input that breaks when pointer
// lock changes"; job M7-26). A browser answers a request for the pointer, and the pointer given back, some milliseconds later,
// and meanwhile the player goes on: a screen opened and closed again, twice over, Escape in the middle. src/platform/input.ts
// is put on a made-up page here whose answers the test hands out one by one, in the ways browsers are known to give them:
// - the page's element let go of in the call itself (Chromium now) or only with the answer (older ones);
// - an answer through a promise and an event, or (no promise) through the event alone;
// - unaccelerated movement granted or refused;
// - and no pointer for a second and a quarter after the player's Escape took it (as Chromium has it, seen in a real window).
// Over it a model of what src/main.ts and src/app/screens.ts do with the answers. However it goes, once the browser has
// answered everything the player is at work, or on a screen, or has a card to click; never waiting for what will not come. The
// real browser's half is tests/e2e/locks.lock.spec.ts and pause.lock.spec.ts.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Input } from '../../src/platform/input.ts';

interface Kind {
  /** The element is let go of in the call that gives the pointer back. */
  atOnce: boolean;
  promises: boolean;
  /** Unaccelerated movement is there to be had. */
  raw: boolean;
}

/** How long Chromium gives no pointer after the player's Escape, ms. */
const AFTER_ESCAPE = 1250;

/** As much of a page as the pointer needs, and the browser behind it. */
class Browser {
  readonly kind: Kind;
  /** Whether the next request (but for the kind of movement) is granted. */
  grants: () => boolean = () => true;
  readonly document = Object.assign(new EventTarget(), { pointerLockElement: null as unknown, hasFocus: () => true, exitPointerLock: () => this.exit() });
  readonly el = Object.assign(new EventTarget(), { requestPointerLock: (o?: { unadjustedMovement?: boolean }) => this.request(o) });
  /** Answers on their way to the page, oldest first. */
  private readonly due: (() => void)[] = [];
  private asked = 0;
  private leaving = 0;
  private escaped = -Infinity;
  /** Asked for something while it still had something to answer. */
  overlaps = 0;

  constructor(kind: Kind) {
    this.kind = kind;
  }

  private say(type: string): void {
    this.document.dispatchEvent(new Event(type));
  }

  private request(o?: { unadjustedMovement?: boolean }): Promise<void> | undefined {
    if (this.asked + this.leaving > 0) this.overlaps++;
    this.asked++;
    const granted = performance.now() - this.escaped >= AFTER_ESCAPE && (!o?.unadjustedMovement || this.kind.raw || !this.kind.promises) && this.grants();
    let settle: (ok: boolean) => void = () => undefined;
    const p = this.kind.promises ? new Promise<void>((yes, no) => (settle = (ok) => (ok ? yes() : no(new Error('refused'))))) : undefined;
    this.due.push(() => {
      this.asked--;
      if (granted) this.document.pointerLockElement = this.el;
      // the promise first and the event a moment later, as Chromium does it
      settle(granted);
      this.due.unshift(() => this.say(granted ? 'pointerlockchange' : 'pointerlockerror'));
    });
    return p;
  }

  private exit(): void {
    if (this.document.pointerLockElement !== this.el) return;
    if (this.kind.atOnce) this.document.pointerLockElement = null;
    this.leaving++;
    this.due.push(() => {
      this.leaving--;
      this.document.pointerLockElement = null;
      this.say('pointerlockchange');
    });
  }

  /** The player's Escape under the pointer: the browser takes it, and the page hears of it after what was on its way. */
  escape(): boolean {
    if (this.document.pointerLockElement !== this.el) return false;
    this.document.pointerLockElement = null;
    this.escaped = performance.now();
    // (on its way back already: there is one loss, and one event tells of it)
    if (this.leaving === 0) this.due.push(() => this.say('pointerlockchange'));
    return true;
  }

  /** One answer reaches the page. */
  async answer(): Promise<boolean> {
    const next = this.due.shift();
    next?.();
    await new Promise((r) => setImmediate(r));
    return next !== undefined;
  }
  /** Every answer that is on its way, and `ms` of time in which the page may think of more. */
  async settle(ms = 0): Promise<void> {
    for (let i = 0; i < 200; i++) {
      if (await this.answer()) continue;
      if (ms <= 0) return;
      vi.advanceTimersByTime(50);
      ms -= 50;
    }
    throw new Error('the page and the browser never come to rest');
  }
}

/** What the game does with the pointer: work, a screen over it, and the cards (src/main.ts onLock, src/app/screens.ts). */
class Shift {
  readonly input: Input;
  open = false;
  state: 'work' | 'waiting' | 'card' | 'break' = 'waiting';
  /** Cards that came up. */
  cards = 0;

  constructor(b: Browser) {
    this.input = new Input(b.el as unknown as HTMLElement, { deadZone: () => 0.1, stickCurve: () => 1, bindings: () => ({}) } as unknown as ConstructorParameters<typeof Input>[1]);
    this.input.onLock((locked, byEscape) => {
      if (this.open) return;
      if (locked || this.input.dragLook) this.state = 'work';
      else {
        this.state = byEscape ? 'break' : 'card';
        this.cards++;
      }
    });
    this.input.requestLock();
  }

  /** The key of a screen: it opens from work, and closes again. */
  key(): void {
    if (this.open) {
      this.open = false;
      this.state = this.input.dragLook ? 'work' : 'waiting';
      if (!this.input.dragLook) this.input.requestLock(true);
    } else if (this.state === 'work' || this.state === 'waiting') {
      this.open = true;
      this.input.releaseLock();
    }
  }
  /** A click on the card. */
  click(): void {
    if (this.open || (this.state !== 'card' && this.state !== 'break')) return;
    this.state = 'waiting';
    this.input.requestLock();
  }
}

const was = { window: (globalThis as { window?: unknown }).window, document: (globalThis as { document?: unknown }).document };
beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] }));
afterEach(() => {
  vi.useRealTimers();
  Object.assign(globalThis, was);
});
function start(kind: Kind, grants?: () => boolean): { b: Browser; s: Shift } {
  const b = new Browser(kind);
  if (grants) b.grants = grants;
  Object.assign(globalThis, { window: new EventTarget(), document: b.document });
  return { b, s: new Shift(b) };
}

const KINDS: Kind[] = [];
for (const atOnce of [true, false]) for (const promises of [true, false]) for (const raw of [true, false]) KINDS.push({ atOnce, promises, raw });
const named = (k: Kind): string => `${k.atOnce ? 'let go at once' : 'let go with the answer'}, ${k.promises ? 'promises' : 'events only'}, unaccelerated movement ${k.raw ? 'granted' : 'refused'}`;

describe('the pointer asked for and given back before the browser has answered', () => {
  it.each(KINDS.map((k) => [named(k), k] as const))('a screen opened and closed again at once, once and five times over: back at work with no card (%s)', async (_name, kind) => {
    for (const times of [1, 2, 5]) {
      const { b, s } = start(kind);
      await b.settle();
      expect(s.state).toBe('work');
      for (let i = 0; i < 2 * times; i++) s.key();
      await b.settle();
      expect({ state: s.state, open: s.open, locked: s.input.locked, held: b.document.pointerLockElement === b.el, cards: s.cards }).toEqual({ state: 'work', open: false, locked: true, held: true, cards: 0 });
      // and left open, it is a cursor over the screen
      for (let i = 0; i < 2 * times + 1; i++) s.key();
      await b.settle();
      expect({ open: s.open, locked: s.input.locked, held: b.document.pointerLockElement === b.el, cards: s.cards }).toEqual({ open: true, locked: false, held: false, cards: 0 });
      expect(b.overlaps, 'one thing at a time').toBe(0);
      s.input.destroy();
    }
  });

  it.each(KINDS.map((k) => [named(k), k] as const))('a click on the break card straight after Escape, when the browser still refuses: at work with the pointer as soon as it can be had, and never dragging (%s)', async (_name, kind) => {
    for (const after of [0, 300, 900, 1249, 1400]) {
      const { b, s } = start(kind);
      await b.settle();
      b.escape();
      await b.settle();
      expect(s.state).toBe('break');
      vi.advanceTimersByTime(after);
      s.click();
      await b.settle();
      if (after < AFTER_ESCAPE) expect({ state: s.state, waits: s.input.lockPending, dragging: s.input.dragLook }).toEqual({ state: 'waiting', waits: true, dragging: false });
      await b.settle(AFTER_ESCAPE + 100 - Math.min(after, AFTER_ESCAPE + 100));
      expect({ after, state: s.state, locked: s.input.locked, dragging: s.input.dragLook, cards: s.cards }).toEqual({ after, state: 'work', locked: true, dragging: false, cards: 1 });
      s.input.destroy();
    }
  });

  it.each(KINDS.map((k) => [named(k), k] as const))('a browser with no pointer to give: at work at once, looking around by dragging (%s)', async (_name, kind) => {
    const { b, s } = start(kind, () => false);
    await b.settle();
    expect({ state: s.state, dragging: s.input.dragLook, waits: s.input.lockPending }).toEqual({ state: 'work', dragging: true, waits: false });
    s.input.destroy();
  });

  it('2,000 shifts of keys, clicks, Escapes and refusals at any moment: at rest the player is at work, on a screen or has a card, and the pointer is where it belongs', async () => {
    let seed = 20260117;
    const random = (): number => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    const ends: Record<string, number> = {};
    for (let n = 0; n < 2000; n++) {
      const { b, s } = start(KINDS[n % KINDS.length]);
      // every other shift, the browser refuses one request in five
      const refuses = n % 16 >= 8;
      if (refuses) b.grants = () => random() < 0.8;
      const did: string[] = [];
      for (let k = 0; k < 24; k++) {
        const x = random();
        did.push(x < 0.37 ? 'key' : x < 0.47 ? 'click' : x < 0.53 ? 'escape' : x < 0.6 ? 'time' : 'answer');
        if (x < 0.37) s.key();
        else if (x < 0.47) s.click();
        else if (x < 0.53) b.escape();
        else if (x < 0.6) vi.advanceTimersByTime(random() * 900);
        else await b.answer();
      }
      await b.settle(3000);
      const at = s.open ? 'screen' : s.state;
      const say = `${named(b.kind)}: ${did.join(', ')}`;
      expect(at, say).not.toBe('waiting');
      const held = b.document.pointerLockElement === b.el;
      expect(s.input.locked, say).toBe(held);
      // held at work and nowhere else (at work without it, dragging looks around)
      expect(held, say).toBe(at === 'work' && !s.input.dragLook);
      if (!refuses) expect(s.input.dragLook, say).toBe(false);
      expect(s.input.lockPending, say).toBe(false);
      expect(b.overlaps, say).toBe(0);
      ends[at] = (ends[at] ?? 0) + 1;
      s.input.destroy();
    }
    // the shifts ended everywhere they can
    for (const at of ['work', 'screen', 'card', 'break']) expect(ends[at], at).toBeGreaterThan(5);
  });
});
