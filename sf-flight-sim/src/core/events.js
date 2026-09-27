// Tiny synchronous event emitter used as the engine-wide event bus.
export class Emitter {
  constructor() { this._h = new Map(); }

  on(type, fn) {
    if (!this._h.has(type)) this._h.set(type, new Set());
    this._h.get(type).add(fn);
    return () => this.off(type, fn);
  }

  once(type, fn) {
    const off = this.on(type, (e) => { off(); fn(e); });
    return off;
  }

  off(type, fn) { this._h.get(type)?.delete(fn); }

  emit(type, payload) {
    const set = this._h.get(type);
    if (!set) return;
    for (const fn of [...set]) {
      try { fn(payload); } catch (err) { console.error(`[events] handler for "${type}" failed`, err); }
    }
  }
}
