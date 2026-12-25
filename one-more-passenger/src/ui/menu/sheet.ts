import type { GameApp } from '../../engine/app.ts';
import { css, INK, mix, PAPER, SUNFLOWER, TOMATO } from '../../render/palette.ts';

export type Page = 'export' | 'import' | 'replace' | 'before' | 'done' | 'how';

/** The one real text field of the page: here text can be selected, copied and pasted. It lies on the painted paper. */
export class Field {
  readonly el = document.createElement('textarea');
  private readonly style = document.createElement('style');
  /** Esc, Tab (1 forwards, -1 back) and Enter, pressed in the field: the game does not hear keys there. */
  onKey: (key: 'Escape' | 'Enter' | 'Tab' | 'BackTab') => void = () => {};
  onInput: () => void = () => {};

  constructor(private readonly app: GameApp) {
    const { el } = this;
    el.spellcheck = false;
    el.autocomplete = 'off';
    el.wrap = 'soft';
    el.setAttribute('autocapitalize', 'off');
    Object.assign(el.style, {
      position: 'absolute', boxSizing: 'border-box', margin: '0', resize: 'none', outline: 'none', borderStyle: 'solid', borderColor: css(INK),
      background: css(mix(PAPER, 0xffffff, 0.6)), color: css(INK), caretColor: css(TOMATO), fontFamily: '"Tabela Text", sans-serif', fontWeight: '400',
      lineHeight: '1.35', wordBreak: 'break-all', scrollbarColor: `${css(INK)} transparent`, display: 'none',
    });
    el.addEventListener('focus', () => void (el.style.boxShadow = `0 0 0 0.18em ${css(SUNFLOWER)}, 0 0 0 0.3em ${css(INK)}`));
    el.addEventListener('blur', () => void (el.style.boxShadow = 'none'));
    el.addEventListener('input', () => this.onInput());
    el.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      const key = e.key === 'Tab' && e.shiftKey ? 'BackTab' : e.key;
      if (key !== 'Escape' && key !== 'Tab' && key !== 'BackTab' && key !== 'Enter') return;
      e.preventDefault();
      if (!e.repeat) this.onKey(key);
    });
    el.className = 'omp-save';
    this.style.textContent = `.omp-save::selection { background: ${css(SUNFLOWER)}; color: ${css(INK)}; }`;
    app.canvas.parentElement!.append(this.style, el);
  }

  get focused(): boolean {
    return document.activeElement === this.el;
  }
  show(label: string, value: string, readOnly: boolean): void {
    this.el.setAttribute('aria-label', label);
    this.el.value = value;
    this.el.readOnly = readOnly;
  }
  /** Over this rectangle of the design space. */
  place(x: number, y: number, width: number, height: number, unit: number): void {
    const { el, app } = this;
    const a = app.toClient(x, y);
    const box = el.offsetParent?.getBoundingClientRect() ?? { left: 0, top: 0 };
    const k = app.scale;
    Object.assign(el.style, {
      display: 'block', left: `${a.x - box.left}px`, top: `${a.y - box.top}px`, width: `${width * k}px`, height: `${height * k}px`,
      fontSize: `${24 * unit * k}px`, padding: `${12 * unit * k}px ${16 * unit * k}px`, borderWidth: `${5 * unit * k}px`, borderRadius: `${10 * unit * k}px ${16 * unit * k}px ${9 * unit * k}px ${14 * unit * k}px`,
    });
  }
  focus(): void {
    this.el.focus({ preventScroll: true });
    if (this.el.readOnly) this.el.select();
  }
  /** Give the keyboard back to the game. */
  leave(): void {
    if (this.focused) this.app.canvas.focus({ preventScroll: true });
  }
  hide(): void {
    this.leave();
    this.el.style.display = 'none';
    this.el.value = '';
  }

  /** From a click or a key only. If the browser refuses both ways, the text stays selected for copying by hand. */
  async copy(): Promise<boolean> {
    const back = !this.focused;
    try {
      await navigator.clipboard.writeText(this.el.value);
      return true;
    } catch {
      // Not allowed in this frame, or an old browser: the old way.
    }
    this.focus();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    if (ok && back) this.leave();
    return ok;
  }
  destroy(): void {
    this.leave();
    this.el.remove();
    this.style.remove();
  }
}

/** Full screen on or off, from a click or a key only. Returns false if the browser refuses. */
export async function setFullscreen(on: boolean): Promise<boolean> {
  try {
    if (on) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    else if (document.fullscreenElement) await document.exitFullscreen();
    return isFullscreen() === on;
  } catch {
    return false;
  }
}
export const isFullscreen = (): boolean => !!document.fullscreenElement;
