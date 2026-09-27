// Tiny DOM helpers (no framework).

/**
 * h('div.cls1.cls2', {attrs / on*: handlers / html}, ...children)
 * children: strings (text), nodes, arrays, null/false (skipped).
 */
export function h(sel, props, ...children) {
  const [tag, ...classes] = sel.split('.');
  const el = document.createElement(tag || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) {
    children.unshift(props);
    props = null;
  }
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'html') el.innerHTML = v;
      else if (k === 'class') el.className += (el.className ? ' ' : '') + v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

/** Element from an SVG/HTML string. */
export function svg(markup) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstChild;
}

/** Human label for a KeyboardEvent.code (or "Shift+KeyR" combos). */
export function keyLabel(code) {
  if (typeof code !== 'string') return String(code);
  if (code.includes('+') && code.length > 1) return code.split('+').map(keyLabel).join(' + ');
  const map = {
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Space', Escape: 'Esc', Backspace: '⌫',
    BracketLeft: '[', BracketRight: ']', Period: '.', Comma: ',', Minus: '−', Equal: '=', Slash: '/', Backslash: '\\',
    Semicolon: ';', Quote: "'", Backquote: '`', PageUp: 'PgUp', PageDown: 'PgDn', Enter: 'Enter', Tab: 'Tab',
    ShiftLeft: 'Shift', ShiftRight: 'Shift', Shift: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', Control: 'Ctrl',
    AltLeft: 'Alt', AltRight: 'Alt', Alt: 'Alt', Delete: 'Del', Insert: 'Ins', Home: 'Home', End: 'End',
  };
  if (map[code]) return map[code];
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad/.test(code)) return `Num ${code.slice(6)}`;
  return code;
}
