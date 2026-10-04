'use client';

import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/misc';
import { useT } from '@/lib/i18n/provider';

export const ICON_CHOICES = [
  '📄',
  '📝',
  '📚',
  '📌',
  '📎',
  '📊',
  '📈',
  '🗂️',
  '🗃️',
  '📁',
  '✅',
  '🧭',
  '🎯',
  '🚀',
  '💡',
  '🔥',
  '⭐',
  '❤️',
  '🧪',
  '🛠️',
  '⚙️',
  '🔒',
  '🌍',
  '🏠',
  '👥',
  '🗓️',
  '⏱️',
  '💬',
  '📣',
  '🎨',
  '🧩',
  '📦',
  '🐞',
  '🔍',
  '🏁',
  '📐',
  '🧠',
  '💼',
  '🌱',
  '🎉',
];

/** Emoji icon picker (popover grid of buttons; arrow keys move between them). */
export function IconPicker({
  value,
  onChange,
  trigger,
  label,
}: {
  value: string | null;
  onChange: (icon: string | null) => void;
  trigger: ReactNode;
  label: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const pick = (icon: string | null) => {
    onChange(icon);
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent className="w-72">
        <div
          role="group"
          aria-label={label}
          className="grid grid-cols-8 gap-1"
          onKeyDown={(e) => {
            const buttons = Array.from(
              e.currentTarget.querySelectorAll<HTMLButtonElement>('button[data-icon]'),
            );
            const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
            if (i < 0) return;
            const step =
              e.key === 'ArrowRight'
                ? 1
                : e.key === 'ArrowLeft'
                  ? -1
                  : e.key === 'ArrowDown'
                    ? 8
                    : e.key === 'ArrowUp'
                      ? -8
                      : 0;
            if (!step) return;
            e.preventDefault();
            buttons[Math.min(buttons.length - 1, Math.max(0, i + step))]?.focus();
          }}
        >
          {ICON_CHOICES.map((icon) => (
            <button
              key={icon}
              type="button"
              data-icon
              aria-label={icon}
              aria-pressed={value === icon}
              onClick={() => pick(icon)}
              className="flex h-8 w-8 items-center justify-center rounded-md text-lg hover:bg-surface-hover aria-pressed:bg-accent-soft"
            >
              {icon}
            </button>
          ))}
        </div>
        {value ? (
          <Button size="sm" variant="ghost" className="mt-2 w-full" onClick={() => pick(null)}>
            {t('docs.icon.remove')}
          </Button>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
