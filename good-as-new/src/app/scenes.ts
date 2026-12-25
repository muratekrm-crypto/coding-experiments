/** The scenes there are. The address by itself opens the shop, `index.html?scene=onebolt` the first build there was. */
import type { Kind } from './scene.ts';
import { shop } from './shop.ts';

/** What an address opens, and which drawer its saves lie in: none of these can read those of another. */
export interface Asked {
  readonly drawer?: string;
  kind(): Kind | Promise<Kind>;
}

const SCENES: Readonly<Record<string, Asked>> = {
  shop: { drawer: 'shop', kind: () => shop },
  onebolt: { kind: async () => (await import('./one-bolt.ts')).oneBolt },
  // Whoever only looks in by the side door leaves the game that lies there alone.
  visit: { drawer: 'visit', kind: () => shop },
};

/** The one this address asks for. Whoever asks for a visit wants the shop. */
export function wanted(search = location.search): Asked {
  const asked = new URLSearchParams(search);
  return SCENES[asked.has('visit') ? 'visit' : asked.get('scene') ?? 'shop'] ?? SCENES.shop!;
}
