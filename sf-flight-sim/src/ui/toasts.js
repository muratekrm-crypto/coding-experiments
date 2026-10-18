// Toast notifications (gear, flaps, stall, touchdown grade, mission events). Lifetimes are ticked by
// the UI update (deterministic in manual test mode), at most 3 on screen, keyed toasts replace.
// The layout gives the column a number of rows and a height (two-line toasts on narrow phones take
// more than a row). When either is exceeded the least important toast makes way (oldest first among
// equals): a mission instruction outlives the routine gear / flap acknowledgements a player triggers
// right after a mission starts, and a stall warning outranks everything.
import { h } from './dom.js';

const GAP = 6; // .sfui-toasts row gap (styles.js)

/**
 * Importance of a toast: 3 = stall (safety), 2 = mission instructions (key 'mission', kind 'accent'),
 * 1 = feedback the player should not miss (ring hit/miss, touchdown grade, warnings), 0 = routine
 * acknowledgements (gear, flaps, time of day, HUD/map toggles, quality changes).
 * @param {string} [key]
 * @param {string} [kind] ''|'good'|'warn'|'bad'|'accent'
 */
export function toastPriority(key, kind) {
  if (key === 'stall') return 3;
  if (key === 'mission' || kind === 'accent') return 2;
  if (key === 'ring' || key === 'touchdown' || kind === 'bad' || kind === 'warn') return 1;
  return 0;
}

/**
 * Index of the toast that makes way: the oldest of the least important ones (`items` oldest first),
 * or -1 when there is none.
 * @param {{prio:number}[]} items
 */
export function evictionIndex(items) {
  let best = -1;
  for (let i = 0; i < items.length; i++) if (best < 0 || items[i].prio < items[best].prio) best = i;
  return best;
}

/**
 * Which toasts stay when at most `maxRows` toasts and `maxPx` of column height fit (pure; the UI
 * runs the same policy on measured DOM heights). The height cap never removes the last toast.
 * @param {{prio:number, h:number}[]} items oldest first
 * @returns {number[]} indices that remain, in order
 */
export function fitToasts(items, maxRows = 3, maxPx = Infinity) {
  const live = items.map((it, i) => ({ ...it, i }));
  const height = () => live.reduce((s, it) => s + it.h, 0) + GAP * Math.max(0, live.length - 1);
  while (live.length > maxRows || (live.length > 1 && height() > maxPx)) live.splice(evictionIndex(live), 1);
  return live.map((it) => it.i);
}

export function createToasts(parent) {
  const el = h('div', { class: 'sfui-toasts', role: 'status', 'aria-live': 'polite' });
  parent.append(el);
  /** @type {{node:HTMLElement, life:number, key?:string, prio:number}[]} oldest first */
  const items = [];
  let max = 3; // rows the layout has room for (phones: fewer)
  let maxPx = Infinity; // column height the layout has room for

  function remove(it) {
    const i = items.indexOf(it);
    if (i >= 0) items.splice(i, 1);
    const n = it.node;
    // leave the flow at once while fading out: the toasts under it move up now, so the column never
    // holds more rows than the layout gave it (a fading toast used to push the newest one down a row)
    n.style.marginBottom = `${-(n.offsetHeight + GAP)}px`;
    n.classList.add('out');
    setTimeout(() => n.remove(), 360);
  }

  /** Measured height of the live toasts (forces one layout; only on show / relayout, never per frame). */
  function columnHeight() {
    let sum = 0;
    for (const it of items) sum += it.node.offsetHeight;
    return sum + GAP * Math.max(0, items.length - 1);
  }

  /** Applies the row and height caps: the least important / oldest toasts make way. */
  function fit() {
    while (items.length > max) remove(items[evictionIndex(items)]);
    while (items.length > 1 && maxPx < Infinity && columnHeight() > maxPx) remove(items[evictionIndex(items)]);
  }

  return {
    el,
    /**
     * @param {string} text
     * @param {{kind?:'good'|'warn'|'bad'|'accent', duration?:number, key?:string}} [opts]
     */
    show(text, { kind = '', duration = 2.6, key } = {}) {
      if (!text) return;
      // no room at all (a wrapped warning band pushed the stack down on a small phone): drop it
      if (max === 0) return;
      const prio = toastPriority(key, kind);
      const ex = key ? items.find((it) => it.key === key) : null;
      if (ex) {
        ex.node.textContent = text;
        ex.node.className = `sfui-toast${kind ? ` ${kind}` : ''}`;
        ex.life = duration;
        ex.prio = prio;
      } else {
        const node = h('div', { class: `sfui-toast${kind ? ` ${kind}` : ''}` }, text);
        el.append(node);
        items.push({ node, life: duration, key, prio });
      }
      // a new toast that matters less than everything on screen is the one that goes (the gear
      // button / HUD show the state anyway); it never became visible (entrance fade)
      fit();
    },
    /**
     * Room the layout gives the column: rows (0..3; 0 = none right now) and height in CSS px.
     * The least important toasts make way.
     */
    setMax(n, px = Infinity) {
      max = Number.isFinite(n) ? Math.max(0, Math.min(3, Math.floor(n))) : 3;
      maxPx = Number.isFinite(px) ? Math.max(0, px) : Infinity;
      fit();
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
    /** Removes the toast shown with this key (no-op when there is none). */
    dismiss(key) {
      const it = key ? items.find((x) => x.key === key) : null;
      if (it) remove(it);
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
    /** Texts on screen, oldest first (debugging / tests). */
    get texts() {
      return items.map((it) => it.node.textContent);
    },
  };
}
