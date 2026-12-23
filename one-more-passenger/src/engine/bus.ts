/** A small typed event bus. `type Events = { burst: { people: number }; pop: void }`. */
export class Bus<E extends object> {
  private readonly handlers = new Map<keyof E, Set<(payload: never) => void>>();

  /** Listen. Returns the function that stops listening. */
  on<K extends keyof E>(name: K, fn: (payload: E[K]) => void): () => void {
    let set = this.handlers.get(name);
    if (!set) this.handlers.set(name, (set = new Set()));
    // A wrapper of its own, so that adding the same function twice gives two independent subscriptions.
    const entry = (payload: E[K]): void => fn(payload);
    set.add(entry as (payload: never) => void);
    return () => void set.delete(entry as (payload: never) => void);
  }

  once<K extends keyof E>(name: K, fn: (payload: E[K]) => void): () => void {
    const off = this.on(name, (payload) => {
      off();
      fn(payload);
    });
    return off;
  }

  /** Calls the listeners now, in the order they were added. Listeners added meanwhile wait for the next event. */
  emit<K extends keyof E>(name: K, ...payload: E[K] extends void ? [] : [E[K]]): void {
    const set = this.handlers.get(name);
    if (!set || set.size === 0) return;
    for (const fn of [...set]) if (set.has(fn)) (fn as (p: unknown) => void)(payload[0]);
  }

  clear(): void {
    this.handlers.clear();
  }
}
