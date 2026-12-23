/** Prices in the interface: always with the florin sign and two decimals. The sign is a letter of our typefaces. */
import { formatMoney } from '../shared/money';
import { TYPE } from './tokens';

/** 4250 gives "ƒ42.50", −50 gives "−ƒ0.50". Plain text, for sentences and for screen readers. */
export function florins(cents: number, { sign = false }: { sign?: boolean } = {}): string {
  const text = formatMoney(cents);
  if (text.startsWith('−')) return `−ƒ${text.slice(1)}`;
  return `${sign && cents > 0 ? '+' : ''}ƒ${text}`;
}

/** Widths in Caprasimo, in em. */
const WIDTHS: Record<string, number> = { 'ƒ': 0.58, ',': 0.3, '.': 0.3 };

/** A sum set as large as it can be: `room` is the width it has, in rem. The largest size is that of .t-loud. */
export function Sum({ cents, room, loud = TYPE.loud }: { cents: number; room: number; loud?: number }) {
  const text = florins(cents);
  const width = [...text].reduce((sum, letter) => sum + (WIDTHS[letter] ?? 0.6), 0);
  return (
    <p class="t-loud t-price t-nowrap" style={{ fontSize: `${Math.min(loud, room / width).toFixed(3)}rem` }}>
      {text}
    </p>
  );
}
