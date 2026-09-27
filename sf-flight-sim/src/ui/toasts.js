// Toast notifications: small glass pills that stack above the PFD, coalesce by key (e.g. rapid flap
// changes update one toast) and auto-dismiss. Screen readers hear them via aria-live.
import { h } from './dom.js';
import { icon } from './art.js';

const MAX_VISIBLE = 3;

export function createToasts(root) {
  const el = h('div', { class: 'sf-toasts', role: 'status', 'aria-live': 'polite' });
  root.appendChild(el);
  const byKey = new Map();

  function remove(item, immediate = false) {
    clearTimeout(item.timer);
    if (item.key) byKey.delete(item.key);
    if (immediate) {
      item.node.remove();
      return;
    }
    item.node.classList.add('out');
    setTimeout(() => item.node.remove(), 360);
  }

  /**
   * @param {{text:string, sub?:string, icon?:string, tone?:''|'good'|'warn'|'bad'|'accent', key?:string,
   *   duration?:number, big?:boolean}} o
   */
  function show(o) {
    const { text, sub, key, big = false, duration = 2600 } = o;
    let item = key ? byKey.get(key) : null;
    const content = [
      h('span', { class: 'sf-toast-ico' }, icon(o.icon ?? 'info')),
      h('span', null, text),
      sub ? h('span', { class: 'sf-toast-sub' }, sub) : null,
    ];
    if (item) {
      item.node.className = `sf-toast ${o.tone ?? ''} ${big ? 'big' : ''}`;
      item.node.textContent = '';
      item.node.append(...content.filter(Boolean));
      clearTimeout(item.timer);
      el.appendChild(item.node); // most recent last (closest to the PFD)
    } else {
      item = { key, node: h('div', { class: `sf-toast ${o.tone ?? ''} ${big ? 'big' : ''}` }, content) };
      if (key) byKey.set(key, item);
      el.appendChild(item.node);
      item.node.__item = item;
      while (el.children.length > MAX_VISIBLE) {
        const oldest = el.firstElementChild;
        if (oldest.__item) remove(oldest.__item, true);
        else oldest.remove();
      }
    }
    item.timer = setTimeout(() => remove(item), duration);
    return item;
  }

  function clear() {
    for (const n of [...el.children]) n.remove();
    byKey.clear();
  }

  /** Places the stack: {bottom} (above the PFD) or {top}. */
  function setPosition(pos) {
    el.style.bottom = pos.bottom != null ? `${pos.bottom}px` : 'auto';
    el.style.top = pos.top != null ? `${pos.top}px` : 'auto';
  }

  return { el, show, clear, setPosition };
}
