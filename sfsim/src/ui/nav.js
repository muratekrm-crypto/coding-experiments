// Spatial focus navigation for menus (keyboard arrows / Tab, gamepad D-pad + left stick, A = activate,
// B = back). Sliders take left/right as value steps. Works inside the top-most open container.
const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]';

export function focusables(root) {
  if (!root) return [];
  return [...root.querySelectorAll(FOCUSABLE)].filter((el) => {
    if (el.closest('[hidden], .hx-hidden')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
}

export function moveFocus(root, dir) {
  const list = focusables(root);
  if (!list.length) return false;
  const cur = document.activeElement;
  if (!cur || !list.includes(cur)) { list[0].focus({ preventScroll: false }); return true; }
  if (dir === 'next' || dir === 'prev') {
    const i = list.indexOf(cur), n = list[(i + (dir === 'next' ? 1 : -1) + list.length) % list.length];
    n.focus(); return true;
  }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best = null, bs = Infinity;
  for (const el of list) {
    if (el === cur) continue;
    const b = el.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2;
    const dx = bx - ax, dy = by - ay;
    let main, cross;
    if (dir === 'left') { main = -dx; cross = Math.abs(dy); if (b.right > a.left + 2) continue; }
    else if (dir === 'right') { main = dx; cross = Math.abs(dy); if (b.left < a.right - 2) continue; }
    else if (dir === 'up') { main = -dy; cross = Math.abs(dx); if (b.bottom > a.top + 2) continue; }
    else { main = dy; cross = Math.abs(dx); if (b.top < a.bottom - 2) continue; }
    if (main <= 0) continue;
    const score = main + cross * 2.2;
    if (score < bs) { bs = score; best = el; }
  }
  if (best) { best.focus(); best.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); return true; }
  return false;
}

/** Step a range input (dir -1/+1) and fire 'input'. */
export function stepRange(el, dir) {
  const step = Number(el.step) || 1, min = Number(el.min) || 0, max = Number(el.max) || 100;
  const v = Math.max(min, Math.min(max, Number(el.value) + dir * step));
  if (v === Number(el.value)) return;
  el.value = String(v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

/** Gamepad poller with key-repeat for menu navigation. */
export class PadNav {
  constructor() { this.hold = { dir: null, t: 0 }; }
  /** returns list of actions this frame: 'up','down','left','right','ok','back','start','tabL','tabR' */
  poll(gp, dt) {
    const out = [];
    if (!gp) { this.hold.dir = null; return out; }
    const P = (i) => gp.pressed?.(i);
    if (P(0)) out.push('ok');
    if (P(1)) out.push('back');
    if (P(9)) out.push('start');
    if (P(4)) out.push('tabL');
    if (P(5)) out.push('tabR');
    const b = gp.buttons || [], ax = gp.axes || [];
    let dir = null;
    if ((b[12] ?? 0) > 0.5 || (ax[1] ?? 0) < -0.6) dir = 'up';
    else if ((b[13] ?? 0) > 0.5 || (ax[1] ?? 0) > 0.6) dir = 'down';
    else if ((b[14] ?? 0) > 0.5 || (ax[0] ?? 0) < -0.6) dir = 'left';
    else if ((b[15] ?? 0) > 0.5 || (ax[0] ?? 0) > 0.6) dir = 'right';
    const hold = this.hold;
    if (dir !== hold.dir) { hold.dir = dir; hold.t = 0; if (dir) out.push(dir); }
    else if (dir) { hold.t += dt; if (hold.t > 0.42) { hold.t -= 0.11; out.push(dir); } }
    return out;
  }
}
