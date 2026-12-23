/** Paper to print on. Every shape is the same component with another edge: what lies on it is just its children. */
import type { ComponentChildren, HTMLAttributes } from 'preact';
import { useMemo } from 'preact/hooks';
import type { Ink, Stock } from '../tokens';
import { tornOutline, type Tear } from './edges';

export type PaperShape = 'sheet' | 'slip' | 'tag' | 'ticket' | 'receipt' | 'card' | 'ledger' | 'notice' | 'plate';

export interface PaperProps extends Omit<HTMLAttributes<HTMLDivElement>, 'shape'> {
  shape?: PaperShape;
  stock?: Stock;
  /** Without a shadow: it is part of what it lies on. */
  flat?: boolean;
  children?: ComponentChildren;
}

export function Paper({ shape = 'sheet', stock = 'milk', flat = false, class: more, children, ...rest }: PaperProps) {
  return (
    <div class={`paper paper-${shape} ${more ?? ''}`} data-stock={stock} data-lies={flat ? 'flat' : undefined} {...rest}>
      <div class="paper-lay" aria-hidden="true">
        <div class="paper-cut" />
      </div>
      {shape === 'notice' && <Pin />}
      {shape === 'plate' && <Screws />}
      {children}
    </div>
  );
}

export interface ReceiptProps extends PaperProps {
  /** How it came off the roll. */
  top?: Tear | null;
  bottom?: Tear | null;
  /** Another word gives another tear. */
  tear?: string;
}

/** What the till prints. In Courier, on milk, cut off below. */
export function Receipt({ top = null, bottom = 'cut', tear = 'till', stock = 'milk', class: more, children, ...rest }: ReceiptProps) {
  const outline = useMemo(() => tornOutline(tear, { top, bottom }), [tear, top, bottom]);
  return (
    <div class={`paper paper-receipt ${more ?? ''}`} data-stock={stock} {...rest}>
      <div class="paper-lay" aria-hidden="true">
        <div class="paper-cut" style={{ clipPath: outline }} />
      </div>
      {children}
    </div>
  );
}

export function Rule({ weight = 'hair', ink }: { weight?: 'hair' | 'line' | 'double'; ink?: Ink }) {
  return <hr class="rule" data-weight={weight} style={ink && { '--rule': `var(--${ink})`, color: `var(--${ink})` }} />;
}

/** A drawing pin, seen from above and lit from the left. */
function Pin() {
  return (
    <svg class="paper-pin" viewBox="0 0 24 24" aria-hidden="true">
      <ellipse cx="14.5" cy="16" rx="7" ry="4" fill="var(--sand)" />
      <circle cx="12" cy="11" r="8" fill="var(--berry)" />
      <circle cx="11" cy="10" r="6" fill="var(--tomato)" />
      <path d="M7.6 9.4a4 4 0 0 1 3.6-3.2" fill="none" stroke="var(--blush)" stroke-width="1.4" stroke-linecap="round" />
    </svg>
  );
}

const CORNERS = [
  { left: '0.62rem', top: '0.62rem', rotate: '20deg' },
  { right: '0.62rem', top: '0.62rem', rotate: '-35deg' },
  { left: '0.62rem', bottom: '0.62rem', rotate: '80deg' },
  { right: '0.62rem', bottom: '0.62rem', rotate: '5deg' },
];

function Screws() {
  return CORNERS.map((place, i) => (
    <svg key={i} class="paper-screw" style={place} viewBox="0 0 8 8" aria-hidden="true">
      <circle cx="4" cy="4" r="3.6" fill="var(--steel)" />
      <path d="M1.4 4h5.2" stroke="var(--soot)" stroke-width="1" />
    </svg>
  ));
}
