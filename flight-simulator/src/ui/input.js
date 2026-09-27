// Keyboard and mouse. Arrows fly the aircraft (left / right intentionally swapped: ← banks and steers RIGHT, → LEFT),
// Space opens the throttle, Shift closes it (and brakes on the ground / deploys speed brakes in the air).
const keys = new Set(), pressed = [], handlers = [];
export const mouse = { dx: 0, dy: 0, wheel: 0, down: false };
export const input = { invert: false };
addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
  if (!keys.has(e.code)) { pressed.push(e.code); for (const h of handlers) h(e.code, e); }
  keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
export const key = c => keys.has(c);
export const shift = () => keys.has('ShiftLeft') || keys.has('ShiftRight');
export function onKey(fn) { handlers.push(fn); }
/** stick axes from the arrows: pitch +1 = nose up; roll +1 = roll right (← key) */
export function sticks() {
  const up = key('ArrowUp'), dn = key('ArrowDown');
  let pitch = (up ? 1 : 0) - (dn ? 1 : 0); if (input.invert) pitch = -pitch;
  const roll = (key('ArrowLeft') ? 1 : 0) - (key('ArrowRight') ? 1 : 0);
  return { pitch, roll };
}
export function bindMouse(el) {
  el.addEventListener('pointerdown', e => { mouse.down = true; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointerup', e => { mouse.down = false; try { el.releasePointerCapture(e.pointerId); } catch { /* not captured */ } });
  el.addEventListener('pointermove', e => { if (mouse.down) { mouse.dx += e.movementX; mouse.dy += e.movementY; } });
  el.addEventListener('wheel', e => { mouse.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
}
export function consumeMouse() { const m = { dx: mouse.dx, dy: mouse.dy, wheel: mouse.wheel }; mouse.dx = mouse.dy = mouse.wheel = 0; return m; }
