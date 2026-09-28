// Toast notifications (top centre, glass pills). show(text, {icon, key, ms}) - same key replaces in place.
import { h, icon as mkIcon } from './dom.js';

export class Toasts {
  constructor(parent) {
    this.el = h('div.hx-toasts', { 'aria-live': 'polite' });
    parent.appendChild(this.el);
    this.items = new Map();
  }
  show(text, { icon = null, key = null, ms = 2200, tone = '' } = {}) {
    if (!text) return;
    const k = key || text;
    let it = this.items.get(k);
    if (!it) {
      const el = h(`div.hx-toast${tone ? '.' + tone : ''}`);
      this.el.appendChild(el);
      it = { el, timer: 0 };
      this.items.set(k, it);
      requestAnimationFrame(() => el.classList.add('on'));
      while (this.items.size > 3) this._remove(this.items.keys().next().value, true);
    }
    it.el.replaceChildren(...(icon ? [mkIcon(icon)] : []), h('span', { text }));
    clearTimeout(it.timer);
    it.timer = setTimeout(() => this._remove(k), ms);
  }
  _remove(k, now = false) {
    const it = this.items.get(k); if (!it) return;
    this.items.delete(k); clearTimeout(it.timer);
    it.el.classList.remove('on');
    setTimeout(() => it.el.remove(), now ? 0 : 260);
  }
  clear() { for (const k of [...this.items.keys()]) this._remove(k, true); }
}
