'use client';

import { CloudOff, Loader2 } from 'lucide-react';
import { useMemo, useSyncExternalStore } from 'react';
import * as Y from 'yjs';
import type { RichTextDoc } from '@nexus/shared';
import { RichTextEditor, RichTextView, type CollaborationConfig } from '@/components/editor';
import { useT } from '@/lib/i18n/provider';
import type { Collaboration, ProviderSnapshot } from '@/lib/realtime/yjs-provider';
import { cn } from '@/lib/utils/cn';

/**
 * The page body. Until the first sync the server-rendered projection (REST `content`) is shown
 * read-only so the page paints immediately (and stays readable when the socket cannot connect);
 * after that the collaborative editor (Yjs document + provider, field 'default') takes over and
 * stays mounted through reconnects.
 */
export function CollabBody({
  collab,
  state,
  initialContent,
  canEdit,
  orgId,
  user,
}: {
  collab: Collaboration | null;
  state: ProviderSnapshot;
  initialContent: RichTextDoc;
  canEdit: boolean;
  orgId: string;
  user: { name: string; color: string };
}) {
  const t = useT();
  const { name, color } = user;
  const collaboration = useMemo<CollaborationConfig | null>(
    () =>
      collab
        ? {
            document: collab.doc,
            field: 'default',
            provider: collab.provider,
            user: { name, color },
          }
        : null,
    [collab, name, color],
  );

  if (!collab || !collaboration || !state.hasSynced) {
    return (
      <div aria-busy={state.status !== 'offline'} className="relative">
        <p className="mb-3 flex items-center gap-2 text-xs text-fg-subtle">
          {state.status === 'offline' ? (
            <>
              <CloudOff aria-hidden="true" className="h-3.5 w-3.5" />
              {t('docs.save.offlineReadOnly')}
            </>
          ) : (
            <>
              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
              {t('docs.save.connecting')}
            </>
          )}
        </p>
        <RichTextView doc={initialContent} className="nx-prose min-h-[40vh] opacity-80" />
      </div>
    );
  }
  return (
    <RichTextEditor
      key={collab.doc.guid}
      variant="full"
      orgId={orgId}
      collaboration={collaboration}
      editable={canEdit}
      ariaLabel={t('docs.page.bodyLabel')}
      placeholder={canEdit ? t('docs.page.bodyPlaceholder') : ' '}
      contentClassName={cn('min-h-[40vh] pb-24', !canEdit && 'cursor-default')}
    />
  );
}

export interface Heading {
  level: number;
  text: string;
}

function textOf(node: Y.XmlElement | Y.XmlText | Y.XmlHook): string {
  if (node instanceof Y.XmlText) {
    return (node.toDelta() as Array<{ insert?: unknown }>)
      .map((d) => (typeof d.insert === 'string' ? d.insert : ''))
      .join('');
  }
  if (node instanceof Y.XmlElement) return node.toArray().map(textOf).join('');
  return '';
}

/** Top-level headings of the shared document (live). */
class HeadingStore {
  list: Heading[] = [];
  constructor(private readonly fragment: Y.XmlFragment) {
    this.list = this.compute();
  }
  subscribe = (fn: () => void) => {
    const onChange = () => {
      const next = this.compute();
      if (JSON.stringify(next) !== JSON.stringify(this.list)) {
        this.list = next;
        fn();
      }
    };
    this.fragment.observeDeep(onChange);
    return () => this.fragment.unobserveDeep(onChange);
  };
  getSnapshot = () => this.list;
  private compute(): Heading[] {
    return this.fragment
      .toArray()
      .filter((n): n is Y.XmlElement => n instanceof Y.XmlElement && n.nodeName === 'heading')
      .map((n) => ({ level: Number(n.getAttribute('level') ?? 1), text: textOf(n).trim() }))
      .filter((h) => h.text !== '');
  }
}

const headingStores = new WeakMap<Y.Doc, HeadingStore>();
function headingStoreFor(doc: Y.Doc) {
  let s = headingStores.get(doc);
  if (!s) {
    s = new HeadingStore(doc.getXmlFragment('default'));
    headingStores.set(doc, s);
  }
  return s;
}
const NO_HEADINGS: Heading[] = [];
const noop = () => () => undefined;

export function useHeadings(doc: Y.Doc | null): Heading[] {
  const store = useMemo(() => (doc ? headingStoreFor(doc) : null), [doc]);
  return useSyncExternalStore(
    store ? store.subscribe : noop,
    store ? store.getSnapshot : () => NO_HEADINGS,
    () => NO_HEADINGS,
  );
}

/** Table of contents from the page's headings; activating an entry scrolls to it. */
export function TableOfContents({ doc }: { doc: Y.Doc | null }) {
  const t = useT();
  const headings = useHeadings(doc);
  if (headings.length < 2) return null;
  const go = (index: number) => {
    const el = document
      .querySelectorAll<HTMLElement>(
        '.nx-editor .ProseMirror > h1, .nx-editor .ProseMirror > h2, .nx-editor .ProseMirror > h3',
      )
      .item(index);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };
  return (
    <nav aria-label={t('docs.toc.label')} className="text-sm">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle">
        {t('docs.toc.title')}
      </p>
      <ul className="flex flex-col gap-0.5">
        {headings.map((h, i) => (
          <li key={`${i}-${h.text}`} style={{ paddingLeft: (Math.min(3, h.level) - 1) * 12 }}>
            <button
              type="button"
              onClick={() => go(i)}
              className="w-full truncate rounded px-1.5 py-1 text-left text-fg-muted hover:bg-surface-hover hover:text-fg"
            >
              {h.text}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
