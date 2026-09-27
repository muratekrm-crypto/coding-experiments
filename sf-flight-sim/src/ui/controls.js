// Form widgets used by the menus: segmented radio group, switch, labelled range slider, key caps.
// All are keyboard accessible (radiogroup arrow keys, role=switch, native range input).
import { h } from './dom.js';

/**
 * Segmented control (role=radiogroup).
 * @param {{options:{value:any,label:string,title?:string}[], value:any, onChange:(v:any)=>void, label?:string, id?:string}} o
 */
export function segmented({ options, value, onChange, label, id }) {
  const el = h('div', { class: 'sf-seg', role: 'radiogroup', 'aria-label': label, dataset: id ? { focusId: id } : undefined });
  let current = value;
  const buttons = options.map((opt, i) => {
    const b = h('button', {
      type: 'button',
      role: 'radio',
      title: opt.title ?? opt.label,
      dataset: { focusId: `${id ?? 'seg'}-${i}` },
      on: {
        click: () => select(opt.value, true),
        keydown: (e) => {
          const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
          if (!dir) return;
          e.preventDefault();
          const next = options[(i + dir + options.length) % options.length];
          select(next.value, true);
          buttons[options.indexOf(next)].focus();
        },
      },
    }, opt.label);
    el.appendChild(b);
    return b;
  });
  function paint() {
    options.forEach((opt, i) => {
      const on = opt.value === current;
      buttons[i].setAttribute('aria-checked', on ? 'true' : 'false');
      buttons[i].tabIndex = on ? 0 : -1;
    });
  }
  function select(v, user) {
    if (v === current) return;
    current = v;
    paint();
    if (user) onChange?.(v);
  }
  paint();
  return { el, set: (v) => select(v, false) };
}

/**
 * On/off switch row (role=switch).
 * @param {{title:string, desc?:string, checked:boolean, onChange:(v:boolean)=>void, id?:string}} o
 */
export function toggle({ title, desc, checked, onChange, id }) {
  let on = !!checked;
  const el = h(
    'button',
    { type: 'button', class: 'sf-toggle', role: 'switch', dataset: id ? { focusId: id } : undefined, on: { click: () => set(!on, true) } },
    h('span', { class: 'sf-toggle-text' }, h('span', { class: 'sf-toggle-title' }, title), desc ? h('span', { class: 'sf-toggle-desc' }, desc) : null),
    h('span', { class: 'sf-switch', 'aria-hidden': 'true' }),
  );
  function set(v, user) {
    on = !!v;
    el.setAttribute('aria-checked', on ? 'true' : 'false');
    if (user) onChange?.(on);
  }
  set(on, false);
  return { el, set: (v) => set(v, false) };
}

/**
 * Labelled range slider with a live value readout.
 * @param {{label:string, min:number, max:number, step:number, value:number, format:(v:number)=>{main:string, sub?:string},
 *   onInput:(v:number)=>void, className?:string, marks?:HTMLElement, hint?:string, id?:string, ariaText?:(v:number)=>string}} o
 */
export function slider({ label, min, max, step, value, format, onInput, className = '', marks, hint, id, ariaText }) {
  const valueEl = h('span', { class: 'sf-field-value' });
  const input = h('input', {
    type: 'range',
    class: `sf-range ${className}`,
    min,
    max,
    step,
    'aria-label': label,
    dataset: id ? { focusId: id } : undefined,
  });
  input.value = String(value);
  const el = h(
    'div',
    { class: 'sf-field' },
    h('div', { class: 'sf-field-head' }, h('span', { class: 'sf-field-label' }, label), valueEl),
    h('div', { class: 'sf-range-wrap' }, input, marks ?? null),
    hint ? h('div', { class: 'sf-field-hint' }, hint) : null,
  );
  function paint(v) {
    const f = format(v);
    valueEl.textContent = f.main;
    if (f.sub) valueEl.appendChild(h('span', null, f.sub));
    input.style.setProperty('--p', `${((v - min) / (max - min)) * 100}%`);
    if (ariaText) input.setAttribute('aria-valuetext', ariaText(v));
  }
  input.addEventListener('input', () => {
    const v = Number(input.value);
    paint(v);
    onInput?.(v);
  });
  paint(Number(value));
  return {
    el,
    input,
    set(v) {
      if (document.activeElement === input) return; // don't fight the user's drag
      input.value = String(v);
      paint(Number(v));
    },
  };
}

/** Key cap element. */
export function kbd(text) {
  return h('kbd', { class: 'sf-kbd' }, text);
}
