/** The scenes there are. `index.html?scene=shop` opens another than the first. */
import { oneBolt } from './one-bolt.ts';
import type { Kind } from './scene.ts';

/** What an address opens, and which drawer its saves lie in: none of these can read those of another. */
export interface Asked {
  readonly drawer?: string;
  kind(): Kind | Promise<Kind>;
}

const shop = async (): Promise<Kind> => (await import('./shop.ts')).shop;
const SCENES: Readonly<Record<string, Asked>> = {
  onebolt: { kind: () => oneBolt },
  shop: { drawer: 'shop', kind: shop },
  // Whoever only looks in by the side door leaves the game that lies there alone.
  visit: { drawer: 'visit', kind: shop },
};

/** The one this address asks for. Whoever asks for a visit wants the shop. */
export function wanted(search = location.search): Asked {
  const asked = new URLSearchParams(search);
  return SCENES[asked.has('visit') ? 'visit' : asked.get('scene') ?? 'onebolt'] ?? SCENES.onebolt!;
}
