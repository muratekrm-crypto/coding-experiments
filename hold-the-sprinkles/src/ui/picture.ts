// What the game says while the browser has lost the picture, the WebGL context (docs/SPEC.md, "Browsers": "If a
// WebGL 2 context cannot be created, or is lost while playing, the game says so in plain words and recovers where
// it can; it does not show a blank page."; job M7-1). At work with nothing over the world, this card stands where
// the world was drawn; the break card and the title say it in their own places (hud.ts, title.ts), and what can be
// done is offered there: Save and reload on the break card, Reload on the title. A screen opened over the world
// covers the card, as it would cover the world.

import { t, type StrKey } from '../i18n/index.ts';
import { el, setText } from './dom.ts';

/** The picture: drawn; lost a moment ago; not back after PICTURE_WAIT seconds. */
export type PictureState = 'ok' | 'lost' | 'gone';

/**
 * Seconds a lost picture is waited for before the game says it has not come back and offers a reload. A driver
 * reset or a graphics switch gives it back within a few seconds; a browser that has blocked WebGL for the page
 * never does, and reloading is then what helps.
 */
export const PICTURE_WAIT = 10;

/** Seconds "The picture is back." stays up, counted from the first frame that shows it. */
export const PICTURE_BACK = 3;

export class PictureNote {
  readonly root: HTMLElement;
  private key: StrKey | null = null;

  /** Put in `parent` before `before`: over the world and the heads-up display, under the title and the screens. */
  constructor(parent: HTMLElement, before: Node | null) {
    this.root = el('div', 'picture-note tag hidden');
    this.root.setAttribute('role', 'status');
    parent.insertBefore(this.root, before);
  }

  /** Say this (null: nothing). */
  show(key: StrKey | null): void {
    if (key === this.key) return;
    this.key = key;
    this.root.classList.toggle('hidden', key === null);
    setText(this.root, key ? t(key) : '');
  }

  /** The words up now, for tests (null: none). */
  get shown(): StrKey | null {
    return this.key;
  }

  /** The language changed: the words up say it again. */
  relabel(): void {
    if (this.key) setText(this.root, t(this.key));
  }
}
