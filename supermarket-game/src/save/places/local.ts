/** The browser's localStorage: small, but it is done with a record before the call returns. */
import type { Place } from './place';

const PREFIX = 'small-change/save/';

/** `storage` is a function because even looking at it can throw. */
export async function openLocal(storage: () => Storage = () => window.localStorage): Promise<Place> {
  const store = storage();
  const write = (name: string, text: string) => store.setItem(PREFIX + name, text);
  return {
    id: 'local_storage',
    role: 'home',
    lasts: true,
    most: Infinity,
    patience: 2000,
    read: async (name) => store.getItem(PREFIX + name),
    write: async (name, text) => write(name, text),
    remove: async (name) => store.removeItem(PREFIX + name),
    names: async () =>
      Array.from({ length: store.length }, (_, i) => store.key(i) ?? '')
        .filter((key) => key.startsWith(PREFIX))
        .map((key) => key.slice(PREFIX.length)),
    writeNow(name, text) {
      try {
        write(name, text);
        return true;
      } catch {
        return false;
      }
    },
  };
}
