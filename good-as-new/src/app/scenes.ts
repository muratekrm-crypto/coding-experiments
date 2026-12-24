/** The scenes there are. `index.html?scene=shop` opens another than the first. */
import { oneBolt } from './one-bolt.ts';
import type { Kind } from './scene.ts';

const SCENES: Readonly<Record<string, () => Kind | Promise<Kind>>> = {
  onebolt: () => oneBolt,
  shop: async () => (await import('./shop.ts')).shop,
};

/** The one this address asks for. Whoever asks for a visit wants the shop. */
export function wanted(search = location.search): () => Kind | Promise<Kind> {
  const asked = new URLSearchParams(search);
  return SCENES[asked.get('scene') ?? (asked.has('visit') ? 'shop' : 'onebolt')] ?? SCENES.onebolt!;
}
