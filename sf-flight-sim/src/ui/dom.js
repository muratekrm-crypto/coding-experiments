// Tiny DOM helpers for the UI (no framework). Everything the UI creates lives under #ui-root.

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Creates an element. attrs: plain attributes, plus
 *   class / className, style (string or object), dataset (object), on:{event: fn}, text, html.
 * Children: nodes, strings, arrays, null/false (skipped).
 * @returns {HTMLElement}
 */
export function h(tag, attrs = null, ...children) {
  const el = document.createElement(tag);
  applyAttrs(el, attrs);
  append(el, children);
  return el;
}

/** Same as h() for SVG elements. */
export function s(tag, attrs = null, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  applyAttrs(el, attrs, true);
  append(el, children);
  return el;
}

function applyAttrs(el, attrs, svg = false) {
  if (!attrs) return;
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class' || k === 'className') {
      if (svg) el.setAttribute('class', v);
      else el.className = v;
    } else if (k === 'style') {
      if (typeof v === 'string') el.style.cssText = v;
      else Object.assign(el.style, v);
    } else if (k === 'dataset') {
      Object.assign(el.dataset, v);
    } else if (k === 'on') {
      for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
    } else if (k === 'text') {
      el.textContent = v;
    } else if (k === 'html') {
      el.innerHTML = v;
    } else if (v === true) {
      el.setAttribute(k, '');
    } else {
      el.setAttribute(k, String(v));
    }
  }
}

function append(el, children) {
  for (const c of children) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
}

/** Removes all children. */
export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

/** Sets textContent only when it changed (cheap per-frame DOM updates). */
export function setText(el, text) {
  if (el && el.textContent !== text) el.textContent = text;
}

/** Toggles a class only when needed. */
export function setClass(el, cls, on) {
  if (el && el.classList.contains(cls) !== !!on) el.classList.toggle(cls, !!on);
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;

/** Angle difference a - b wrapped to (-180, 180]. */
export function angleDiff(a, b) {
  let d = (((a - b) % 360) + 540) % 360 - 180;
  if (d === -180) d = 180;
  return d;
}

/** Wraps degrees into [0, 360). */
export const wrap360 = (a) => ((a % 360) + 360) % 360;

/** True when a keyboard event comes from a text-like form field (keys must not drive the sim). */
export function isFormField(target) {
  if (!target || !target.tagName) return false;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') return true;
  return !!target.isContentEditable;
}

/**
 * Sizes a canvas for crisp HiDPI rendering and returns its 2D context with the transform set so
 * drawing code works in CSS pixels. Re-applies only when the size actually changed.
 */
export function fitCanvas(canvas, cssW, cssH, dpr = window.devicePixelRatio || 1) {
  const r = Math.min(Math.max(dpr, 1), 3);
  const w = Math.round(cssW * r);
  const hh = Math.round(cssH * r);
  if (canvas.width !== w || canvas.height !== hh) {
    canvas.width = w;
    canvas.height = hh;
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
  }
  const g = canvas.getContext('2d');
  g.setTransform(r, 0, 0, r, 0, 0);
  return g;
}

/** Moves keyboard focus inside `container` to the first focusable element (or `preferred`). */
export function focusFirst(container, preferred) {
  const el = preferred || container.querySelector('[data-autofocus]') || container.querySelector(FOCUSABLE);
  if (el) {
    try {
      el.focus({ preventScroll: true });
    } catch {
      /* ignore */
    }
  }
}

export const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Keeps Tab / Shift+Tab focus cycling inside a modal container. Returns the keydown handler. */
export function trapFocus(container) {
  const onKey = (e) => {
    if (e.key !== 'Tab') return;
    const items = [...container.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };
  container.addEventListener('keydown', onKey);
  return onKey;
}
