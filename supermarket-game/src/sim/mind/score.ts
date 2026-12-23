/** What somebody thinks of the shop when the door closes behind them: 0 to 100. */
import { lightWords } from '../../data/attention';
import { score as rules } from '../../data/minds';
import type { Shopper } from '../state/shoppers';

export interface Score {
  total: number;
  found: number;
  price: number;
  waiting: number;
  service: number;
  shop: number;
}

export function scoreOf({ needs, record }: Shopper): Score {
  const part = (value: number) => Math.min(1, Math.max(0, value));
  const got = needs.filter(({ end }) => end === 'got').length;
  const found = rules.found * (needs.length === 0 ? 1 : got / needs.length);

  // Fair prices are fine, lower ones are better, and from a certain height on nothing is left.
  const ratio = record.priced === 0 ? 1 : record.prices / record.priced;
  const { fairPart, lovely, awful } = rules;
  const isFair = ratio <= 1;
  const price = rules.price * part(isFair ? fairPart + ((1 - fairPart) * (1 - ratio)) / (1 - lovely) : (fairPart * (awful - ratio)) / (awful - 1));

  const waiting = rules.waiting * part(record.waiting);
  const service = rules.service * part(record.service ?? 0.6);

  const looks = Math.max(1, record.looks);
  let shop = 1;
  for (const [flaw, cost] of Object.entries(rules.flaws)) if (record.causes.includes(flaw as keyof typeof rules.flaws)) shop -= cost;
  const light = record.looks === 0 ? 1 : part(record.light / looks / lightWords.lit);
  const tidy = record.looks === 0 ? 1 : part((record.order / looks - 0.3) / 0.6);
  shop *= 0.4 + 0.3 * light + 0.3 * tidy;

  const parts = { found, price, waiting, service, shop: rules.shop * part(shop) };
  const round = (points: number) => Math.round(points * 10) / 10;
  return {
    found: round(parts.found), price: round(parts.price), waiting: round(parts.waiting), service: round(parts.service), shop: round(parts.shop),
    total: Math.round(parts.found + parts.price + parts.waiting + parts.service + parts.shop),
  };
}
