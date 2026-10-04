'use client';

import { useId } from 'react';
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
  const idPrefix = useId();
  const general = t('nav.shortcutGroups.general');
  const lists = t('nav.shortcutGroups.lists');
  const docs: ShortcutDoc[] = [
    { keys: 'mod+k', description: t('nav.commandPalette'), group: general },
    { keys: '/', description: t('nav.search'), group: general },
    { keys: '?', description: t('nav.shortcuts'), group: general },
    { keys: 'c', description: t('nav.newIssue'), group: general },
    ...PRIMARY_NAV.filter((n) => n.shortcut).map((n) => ({
      keys: n.shortcut!,
      description: t(n.labelKey),
      group: t('nav.shortcutGroups.navigation'),
    })),
    { keys: 'j', description: t('nav.listShortcuts.next'), group: lists },
    { keys: 'k', description: t('nav.listShortcuts.previous'), group: lists },
    { keys: 'Enter', description: t('nav.listShortcuts.open'), group: lists },
    { keys: 'x', description: t('nav.listShortcuts.select'), group: lists },
    ...extra,
  ];
  const groups = [...new Set(docs.map((d) => d.group))];
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={t('nav.shortcuts')}>
      <div className="grid gap-6 sm:grid-cols-2">
        {groups.map((g, gi) => (
          <section key={g} aria-labelledby={`${idPrefix}-${gi}`}>
            <h2
              id={`${idPrefix}-${gi}`}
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
