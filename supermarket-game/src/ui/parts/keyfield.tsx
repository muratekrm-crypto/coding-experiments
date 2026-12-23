/** Shows which key does something, and takes another one. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { cue } from '../cues';
import { MOUSE } from '../keys';
import { Key } from './key';

export interface KeyFieldProps {
  /** What the key does: "Crouch". */
  action: string;
  code: string | null;
  onChange(code: string | null): void;
  /** Takes mouse buttons too. */
  mouse?: boolean;
  /** "Also used for: Build" */
  clash?: string | null;
}

/** Keys the browser or our pages need for themselves. */
const TAKEN = new Set(['Escape', 'F5', 'F11', 'F12', 'MetaLeft', 'MetaRight', 'ContextMenu', 'PrintScreen']);

const stop = (event: Event) => {
  event.preventDefault();
  event.stopImmediatePropagation();
};

export function KeyField({ action, code, onChange, mouse = false, clash }: KeyFieldProps) {
  const [waits, setWaits] = useState(false);
  const change = useRef(onChange);
  change.current = onChange;

  useEffect(() => {
    if (!waits) return;
    const take = (next: string | null) => {
      cue('flip', { value: 1 });
      setWaits(false);
      change.current(next);
    };
    const press = (event: KeyboardEvent) => {
      stop(event);
      if (event.code === 'Escape') setWaits(false);
      else if (event.code === 'Backspace' || event.code === 'Delete') take(null);
      else if (TAKEN.has(event.code) || !event.code) cue('refuse');
      else take(event.code);
    };
    const click = (event: PointerEvent) => {
      stop(event);
      const button = mouse ? MOUSE[event.button] : undefined;
      if (button) take(button);
      else setWaits(false);
      // The click and the menu that belong to this press mean nothing more.
      const rest = new AbortController();
      for (const type of ['click', 'auxclick', 'contextmenu']) window.addEventListener(type, stop, { capture: true, signal: rest.signal });
      setTimeout(() => rest.abort(), 250);
    };
    window.addEventListener('keydown', press, true);
    window.addEventListener('pointerdown', click, true);
    return () => {
      window.removeEventListener('keydown', press, true);
      window.removeEventListener('pointerdown', click, true);
    };
  }, [waits, mouse]);

  return (
    <button
      type="button"
      class="key-field"
      data-waits={waits || undefined}
      aria-label={code ? undefined : `${action}: no key`}
      onBlur={() => setWaits(false)}
      onClick={(event) => {
        cue('press', { where: event.currentTarget });
        setWaits(true);
      }}
    >
      <span class="only-heard">{action}</span>
      {clash && !waits && <span class="field-wrong t-small">{clash}</span>}
      {waits ? <span class="key-waits">Press a key</span> : code ? <Key code={code} /> : <span class="t-soft">none</span>}
    </button>
  );
}
