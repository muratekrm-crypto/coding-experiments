/** What the interface offers to the rest of the game, as `ctx.ui`. How to use it: src/ui/README.md. */
import { signal, type ReadonlySignal, type Signal } from '@preact/signals';
import type { Ctx } from '../app';
import { cue, onCue, type UiCue, type UiCueName } from './cues';
import type { IconName } from './icons/icon';
import { createStack, type OpenScreen, type Screen } from './screens/stack';
import { after } from './timers';
import type { Stock } from './tokens';
import type { Question } from './parts/dialog';
import type { About } from './world/beside';
import { createPins, type Pins, type PinsLayer } from './world/pins';

/* ------------------------------------------------------------------ with the first person */

/** One thing the hands could do now. */
export interface Offer {
  /** KeyboardEvent.code or a mouse code of src/ui/keys.ts. */
  key: string;
  /** One or two words: "Pour", "Take back". */
  verb: string;
  /** The button is held. */
  hold?: boolean;
  /** Why it is not possible: "Needs a cold shelf". */
  unless?: string | null;
}

export interface Prompt {
  /** What one looks at: "Garden Peas". */
  title?: string;
  /** A few words more: "18 of 40 · ƒ0.80". */
  detail?: string;
  /** Two at most. */
  offers: readonly Offer[];
  /** Why the last press was refused, if none of the offers says it. */
  reason?: string;
  /** Another number than before: a press was refused, and the card shakes once. */
  refused?: number;
  /** While something goes on, only this is shown, small and out of the way: "18 of 40". */
  brief?: string;
}

export interface Aim {
  /**
   * locked  the pointer belongs to the game: no cursor, the aim is the middle of the picture
   * free    the cursor stays visible and is the aim, at x and y
   * none    nobody aims: titles, scenes
   */
  by: 'locked' | 'free' | 'none';
  /** Pixels from the upper left corner of the picture. */
  x: number;
  y: number;
}

/** The one place where first person (src/game) and interface agree on who has mouse and keyboard. */
export interface PointerDeal {
  /**
   * True while a page needs cursor and keyboard. The game then lets go of the pointer lock, stops walking and takes
   * no presses; when it becomes false again it may ask for the lock.
   */
  readonly taken: ReadonlySignal<boolean>;
  /** Called by the game, every frame if it likes: where the aim is. Only writes a transform. */
  aim(by: Aim['by'], x?: number, y?: number): void;
  /** Called by the game when the browser ended the lock, and by the interface when Escape finds no page open. Opens `menu`. */
  escape(): void;
  /** What Escape opens when no page is open. The start and pause menu put themselves here. */
  menu: (() => void) | null;
}

/* ------------------------------------------------------------------ small things on top */

export interface Slip {
  text: string;
  icon?: IconName;
  stock?: Stock;
  /** Until it goes. Reading time unless given. */
  seconds?: number;
}
export interface OpenSlip extends Slip {
  key: number;
}

export interface HudNote {
  /** Dot writes by hand; goals are printed. */
  by: 'dot' | 'goal';
  text: string;
  /** Of Dot's: a key that goes with it, as `ctx.player.codeOf` says it. */
  key?: string;
  /** Of a goal: 3 of 5. */
  done?: number;
  of?: number;
}

export interface Carried {
  name: string;
  /** "7 of 12" */
  detail?: string;
  icon: IconName;
}

export interface Hud {
  /** Cents, or null while there is nothing to show. */
  readonly money: Signal<number | null>;
  /** While the takings are counted: how far that has come, in place of `money`. Clock and money stay in sight until it is null again. */
  readonly counted: Signal<number | null>;
  readonly note: Signal<HudNote | null>;
  readonly carried: Signal<Carried | null>;
  /** The whole HUD, for scenes and photographs. */
  readonly shown: Signal<boolean>;
  /** Brings everything back for a moment: a key was pressed, the clipboard is out. */
  wake(): void;
}

/* ------------------------------------------------------------------ all of it */

export interface Ui {
  /** Puts a page on top. Returns a function that takes it away. */
  show(screen: Screen): () => void;
  /** One step back, as with Escape. */
  back(): boolean;
  close(id: string): void;
  closeAll(): void;
  readonly screens: ReadonlySignal<readonly OpenScreen[]>;
  readonly pointer: PointerDeal;
  /** Asks and waits: true for yes. Escape means no. */
  ask(question: Question): Promise<boolean>;
  /** A small slip in the corner that goes by itself. */
  slip(slip: Slip | string): void;
  /** What is offered at the aim, and the outline of what that is on: the words stand beside it. The same words again cost nothing. */
  prompt(prompt: Prompt | null, about?: About | null): void;
  /** How far a held button has come, 0 to 1; 0 hides it. May be called every frame. */
  held(share: number): void;
  readonly hud: Hud;
  /** Things that stand in the world and are printed: remarks, numbers through the glasses. */
  readonly pins: Pins;
  /** For the sounds of the interface. Returns a function that ends it. */
  onCue(listener: (cue: UiCue) => void): () => void;
  /** For pages that move by themselves: a stamp, a printed line. */
  cue(name: UiCueName, options?: { value?: number; where?: Element | null }): void;
}

declare module '../app' {
  interface Ctx {
    ui: Ui;
  }
}

/** What only the drawing part needs. */
export interface UiState {
  ui: Ui & { readonly pins: PinsLayer };
  slips: Signal<readonly OpenSlip[]>;
  offered: Signal<Prompt | null>;
  aim: Aim;
  about: { now: About | null };
  held: { share: number };
  /** Counts how often the HUD was woken. */
  woken: Signal<number>;
}

const SLIPS_AT_ONCE = 3;

export function createUi(ctx: Pick<Ctx, 'pause' | 'resume'>, showQuestion: (ui: Ui, question: Question) => Promise<boolean>): UiState {
  const taken = signal(false);
  const stack = createStack((now, before) => {
    if (now.some(({ pauses }) => pauses)) ctx.pause('screen');
    else ctx.resume('screen');
    taken.value = now.some(({ walks }) => !walks);
    const moved = now.length >= before.length ? now.at(-1) : before.at(-1);
    if (!moved?.isQuiet && (now.length !== before.length || now.at(-1) !== before.at(-1))) cue(now.length >= before.length ? 'page.open' : 'page.close');
  });
  const slips = signal<readonly OpenSlip[]>([]);
  const offered = signal<Prompt | null>(null);
  const woken = signal(0);
  const aim: Aim = { by: 'none', x: 0, y: 0 };
  const held = { share: 0 };
  const about: UiState['about'] = { now: null };
  let keys = 0;

  const ui: UiState['ui'] = {
    show: stack.show,
    back: stack.back,
    close: stack.close,
    closeAll: stack.closeAll,
    screens: stack.open,
    pointer: {
      taken,
      menu: null,
      aim(by, x = 0, y = 0) {
        aim.by = by;
        aim.x = x;
        aim.y = y;
      },
      escape() {
        if (!stack.back()) ui.pointer.menu?.();
      },
    },
    ask: (question) => showQuestion(ui, question),
    slip(given) {
      const slip: OpenSlip = { ...(typeof given === 'string' ? { text: given } : given), key: ++keys };
      // The same news twice is still one slip, which stays longer.
      const others = slips.peek().filter(({ text }) => text !== slip.text);
      slips.value = [...others, slip].slice(-SLIPS_AT_ONCE);
      cue('slip');
      after(slip.seconds ?? 2.5 + slip.text.length * 0.05, () => {
        slips.value = slips.peek().filter(({ key }) => key !== slip.key);
      });
    },
    prompt(next, outline = null) {
      about.now = outline;
      if (!samePrompt(offered.peek(), next)) offered.value = next;
    },
    held(share) {
      held.share = share;
    },
    hud: {
      money: signal(null),
      counted: signal(null),
      note: signal(null),
      carried: signal(null),
      shown: signal(true),
      wake: () => void woken.value++,
    },
    pins: createPins(),
    onCue,
    cue,
  };
  return { ui, slips, offered, aim, about, held, woken };
}

function samePrompt(a: Prompt | null, b: Prompt | null): boolean {
  if (a === b) return true;
  if (!a || !b || a.title !== b.title || a.detail !== b.detail || a.reason !== b.reason || a.refused !== b.refused || a.brief !== b.brief || a.offers.length !== b.offers.length) return false;
  return a.offers.every((offer, i) => {
    const other = b.offers[i];
    return offer.key === other?.key && offer.verb === other.verb && offer.unless === other.unless && offer.hold === other.hold;
  });
}
