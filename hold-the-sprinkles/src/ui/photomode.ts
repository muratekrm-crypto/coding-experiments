// Photo mode's screen (app/photomode.ts has its camera; job S-3): the world as it stands, the display away, and one
// slim bar at the foot that names what the keys (or the pad's buttons) do and holds its two choices, Take the picture
// and Back. Every button on it has a key, since at work the pointer is held and cannot point: the bar shows both. The
// keys are the player's own (the bindings): photo mode has none but the one that opens it.
//
// The picture is the canvas as the frame just drew it, at the canvas's own size, saved as a PNG; the bar, the line over
// it and the wink of the frame are the page's and are never in it. The border is painted on it by the same painter that
// shows it on screen beforehand, so what is saved is what was seen.

import './photomode.css';
import { FONT_STACK } from '../content/type.ts';
import { fmtInt, t, type StrKey } from '../i18n/index.ts';
import type { Action, UiNav } from '../platform/input.ts';
import { el, fillRich, keyMark, padMark, setText } from './dom.ts';
import { shiftTime } from './title.ts';

export interface PhotoHost {
  /** Open: the camera leaves the eyes. Shut: the view is the player's again. */
  opened(): void;
  closed(): void;
  /** Close the screen (Back). */
  close(): void;
  canvas: HTMLCanvasElement;
  /** Sprinkles left, and the shift's length in ticks. */
  left(): number;
  ticks(): number;
  /** Somebody can be in the picture (the player at the Glazier's wheel), whether they are, and to change that. */
  somebody(): boolean;
  player(): boolean;
  setPlayer(on: boolean): void;
  /** A notch narrower (-1) or wider (1). */
  notch(dir: -1 | 1): void;
  /** The action is held (a key or a button; a turn of the wheel never is). */
  held(a: Action): boolean;
  /** The cap of an action on the device in use, whether that is the gamepad, and whether the mouse is held. */
  mark(a: Action): string;
  pad(): boolean;
  pointerHeld(): boolean;
  /** The shutter is heard. */
  click(): void;
  /** Keep the picture; returns the file's name. */
  save(blob: Blob): string;
  /** The frame does not wink: reduced flashing or reduced motion. */
  calm(): boolean;
}

/** The border: its sides, and the foot with the words, as shares of the picture's shorter side. */
export const BORDER = { side: 0.03, foot: 0.11 } as const;
const INK = '#3b2218';
/** How long the line that says where the picture went stands, seconds. */
const SAID = 6;

/** A plain white border with the sprinkles left and the shift's time at its foot, painted over the edges of a w by h picture. */
export function paintBorder(g: CanvasRenderingContext2D, w: number, h: number, left: number, ticks: number): void {
  const short = Math.min(w, h);
  const side = Math.round(short * BORDER.side);
  const foot = Math.round(short * BORDER.foot);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, w, side);
  g.fillRect(0, 0, side, h);
  g.fillRect(w - side, 0, side, h);
  g.fillRect(0, h - foot, w, foot);
  g.fillStyle = INK;
  g.textBaseline = 'middle';
  const y = h - foot * 0.49;
  const count = t('photo.left', { n: fmtInt(left) });
  const time = t('photo.time', { time: shiftTime(ticks) });
  // (a narrow picture: both lines smaller, so that they never meet)
  g.font = `800 ${foot * 0.5}px ${FONT_STACK.display}`;
  let long = g.measureText(count).width;
  g.font = `500 ${foot * 0.27}px ${FONT_STACK.mono}`;
  long += g.measureText(time).width;
  const k = Math.min(1, (w - 2 * side - foot) / long);
  g.font = `800 ${foot * 0.5 * k}px ${FONT_STACK.display}`;
  g.textAlign = 'left';
  g.fillText(count, side + foot * 0.12, y);
  g.font = `500 ${foot * 0.27 * k}px ${FONT_STACK.mono}`;
  g.textAlign = 'right';
  g.fillText(time, w - side - foot * 0.12, y);
}

export class PhotoScreen {
  readonly root: HTMLElement;
  /** The mouse looks around as at work, and no control of it needs the focus (app/screens.ts). */
  readonly looks = true;
  readonly ownFocus = true;
  private readonly host: PhotoHost;
  /** The border as it will be, over the view. */
  private readonly over: HTMLCanvasElement;
  private readonly wink: HTMLElement;
  private readonly said: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly hints: HTMLElement;
  private readonly btns: HTMLElement;
  private readonly borderBtn: HTMLButtonElement;
  private readonly youBtn: HTMLButtonElement;
  private readonly takeBtn: HTMLButtonElement;
  private readonly backBtn: HTMLButtonElement;
  private open = false;
  /** The white border is wanted (kept while the page is open). */
  private border = false;
  /** A press of the shutter waits for the frame's picture; a picture is being made into a file. */
  private due = false;
  private busy = false;
  private saidFor = 0;
  /** The pictures taken since the page opened. */
  private taken = 0;

  constructor(parent: HTMLElement, host: PhotoHost) {
    this.host = host;
    this.root = el('div', 'photomode hidden', parent);
    this.root.setAttribute('role', 'dialog');
    this.over = el('canvas', 'pm-border hidden', this.root);
    this.over.setAttribute('aria-hidden', 'true');
    this.wink = el('div', 'pm-wink', this.root);
    const foot = el('div', 'pm-foot', this.root);
    this.said = el('p', 'pm-said tag', foot);
    this.said.setAttribute('role', 'status');
    this.bar = el('div', 'pm-bar tag', foot);
    this.hints = el('div', 'pm-hints', this.bar);
    const row = (this.btns = el('div', 'pm-btns', this.bar));
    this.borderBtn = this.button(row, () => this.setBorder(!this.border));
    this.youBtn = this.button(row, () => this.setYou(!host.player()));
    this.takeBtn = this.button(row, () => this.take());
    this.takeBtn.classList.add('pm-take');
    this.backBtn = this.button(row, () => host.close());
    this.borderBtn.dataset.pm = 'border';
    this.youBtn.dataset.pm = 'you';
    this.takeBtn.dataset.pm = 'take';
    this.backBtn.dataset.pm = 'back';
  }

  private button(row: HTMLElement, press: () => void): HTMLButtonElement {
    const b = el('button', 'pm-btn', row);
    b.type = 'button';
    // each has its key: the focus stays off them, and Space flies
    b.tabIndex = -1;
    b.addEventListener('click', () => {
      b.blur();
      press();
    });
    return b;
  }

  show(): void {
    this.open = true;
    this.host.opened();
    this.due = false;
    this.say('');
    this.root.classList.remove('hidden');
    this.youBtn.classList.toggle('hidden', !this.host.somebody());
    this.relabel();
    this.drawBorder();
  }

  hide(): void {
    this.open = false;
    this.due = false;
    this.root.classList.add('hidden');
    this.wink.classList.remove('go');
    this.host.closed();
  }

  /** The language, the device, the keyboard's layout or the window changed. */
  relabel(): void {
    if (!this.open) return;
    const { host } = this;
    const pad = host.pad();
    this.root.setAttribute('aria-label', t('pause.photo'));
    this.hints.textContent = '';
    const hint = (key: string, words: StrKey): void => fillRich(el('span', 'pm-hint', this.hints), t(words, { key }));
    if (pad) {
      hint(padMark(t('hb.ctl.lstick')), 'photo.fly');
      hint(padMark(t('hb.ctl.rstick')), 'photo.look');
      hint(host.mark('use'), 'photo.up');
      hint(host.mark('steady'), 'photo.down');
    } else {
      hint(host.mark('moveF') + host.mark('moveL') + host.mark('moveB') + host.mark('moveR'), 'photo.fly');
      hint(keyMark(t('hb.ctl.mouse')), 'photo.look');
      hint(host.mark('hop'), 'photo.up');
      hint(host.mark('sprint'), 'photo.down');
    }
    hint(host.mark('toolPrev') + host.mark('toolNext'), 'photo.zoom');
    fillRich(this.borderBtn, t(this.border ? 'photo.border.on' : 'photo.border.off', { key: host.mark(pad ? 'laneLock' : 'tool1') }));
    fillRich(this.youBtn, t(host.player() ? 'photo.you.on' : 'photo.you.off', { key: host.mark(pad ? 'catalog' : 'tool2') }));
    fillRich(this.takeBtn, t('photo.take', { key: host.mark('interact') }));
    fillRich(this.backBtn, t('photo.back', { key: pad ? padMark('B') : host.mark('pause') }));
    // on one line where it fits; else the keys over the buttons, no wider than the longer of the two
    this.bar.classList.remove('two');
    this.bar.classList.toggle('two', this.btns.offsetTop > this.hints.offsetTop + this.hints.offsetHeight / 2);
    this.drawBorder();
  }

  private setBorder(on: boolean): void {
    this.border = on;
    this.relabel();
  }

  private setYou(on: boolean): void {
    if (!this.host.somebody()) return;
    this.host.setPlayer(on);
    this.relabel();
  }

  private drawBorder(): void {
    const { width, height } = this.host.canvas;
    const c = this.over;
    c.classList.toggle('hidden', !this.border);
    this.root.classList.toggle('bordered', this.border);
    if (!this.border) return;
    c.width = width;
    c.height = height;
    const g = c.getContext('2d');
    if (g) paintBorder(g, width, height, this.host.left(), this.host.ticks());
  }

  /** Every display frame, right after the world was drawn: a picture asked for is taken of that very frame. */
  frame(dt: number): void {
    if (!this.open) return;
    if (this.border && (this.over.width !== this.host.canvas.width || this.over.height !== this.host.canvas.height)) this.drawBorder();
    if (this.saidFor > 0) {
      this.saidFor -= dt;
      if (this.saidFor <= 0) this.say('');
    }
    if (this.due) {
      this.due = false;
      this.capture();
    }
  }

  private say(words: string): void {
    setText(this.said, words);
    this.said.classList.toggle('show', words !== '');
    this.saidFor = words === '' ? 0 : SAID;
  }

  /** Take the picture, with the next frame. One at a time. */
  private take(): void {
    if (this.busy || this.due) return;
    this.due = true;
    this.host.click();
    if (this.host.calm()) return;
    this.wink.classList.remove('go');
    void this.wink.offsetWidth;
    this.wink.classList.add('go');
  }

  private capture(): void {
    const from = this.host.canvas;
    const c = document.createElement('canvas');
    c.width = from.width;
    c.height = from.height;
    const g = c.getContext('2d', { alpha: false });
    if (!g) {
      this.say(t('photo.failed'));
      return;
    }
    g.drawImage(from, 0, 0);
    if (this.border) paintBorder(g, c.width, c.height, this.host.left(), this.host.ticks());
    this.busy = true;
    c.toBlob((blob) => {
      this.busy = false;
      c.width = 0;
      if (blob) this.taken++;
      const words = blob ? t('photo.saved', { file: this.host.save(blob) }) : t('photo.failed');
      if (this.open) this.say(words);
    }, 'image/png');
  }

  /** Only going back is the pad's menu button here (app/screens.ts): its sticks fly, and its buttons are actions. */
  nav(_n: UiNav): void {}

  /** The keys of work do photo mode's work; whatever else they do waits. The pause key, and its own, go on to close it. */
  action(a: Action): boolean {
    const pad = this.host.pad();
    switch (a) {
      case 'pause':
      case 'photo':
        return false;
      case 'interact':
        this.take();
        return true;
      case 'use':
        // the mouse's button, while the mouse is held; without the pointer it drags the view, and on the pad it flies up
        if (!pad && this.host.pointerHeld()) this.take();
        return true;
      case 'toolPrev':
      case 'toolNext':
        // (held, it goes on by itself: app/game.ts)
        if (!this.host.held(a)) this.host.notch(a === 'toolPrev' ? -1 : 1);
        return true;
      case 'tool1':
        this.setBorder(!this.border);
        return true;
      case 'laneLock':
        if (pad) this.setBorder(!this.border);
        return true;
      case 'tool2':
        this.setYou(!this.host.player());
        return true;
      case 'catalog':
        if (pad) this.setYou(!this.host.player());
        return true;
      default:
        return true;
    }
  }

  /** For the tests: what it is set to, and the pictures taken. */
  peek(): { border: boolean; taken: number; busy: boolean } {
    return { border: this.border, taken: this.taken, busy: this.busy || this.due };
  }
}
