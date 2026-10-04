// Small accessible form widgets shared by the menu, the pause screen and the settings panel.
import { h } from './dom.js';

/**
 * Segmented control (role=radiogroup). Arrow keys move the selection.
 * @param {{value:any, label:string}[]} options
 */
export function segmented(options, value, onChange, ariaLabel) {
  const btns = options.map((o) =>
    h('button', { type: 'button', role: 'radio', 'aria-checked': String(o.value === value), tabindex: o.value === value ? '0' : '-1', 'data-v': String(o.value) }, o.label),
  );
  const el = h('div', { class: 'sfui-seg', role: 'radiogroup', 'aria-label': ariaLabel }, btns);
  const select = (i, focus) => {
    btns.forEach((b, k) => {
      b.setAttribute('aria-checked', String(k === i));
      b.tabIndex = k === i ? 0 : -1;
    });
    if (focus) btns[i].focus();
    onChange(options[i].value);
  };
  btns.forEach((b, i) => {
    b.addEventListener('click', () => select(i, false));
    b.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        select((i + 1) % btns.length, true);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        select((i - 1 + btns.length) % btns.length, true);
      }
    });
  });
  return el;
}

/** On/off switch (role=switch). */
export function toggle(on, onChange, ariaLabel) {
  const b = h('button', { type: 'button', class: 'sfui-switch', role: 'switch', 'aria-checked': String(!!on), 'aria-label': ariaLabel });
  b.addEventListener('click', () => {
    const v = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', String(v));
    onChange(v);
  });
  return b;
}

/**
 * Range input that paints its filled part via the --p custom property.
 * onInput fires continuously (throttled by the caller if needed), onCommit on change.
 */
export function range({ min, max, step, value, onInput, onCommit, ariaLabel, cls, valueText }) {
  const el = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), 'aria-label': ariaLabel, class: cls });
  el.value = String(value);
  const paint = () => {
    const p = ((Number(el.value) - min) / (max - min)) * 100;
    el.style.setProperty('--p', `${p}%`);
    if (valueText) el.setAttribute('aria-valuetext', valueText(Number(el.value)));
  };
  paint();
  el.addEventListener('input', () => {
    paint();
    onInput?.(Number(el.value));
  });
  el.addEventListener('change', () => onCommit?.(Number(el.value)));
  return el;
}

/** Renders "Hold [R] to …" with <kbd> caps for [X] tokens. */
export function richText(str) {
  const out = [];
  const re = /\[([^\]]+)\]/g;
  let last = 0;
  let m;
  while ((m = re.exec(str))) {
    if (m.index > last) out.push(str.slice(last, m.index));
    out.push(h('kbd', null, m[1]));
    last = m.index + m[0].length;
  }
  if (last < str.length) out.push(str.slice(last));
  return out;
}

/** Simple throttle (leading + trailing) for live settings previews. */
export function throttle(fn, ms) {
  let last = 0;
  let timer = 0;
  let pending = null;
  return (...args) => {
    const now = Date.now();
    pending = args;
    if (now - last >= ms) {
      last = now;
      fn(...pending);
      pending = null;
    } else if (!timer) {
      timer = setTimeout(() => {
        timer = 0;
        last = Date.now();
        if (pending) fn(...pending);
        pending = null;
      }, ms - (now - last));
    }
  };
}
