/** How full something is, drawn with a broad pen over a thin rule. */
import { useMemo } from 'preact/hooks';
import { penStroke } from '../paper/edges';

export interface MeterProps {
  /** 0 to 1. */
  value: number;
  /** "Shelf stock: 18 of 40". */
  label: string;
  /** Rem. */
  width?: number;
  height?: number;
  /** A small mark on the rule: a goal, or yesterday. 0 to 1. */
  mark?: number;
  /** Another word gives another hand. */
  hand?: string;
}

export function Meter({ value, label, width = 4, height = 0.45, mark, hand = 'meter' }: MeterProps) {
  const [w, h] = [width * 16, height * 16];
  const share = Math.min(1, Math.max(0, value));
  const stroke = useMemo(() => (share > 0 ? penStroke(hand, Math.max(2, share * (w - 4)), h * 0.66, h / 2) : ''), [share, w, h, hand]);
  return (
    <svg class="meter" role="img" aria-label={label} viewBox={`0 0 ${w} ${h}`} style={{ width: `${width}rem`, height: `${height}rem` }}>
      <path d={`M0 ${h - 0.5}H${w}`} class="meter-rule" />
      {mark !== undefined && <path d={`M${Math.min(w - 0.6, Math.max(0.6, mark * w))} 0V${h}`} class="meter-mark" />}
      <path d={stroke} class="meter-ink" transform="translate(1.5 -0.6)" />
    </svg>
  );
}
