/** Eyelids of solid ink over everything, and a page that takes mouse and keyboard as long as nobody plays. */
import { useSignalEffect, type ReadonlySignal } from '@preact/signals';
import { useRef } from 'preact/hooks';
import './bed.css';
import { useHotkey } from './hotkeys';

export interface LidsProps {
  /** 0 open, 1 shut. */
  shut: ReadonlySignal<number>;
  /** Somebody has pressed: it goes faster. */
  onPress(): void;
}

export function Lids({ shut, onPress }: LidsProps) {
  const [upper, lower] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  useSignalEffect(() => {
    const open = 1 - shut.value;
    if (upper.current) upper.current.style.translate = `0 ${-101 * open}%`;
    if (lower.current) lower.current.style.translate = `0 ${101 * open}%`;
  });
  useHotkey('Space', onPress);
  useHotkey('Enter', onPress);
  return (
    <div class="lids" onPointerDown={onPress}>
      <div ref={upper} class="lid lid-upper" />
      <div ref={lower} class="lid lid-lower" />
    </div>
  );
}
