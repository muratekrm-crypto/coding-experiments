/**
 * A drawer for text. The browser's own if it lets us (a private window, a strict sandbox or a full disk may refuse at any time),
 * else only as long as the page is open.
 */
export interface Store {
  get(key: string): string | null;
  /** True if it will still be there tomorrow. */
  set(key: string, text: string): boolean;
  drop(key: string): void;
  /** False once the browser has refused. */
  readonly lasting: boolean;
}

/** The game; the one that was there before it; the last one that is known to have started; when somebody went away, by the clock on the wall. */
export const KEYS = { save: 'omp.save', spare: 'omp.save.before', good: 'omp.save.good', left: 'omp.left', settings: 'omp.settings' } as const;

export function openStore(from: () => Storage = () => window.localStorage): Store {
  const memory = new Map<string, string>();
  let disk: Storage | null = null;
  try {
    // Reading the property itself throws where storage is forbidden.
    disk = from();
    const probe = 'omp.probe';
    disk.setItem(probe, '1');
    disk.removeItem(probe);
  } catch {
    disk = null;
  }
  return {
    get lasting() {
      return disk !== null;
    },
    get(key) {
      const kept = memory.get(key);
      if (kept !== undefined) return kept;
      try {
        return disk?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },
    set(key, text) {
      try {
        if (disk) {
          disk.setItem(key, text);
          memory.delete(key);
          return true;
        }
      } catch {
        // Full, or forbidden since. The copy in memory is newer than the one on the disk from now on.
      }
      memory.set(key, text);
      return false;
    },
    drop(key) {
      memory.delete(key);
      try {
        disk?.removeItem(key);
      } catch {
        // Then it stays.
      }
    },
  };
}
