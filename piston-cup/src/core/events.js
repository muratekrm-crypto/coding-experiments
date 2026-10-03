// Minimal event emitter. Modules expose `.events = new Emitter()` and emit named events.
export class Emitter {
  constructor() { this._h = new Map(); }
  on(name, fn) {
    if (!this._h.has(name)) this._h.set(name, new Set());
    this._h.get(name).add(fn);
    return () => this.off(name, fn);
  }
  once(name, fn) { const off = this.on(name, (...a) => { off(); fn(...a); }); return off; }
  off(name, fn) { this._h.get(name)?.delete(fn); }
  emit(name, ...args) {
    const set = this._h.get(name);
    if (!set) return;
    for (const fn of [...set]) {
      try { fn(...args); } catch (e) { console.error(`[events] handler for "${name}" threw`, e); }
    }
  }
  clear() { this._h.clear(); }
}
