'use client';

import { formatHotkey } from '@/lib/hotkeys';
import { useT, type MessageKey } from '@/lib/i18n';
import { setUi, useUi } from '@/lib/ui-store';
import { Dialog, DialogContent } from '../ui/dialog';
import { Kbd } from '../ui/misc';

const GROUPS: { title: MessageKey; items: [MessageKey, string][] }[] = [
  {
    title: 'shortcuts.general',
    items: [
      ['shortcuts.commandMenu', 'mod+k'],
      ['shortcuts.search', '/'],
      ['shortcuts.createIssue', 'c'],
      ['shortcuts.toggleTheme', 'mod+shift+l'],
      ['shortcuts.showShortcuts', '?'],
    ],
  },
  {
    title: 'shortcuts.navigation',
    items: [
      ['shortcuts.goInbox', 'g i'],
      ['shortcuts.goMyIssues', 'g m'],
      ['shortcuts.goProjects', 'g p'],
      ['shortcuts.goDocs', 'g d'],
      ['shortcuts.goChat', 'g c'],
      ['shortcuts.goSettings', 'g s'],
    ],
  },
  {
    title: 'shortcuts.issueActions',
    items: [
      ['shortcuts.navigateList', 'j k'],
      ['shortcuts.openSelected', 'enter'],
      ['shortcuts.selectItem', 'x'],
      ['shortcuts.assignToMe', 'i'],
      ['shortcuts.setStatus', 's'],
      ['shortcuts.setPriority', 'p'],
    ],
  },
];

export function ShortcutsDialog() {
  const t = useT();
  const open = useUi((s) => s.shortcutsOpen);
  return (
    <Dialog open={open} onOpenChange={(o) => setUi({ shortcutsOpen: o })}>
      <DialogContent title={t('shortcuts.title')}>
        <div className="grid gap-6 sm:grid-cols-2">
          {GROUPS.map((g) => (
            <section key={g.title}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-subtle">
                {t(g.title)}
              </h3>
              <dl className="flex flex-col gap-1.5">
                {g.items.map(([label, keys]) => (
                  <div key={label} className="flex items-center justify-between gap-4 text-sm">
                    <dt className="text-muted">{t(label)}</dt>
                    <dd className="flex gap-1">
                      {keys.split(' ').map((k) => (
                        <Kbd key={k}>{formatHotkey(k)}</Kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
