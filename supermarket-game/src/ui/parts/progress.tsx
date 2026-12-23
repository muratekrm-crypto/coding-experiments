/** Something that takes a while: a line that a pen draws from left to right. */
import { useMemo } from 'preact/hooks';
import { penStroke } from '../paper/edges';

export interface ProgressProps {
  /** 0 to 1. */
  value: number;
  /** "Reading the ledger" */
  label: string;
  /** Another word gives another hand. */
  hand?: string;
}

export function Progress({ value, label, hand = 'progress' }: ProgressProps) {
  const stroke = useMemo(() => penStroke(hand, 394, 9, 7), [hand]);
  const share = Math.min(1, Math.max(0, value));
  return (
    <div class="progress" role="progressbar" aria-label={label} aria-valuenow={Math.round(share * 100)} aria-valuemin={0} aria-valuemax={100}>
      <svg viewBox="0 0 400 14" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 13.5H400" class="meter-rule" />
        <path d={stroke} transform="translate(3 0)" class="meter-ink" />
      </svg>
      {/* What is not drawn yet is still covered by paper. */}
      <div class="progress-cover" style={{ scale: `${1 - share} 1` }} />
    </div>
  );
}
