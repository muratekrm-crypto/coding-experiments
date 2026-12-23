/** Keeps records as long as the page is open. Always works, so it is the last resort. */
import type { Place } from './place';

export function openMemory(records = new Map<string, string>()): Place {
  return {
    id: 'memory',
    role: 'home',
    lasts: false,
    most: Infinity,
    patience: 1000,
    read: async (name) => records.get(name) ?? null,
    write: async (name, text) => void records.set(name, text),
    remove: async (name) => void records.delete(name),
    names: async () => [...records.keys()],
  };
}
