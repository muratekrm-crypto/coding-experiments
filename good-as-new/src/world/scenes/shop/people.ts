/**
 * Whoever stands in here: `cast.ts`, fetched beside the title. Through the side door one comes in alone, and is
 * greeted by a car.
 */
import type { Shop } from '../shop.ts';
import type { Part } from './parts.ts';
import type { Visiting } from './visit/visiting.ts';
import type { DriversWindow } from './window.ts';

export async function cast(shop: Shop): Promise<Part> {
  if (shop.alone) return {};
  const { Cast } = await import('../cast.ts');
  const { cars, subtitles } = shop;
  const all = await Cast.join(shop, {
    shows: (caption) => subtitles.say(caption), avoid: (faces) => subtitles.avoid(faces),
    over: () => (shop.part('visit') as Partial<Visiting> | undefined)?.evening?.curtain(),
  });
  // Whoever sits at the wheel has the key. From the window one can only point at it.
  (shop.part('window') as DriversWindow).taken = () => cars.bay !== null && all.wheel(cars.bay.id) !== null;
  return all;
}
