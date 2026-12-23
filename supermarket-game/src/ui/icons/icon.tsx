import type { SVGAttributes } from 'preact';
import sprite from './sprite.svg?raw';
import type { Ink } from '../tokens';

/** The 32 pictograms of icons/sprite.svg. */
export const ICONS = [
  'hand', 'carton', 'tag', 'coin', 'note', 'card', 'broom', 'mop',
  'cloth', 'sticker_gun', 'glasses', 'clipboard', 'computer', 'clock', 'sun', 'cloud',
  'rain', 'snow', 'fog', 'storm', 'heart', 'stamp', 'lamp', 'person',
  'staff', 'truck', 'fridge', 'basket', 'eye', 'lock', 'wrench', 'book',
] as const;
/** Small marks of the interface itself, in one ink. */
export const MARKS = ['arrow', 'cross', 'tick', 'search', 'pin'] as const;
export type IconName = (typeof ICONS)[number] | (typeof MARKS)[number];

export interface IconProps extends Omit<SVGAttributes<SVGSVGElement>, 'name'> {
  name: IconName;
  /** Rem. */
  size?: number;
  /** The second ink; without one the sign is of one colour. */
  accent?: Ink;
  /** Only where the sign stands alone. Beside a word it stays silent. */
  label?: string;
}

export function Icon({ name, size = 1.5, accent, label, style, ...rest }: IconProps) {
  return (
    <svg
      class="icon"
      viewBox="0 0 24 24"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
      style={{ width: `${size}rem`, height: `${size}rem`, ...(accent && { '--accent': `var(--${accent})` }), ...(style as object) }}
      {...rest}
    >
      <use href={`#icon-${name}`} />
    </svg>
  );
}

/** Puts the sprite into the page, once: other files cannot be used from within a sandboxed frame. */
export function placeSprite(into: Element): void {
  if (document.getElementById('icon-hand')) return;
  const holder = document.createElement('div');
  holder.hidden = true;
  holder.innerHTML = sprite;
  into.append(holder);
}
