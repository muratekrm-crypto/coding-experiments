/** Which pages lie on top of each other, and what that means for the game below. Knows nothing of the DOM. */
import { signal, type ReadonlySignal } from '@preact/signals';
import type { ComponentChildren, FunctionComponent } from 'preact';
import type { Section } from '../tokens';
import type { Hotkeys } from './hotkeys';

export interface ScreenView {
  /** Takes this page away, and everything that lies on it. */
  close(): void;
}

export interface Screen {
  /** Lower snake case. A second one with the same id replaces the first instead of lying on it. */
  id: string;
  /** Read out when it opens: "Orders". */
  title: string;
  view: FunctionComponent<ScreenView>;
  /** Colours of the page. */
  section?: Section;
  /**
   * page    covers everything
   * slip    lies on what is there, which shows through a halftone around it: questions, menus
   * hand    is held in the hand beside the picture, without anything around it: the clipboard
   */
  kind?: 'page' | 'slip' | 'hand';
  /** The game stands still below it. True unless `kind` is 'hand'. */
  pauses?: boolean;
  /** Walking and looking go on, only keys and clicks that the page uses are taken. True for 'hand'. */
  walks?: boolean;
  /** It comes and goes without the sound of paper. */
  isQuiet?: boolean;
  /** Called when it is gone, however that happened. */
  onClose?(): void;
  /** Escape first asks here: true means that something inside went back a step. */
  onEscape?(): boolean;
}

export interface OpenScreen extends Screen {
  key: number;
  kind: NonNullable<Screen['kind']>;
  pauses: boolean;
  walks: boolean;
  hotkeys: Hotkeys;
}

export interface ScreenStack {
  readonly open: ReadonlySignal<readonly OpenScreen[]>;
  show(screen: Screen): () => void;
  /** One step back: what Escape does. False if nothing was open. */
  back(): boolean;
  close(id: string): void;
  closeAll(): void;
  readonly top: OpenScreen | null;
}

export type Content = ComponentChildren;

/** `changed` hears of every change before anything is drawn. */
export function createStack(changed: (now: readonly OpenScreen[], before: readonly OpenScreen[]) => void): ScreenStack {
  const open = signal<readonly OpenScreen[]>([]);
  let keys = 0;

  function set(next: readonly OpenScreen[]): void {
    const before = open.peek();
    open.value = next;
    changed(next, before);
    // The one on top goes first.
    for (const screen of before.toReversed()) if (!next.includes(screen)) screen.onClose?.();
  }

  function cut(from: number): void {
    if (from >= 0) set(open.peek().slice(0, from));
  }

  return {
    open,
    show(screen) {
      const kind = screen.kind ?? 'page';
      const added: OpenScreen = { pauses: kind !== 'hand', walks: kind === 'hand', ...screen, kind, key: ++keys, hotkeys: new Map() };
      const now = open.peek();
      const same = now.findIndex(({ id }) => id === screen.id);
      set([...(same < 0 ? now : now.slice(0, same)), added]);
      return () => cut(open.peek().findIndex(({ key }) => key === added.key));
    },
    back() {
      const top = open.peek().at(-1);
      if (!top) return false;
      if (!top.onEscape?.()) cut(open.peek().length - 1);
      return true;
    },
    close: (id) => cut(open.peek().findIndex((screen) => screen.id === id)),
    closeAll: () => cut(open.peek().length === 0 ? -1 : 0),
    get top() {
      return open.peek().at(-1) ?? null;
    },
  };
}
