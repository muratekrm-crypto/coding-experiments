/** Yes or no, and one of a few: a little sign that is turned over, and boxes that are ticked with a pen. */
import { useRef } from 'preact/hooks';
import { cue } from '../cues';
import { play } from '../motion';
import { TIMES } from '../tokens';
import { moveFocus } from './roving';

export interface ToggleProps {
  on: boolean;
  label: string;
  onChange(on: boolean): void;
  /** What the two sides of the sign say. */
  words?: [off: string, on: string];
  unless?: string | false | null;
}

export function Toggle({ on, label, onChange, words = ['Off', 'On'], unless }: ToggleProps) {
  const sign = useRef<HTMLSpanElement>(null);
  return (
    <button
      type="button"
      class="toggle"
      role="switch"
      aria-checked={on}
      aria-label={label}
      aria-disabled={unless ? true : undefined}
      data-hint={unless || undefined}
      onClick={() => {
        if (unless) return cue('refuse', { where: sign.current });
        cue('flip', { value: on ? 0 : 1, where: sign.current });
        play(sign.current, [{ rotate: `x ${on ? -90 : 90}deg` }, { rotate: 'x 0deg' }], TIMES.slide);
        onChange(!on);
      }}
    >
      <span ref={sign} class="toggle-sign">
        {/* Both words lie on each other, so that the sign has one width. */}
        {words.map((word, side) => (
          <span key={word} aria-hidden="true" data-seen={(side === 1) === on || undefined}>
            {word}
          </span>
        ))}
      </span>
    </button>
  );
}

export interface ChoiceProps<Id extends string> {
  options: readonly { id: Id; name: string; detail?: string }[];
  now: Id;
  label: string;
  onChoose(id: Id): void;
  /** Below each other instead of side by side. */
  down?: boolean;
}

export function Choice<Id extends string>({ options, now, label, onChoose, down = false }: ChoiceProps<Id>) {
  const group = useRef<HTMLDivElement>(null);
  const choose = (id: Id, element: Element | null) => {
    if (id === now) return;
    cue('flip', { value: 1, where: element });
    onChoose(id);
  };
  return (
    <div
      ref={group}
      class="choice"
      role="radiogroup"
      aria-label={label}
      data-down={down || undefined}
      onKeyDown={(event) => {
        const next = moveFocus(event, group.current, '[role=radio]', { across: true, down: true });
        const id = next?.dataset['id'] as Id | undefined;
        if (id) choose(id, next);
      }}
    >
      {options.map(({ id, name, detail }) => (
        <button
          key={id}
          type="button"
          class="choice-option"
          role="radio"
          data-id={id}
          aria-checked={id === now}
          tabIndex={id === now ? 0 : -1}
          onClick={(event) => choose(id, event.currentTarget)}
        >
          <svg class="choice-box" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M3 5h12v12H3Z" class="choice-frame" />
            {id === now && <path d="M5 9.5c1.4 1.5 2.6 3.2 3.4 5C10 9.5 13.2 5 18.2 1.6" class="choice-tick" pathLength="1" />}
          </svg>
          <span>
            {name}
            {detail && <span class="t-small t-soft choice-detail">{detail}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}
