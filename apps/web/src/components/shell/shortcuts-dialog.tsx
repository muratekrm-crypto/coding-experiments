'use client';

import { Dialog } from '@/components/ui/dialog';
import { Kbd } from '@/components/ui/misc';
import { formatHotkey } from '@/lib/hooks/use-hotkeys';
import { useT } from '@/lib/i18n/provider';
import { PRIMARY_NAV } from './nav-config';

export interface ShortcutDoc {
  keys: string;
  description: string;
  group: string;
}

/** Global + navigation shortcuts; feature pages document theirs via `extra`. */
export function ShortcutsDialog({
  open,
  onOpenChange,
  extra = [],
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  extra?: ShortcutDoc[];
}) {
  const t = useT();
  const docs: ShortcutDoc[] = [
    { keys: 'mod+k', description: t('nav.commandPalette'), group: 'General' },
    { keys: '/', description: t('nav.search'), group: 'General' },
    { keys: '?', description: t('nav.shortcuts'), group: 'General' },
    { keys: 'c', description: t('nav.newIssue'), group: 'General' },
    ...PRIMARY_NAV.filter((n) => n.shortcut).map((n) => ({
      keys: n.shortcut!,
      description: t(n.labelKey),
      group: 'Navigation',
    })),
    { keys: 'j', description: 'Next item in a list', group: 'Lists' },
    { keys: 'k', description: 'Previous item in a list', group: 'Lists' },
    { keys: 'Enter', description: 'Open the focused item', group: 'Lists' },
    { keys: 'x', description: 'Select the focused item', group: 'Lists' },
    ...extra,
  ];
  const groups = [...new Set(docs.map((d) => d.group))];
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={t('nav.shortcuts')}>
      <div className="grid gap-6 sm:grid-cols-2">
        {groups.map((g) => (
          <section key={g} aria-labelledby={`sc-${g}`}>
            <h2
              id={`sc-${g}`}
              className="mb-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle"
            >
              {g}
            </h2>
            <dl className="flex flex-col gap-1.5">
              {docs
                .filter((d) => d.group === g)
                .map((d) => (
                  <div
                    key={d.keys + d.description}
                    className="flex items-center justify-between gap-4 text-sm"
                  >
                    <dt>{d.description}</dt>
                    <dd className="flex gap-1">
                      {formatHotkey(d.keys).map((k, i) => (
                        <Kbd key={i}>{k}</Kbd>
                      ))}
                    </dd>
                  </div>
                ))}
            </dl>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
