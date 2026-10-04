'use client';

import { PanelLeft } from 'lucide-react';
import { Dialog as D } from 'radix-ui';
import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { IconButton } from '../ui/button';
import { DocsTree } from './doc-tree';

/** Docs area: the page tree beside the content on wide screens. */
export function DocsLayout({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex h-full min-h-0">
      <aside
        aria-label={t('docs.pages')}
        className="hidden w-64 shrink-0 border-r border-border bg-surface/40 lg:block"
      >
        <DocsTree />
      </aside>
      <div className="min-w-0 flex-1 overflow-y-auto">{children}</div>
    </div>
  );
}

/** Opens the page tree in a drawer on screens where it is not shown beside the content. */
export function DocsTreeButton() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <D.Trigger asChild>
        <IconButton label={t('docs.pages')} size="icon-sm" variant="ghost" className="lg:hidden">
          <PanelLeft className="h-4 w-4" />
        </IconButton>
      </D.Trigger>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-overlay lg:hidden" />
        <D.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r border-border bg-surface shadow-pop focus:outline-none lg:hidden"
        >
          <D.Title className="sr-only">{t('docs.pages')}</D.Title>
          <DocsTree onNavigate={() => setOpen(false)} />
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
