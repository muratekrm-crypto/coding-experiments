// Toast notifications (gear, flaps, stall, touchdown grade, mission events). Lifetimes are ticked by
// the UI update (deterministic in manual test mode), at most 3 on screen, keyed toasts replace.
import { h } from './dom.js';

export function createToasts(parent) {
  const el = h('div', { class: 'sfui-toasts', role: 'status', 'aria-live': 'polite' });
  parent.append(el);
  /** @type {{node:HTMLElement, life:number, key?:string}[]} */
  const items = [];
  let max = 3; // rows the layout has room for (phones: fewer)

  function remove(it) {
    const i = items.indexOf(it);
    if (i >= 0) items.splice(i, 1);
    it.node.classList.add('out');
    const n = it.node;
    setTimeout(() => n.remove(), 360);
  }

  return {
    el,
    /**
     * @param {string} text
     * @param {{kind?:'good'|'warn'|'bad'|'accent', duration?:number, key?:string}} [opts]
     */
    show(text, { kind = '', duration = 2.6, key } = {}) {
      if (!text) return;
      if (key) {
        const ex = items.find((it) => it.key === key);
        if (ex) {
          ex.node.textContent = text;
          ex.node.className = `sfui-toast${kind ? ` ${kind}` : ''}`;
          ex.life = duration;
          return;
        }
      }
      const node = h('div', { class: `sfui-toast${kind ? ` ${kind}` : ''}` }, text);
      el.append(node);
      items.push({ node, life: duration, key });
      while (items.length > max) remove(items[0]);
    },
    /** Rows available (1..3); the oldest toasts make way. */
    setMax(n) {
      max = Math.max(1, Math.min(3, n | 0 || 3));
      while (items.length > max) remove(items[0]);
    },
    update(dt) {
      for (const it of [...items]) {
        it.life -= dt;
        if (it.life <= 0) remove(it);
      }
    },
    clear() {
      for (const it of [...items]) remove(it);
    },
    /** Top of the stack; x = centre and maxW = column width (layout.stack) when given. */
    position(y, x = null, maxW = null) {
      el.style.top = `${Math.round(y)}px`;
      if (x != null) el.style.left = `${Math.round(x)}px`;
      if (maxW != null) el.style.width = `${Math.round(maxW)}px`;
    },
    get count() {
      return items.length;
    },
  };
}
