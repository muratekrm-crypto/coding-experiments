/** A number one sets with the wheel, the arrows, by holding a sign, or by typing it. */
import { useEffect, useRef } from 'preact/hooks';
import { cue } from '../cues';
import { roll, shake } from '../motion';
import { useWheel } from './wheel';

export interface StepperProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  /** "cartons of Garden Peas" */
  label: string;
  format?(value: number): string;
  onChange(value: number): void;
  /**
   * Alone in a cell of a table: the whole cell belongs to it, for clicks and for the wheel. Up and down move to the
   * next line, only left and right change the number.
   */
  inTable?: boolean;
  /** Why it cannot be changed. */
  unless?: string | false | null;
}

const FIRST_WAIT = 320;
const SHORTEST_WAIT = 45;

export function Stepper({ value, min = 0, max = 99, step = 1, label, format = String, onChange, inTable = false, unless }: StepperProps) {
  const box = useRef<HTMLDivElement>(null);
  const number = useRef<HTMLSpanElement>(null);
  const now = useRef(value);
  now.current = value;
  const typed = useRef({ text: '', at: 0 });
  const held = useRef(0);
  const refused = useRef(-Infinity);

  const set = (to: number): boolean => {
    const next = Math.min(max, Math.max(min, to));
    if (unless || next === now.current) {
      // Once is enough, however long the wheel turns.
      if (performance.now() - refused.current > 400) {
        cue('refuse', { where: box.current });
        shake(box.current);
      }
      refused.current = performance.now();
      return false;
    }
    const up = next > now.current;
    now.current = next;
    onChange(next);
    cue('step', { value: max > min ? (next - min) / (max - min) : 0, where: box.current });
    roll(number.current, up);
    return true;
  };

  /** The first step at once, then faster and faster until the button is let go. */
  const hold = (by: number) => {
    let wait = FIRST_WAIT;
    const again = () => {
      if (!set(now.current + by)) return;
      held.current = window.setTimeout(again, wait);
      wait = Math.max(SHORTEST_WAIT, wait * 0.72);
    };
    again();
  };
  const letGo = () => clearTimeout(held.current);
  useEffect(() => letGo, []);

  useWheel(box, (by) => set(now.current + by * step));

  const press = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const { code, key } = event;
    const steps: Record<string, number | undefined> = {
      ArrowRight: step, ArrowLeft: -step, NumpadAdd: step, NumpadSubtract: -step, '+': step, '-': -step,
      ...(!inTable && { ArrowUp: step, ArrowDown: -step, PageUp: 5 * step, PageDown: -5 * step }),
    };
    const by = steps[code] ?? steps[key];
    if (by) set(now.current + by);
    else if (/^\d$/.test(key)) {
      const { text, at } = typed.current;
      const all = event.timeStamp - at < 900 ? text + key : key;
      typed.current = { text: all, at: event.timeStamp };
      if (Number(all) !== now.current) set(Number(all));
    } else if (code === 'Backspace' || code === 'Delete') {
      typed.current.text = '';
      if (now.current !== min) set(min);
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };

  const sign = (by: number) => ({
    'aria-hidden': true,
    'data-out': by < 0 ? value <= min : value >= max,
    onPointerDown(event: PointerEvent) {
      if (event.button !== 0) return;
      event.preventDefault();
      box.current?.focus({ preventScroll: true });
      (event.currentTarget as Element).setPointerCapture(event.pointerId);
      hold(by);
    },
    onPointerUp: letGo,
    onPointerCancel: letGo,
  });

  return (
    <div
      ref={box}
      class="stepper"
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuetext={format(value)}
      aria-disabled={unless ? true : undefined}
      data-hint={unless || undefined}
      data-empty={value === 0 || undefined}
      data-fills={inTable || undefined}
      onKeyDown={press}
    >
      <span class="stepper-sign" {...sign(-step)}>
        <svg viewBox="0 0 12 12"><path d="M1.5 5h9v2h-9Z" /></svg>
      </span>
      <span class="stepper-number t-numbers">
        <span ref={number}>{format(value)}</span>
      </span>
      <span class="stepper-sign" {...sign(step)}>
        <svg viewBox="0 0 12 12"><path d="M5 1.5h2V5h3.5v2H7v3.5H5V7H1.5V5H5Z" /></svg>
      </span>
    </div>
  );
}
