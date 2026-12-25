/**
 * Whoever stands in here: `cast.ts`, fetched beside the title. Through the side door one comes in alone, and is
 * greeted by a car.
 */
import type { Shop } from '../shop.ts';
import type { Part } from './parts.ts';
import type { Visiting } from './visit/visiting.ts';

export async function cast(shop: Shop): Promise<Part> {
  if (shop.alone) return {};
  const { Cast } = await import('../cast.ts');
  const { subtitles } = shop;
  return Cast.join(shop, {
    shows: (caption) => subtitles.say(caption), avoid: (faces) => subtitles.avoid(faces),
    over: () => (shop.part('visit') as Partial<Visiting> | undefined)?.evening?.curtain(),
  });
}
