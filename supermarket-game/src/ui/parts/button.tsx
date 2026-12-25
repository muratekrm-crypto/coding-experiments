/** Buttons are coupons: what happens, what it costs, and on the stub the key that does the same. */
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { cue } from '../cues';
import { florins } from '../money';
import { useHotkey } from '../screens/hotkeys';
import { Icon, type IconName } from '../icons/icon';
import { dip, shake } from '../motion';
import { Key } from './key';

export interface ButtonProps {
  /** Says what happens: "Order for", "Sleep". Never "OK". */
  children: ComponentChildren;
  /** main: the one thing a page is for. plain: everything else. quiet: a word with a line under it, inside other things. */
  look?: 'main' | 'plain' | 'quiet';
  /** Cents, set large behind the words. */
  cost?: number;
  icon?: IconName;
  /** KeyboardEvent.code that presses it as long as its page is on top. */
  hotkey?: string;
  /** Why it is not possible now, in a few words. Any text switches the button off; it can still be reached and read. */
  unless?: string | false | null;
  /** At work: it waits, shows that, and takes no second press. */
  busy?: boolean;
  /** One line of explanation, 70 characters at most, while the pointer or the focus rests on it. */
  hint?: string;
  onPress(event: Event): void;
  /** Gets the focus when its page opens, or when it takes the place of what had it. */
  first?: boolean;
  class?: string;
}

export function Button({ children, look = 'plain', cost, icon, hotkey, unless, busy = false, hint, onPress, first, class: more = '' }: ButtonProps) {
  const element = useRef<HTMLButtonElement>(null);
  const press = (event: Event) => {
    if (busy) return;
    if (unless) {
      shake(element.current);
      cue('refuse', { where: element.current });
      return;
    }
    cue('press', { value: look === 'main' ? 1 : 0, where: element.current });
    onPress(event);
  };
  useLayoutEffect(() => {
    // It took the place of the thing that had the focus, on a page that is already open.
    if (first && document.activeElement === document.body) element.current?.focus({ preventScroll: true });
  }, [first]);
  useHotkey(hotkey, (event) => {
    dip(element.current);
    press(event);
  });
  // Main buttons have room for the reason; the others say it when one points at them.
  const reasonInside = look === 'main' && unless;
  return (
    <button
      ref={element}
      type="button"
      class={`button button-${look} ${more}`}
      aria-disabled={unless ? true : undefined}
      aria-busy={busy || undefined}
      data-hint={(!reasonInside && unless) || hint || undefined}
      data-first={first || undefined}
      onClick={press}
    >
      <span class="button-face">
        {icon && <Icon name={icon} />}
        <span class="button-words">
          <span class="button-label">
            {children}
            {cost !== undefined && <span class="button-cost t-price"> {florins(cost)}</span>}
          </span>
          {reasonInside && <span class="button-reason">{unless}</span>}
        </span>
        {hotkey && (
          <span class="button-stub" data-code={hotkey}>
            <Key code={hotkey} soft />
          </span>
        )}
      </span>
      {busy && <span class="button-busy" />}
    </button>
  );
}

export interface IconButtonProps {
  icon: IconName;
  /** What it does. Read out, and shown while one points at it. */
  label: string;
  unless?: string | false | null;
  /** For buttons that stay pressed. */
  pressed?: boolean;
  onPress(event: Event): void;
}

export function IconButton({ icon, label, unless, pressed, onPress }: IconButtonProps) {
  const element = useRef<HTMLButtonElement>(null);
  return (
    <button
      ref={element}
      type="button"
      class="icon-button"
      aria-label={label}
      aria-pressed={pressed}
      aria-disabled={unless ? true : undefined}
      data-hint={unless ? `${label}: ${unless}` : label}
      onClick={(event) => {
        cue(unless ? 'refuse' : 'press', { where: element.current });
        if (unless) shake(element.current);
        else onPress(event);
      }}
    >
      <Icon name={icon} />
    </button>
  );
}
