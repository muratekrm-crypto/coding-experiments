/** A value on a ruler: drag the marker, click a place, turn the wheel, or use the arrow keys. */
import { useRef } from 'preact/hooks';
import { cue } from '../cues';
import { useWheel } from './wheel';

export interface SliderProps {
  value: number;
  min: number;
  max: number;
  step: number;
  label: string;
  format?(value: number): string;
  onChange(value: number): void;
  /** Marks on the ruler, counted without the first one. */
  marks?: number;
  unless?: string | false | null;
}

export function Slider({ value, min, max, step, label, format = String, onChange, marks = 10, unless }: SliderProps) {
  const box = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const share = (value - min) / (max - min);

  const set = (to: number) => {
    // Counted in steps, so that 0.1 + 0.2 stays 0.3.
    const steps = Math.round((Math.min(max, Math.max(min, to)) - min) / step);
    const next = Number((min + steps * step).toFixed(6));
    if (next === value) return;
    if (unless) return cue('refuse', { where: box.current });
    onChange(next);
    cue('step', { value: (next - min) / (max - min), where: box.current });
  };
  const pull = (event: PointerEvent) => {
    const place = rail.current?.getBoundingClientRect();
    if (place) set(min + ((event.clientX - place.left) / place.width) * (max - min));
  };

  useWheel(box, (by) => set(value + by * step));

  return (
    <div
      ref={box}
      class="slider"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={format(value)}
      aria-disabled={unless ? true : undefined}
      data-hint={unless || undefined}
      style={{ '--share': share, '--marks': marks }}
      onKeyDown={(event) => {
        const by: Record<string, number | undefined> = {
          ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, PageUp: 5 * step, PageDown: -5 * step, Home: min - max, End: max - min,
        };
        const change = by[event.code];
        if (!change) return;
        event.preventDefault();
        set(value + change);
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        pull(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) pull(event);
      }}
    >
      <div ref={rail} class="slider-rail">
        <div class="slider-ink" />
        <div class="slider-marker" />
      </div>
      <output class="slider-value t-strong t-numbers">{format(value)}</output>
    </div>
  );
}
