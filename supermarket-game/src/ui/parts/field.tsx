/** Lines to write on. */
import { useRef } from 'preact/hooks';
import { cue } from '../cues';
import { Icon } from '../icons/icon';
import { shake } from '../motion';

export interface TextFieldProps {
  label: string;
  value: string;
  onChange(value: string): void;
  /** Stands there while it is empty: an example, not an instruction. */
  example?: string;
  /** Most letters. Another one is refused. */
  max?: number;
  /** What is wrong, in words. */
  wrong?: string | null;
  /** Enter was pressed. */
  onDone?(): void;
  first?: boolean;
  /** The label is only read out. */
  bare?: boolean;
}

export function TextField({ label, value, onChange, example, max, wrong, onDone, first, bare }: TextFieldProps) {
  const line = useRef<HTMLInputElement>(null);
  return (
    <label class="field">
      <span class={bare ? 'only-heard' : 'field-label t-small'}>{label}</span>
      <input
        ref={line}
        class="field-line"
        type="text"
        autocomplete="off"
        spellcheck={false}
        value={value}
        placeholder={example}
        aria-invalid={wrong ? true : undefined}
        data-first={first || undefined}
        onInput={(event) => {
          const { value: text } = event.currentTarget;
          if (max !== undefined && text.length > max) {
            event.currentTarget.value = value;
            cue('refuse', { where: line.current });
            shake(line.current);
            return;
          }
          cue('type', { where: line.current });
          onChange(text);
        }}
        onKeyDown={(event) => {
          if (event.code !== 'Enter' || !onDone) return;
          event.preventDefault();
          onDone();
        }}
      />
      {(wrong || max !== undefined) && (
        <span class="field-below t-small">
          <span class="field-wrong">{wrong}</span>
          {max !== undefined && <span class="t-soft t-numbers">{max - value.length} left</span>}
        </span>
      )}
    </label>
  );
}

export interface SearchFieldProps {
  label: string;
  value: string;
  onChange(value: string): void;
}

/** Finds while one types. Escape first empties it, then leaves the page. */
export function SearchField({ label, value, onChange }: SearchFieldProps) {
  const line = useRef<HTMLInputElement>(null);
  const clear = () => {
    cue('type', { where: line.current });
    onChange('');
    line.current?.focus();
  };
  return (
    <div class="search">
      <Icon name="search" size={1.125} />
      <input
        ref={line}
        class="field-line"
        type="text"
        role="searchbox"
        autocomplete="off"
        spellcheck={false}
        aria-label={label}
        placeholder={label}
        value={value}
        onInput={(event) => {
          cue('type', { where: line.current });
          onChange(event.currentTarget.value);
        }}
        onKeyDown={(event) => {
          if (event.code !== 'Escape' || !value) return;
          event.preventDefault();
          clear();
        }}
      />
      {value && (
        <button type="button" class="search-clear" aria-label="Empty the field" onClick={clear}>
          <Icon name="cross" size={1} />
        </button>
      )}
    </div>
  );
}
