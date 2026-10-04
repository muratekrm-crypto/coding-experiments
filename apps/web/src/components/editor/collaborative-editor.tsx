'use client';

import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCaret from '@tiptap/extension-collaboration-caret';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { EditorContent, useEditor } from '@tiptap/react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import * as Y from 'yjs';
import { useMembers } from '@/lib/api/hooks/org';
import { cn } from '@/lib/cn';
import { NexusCollabProvider, type CollabStatus } from '@/lib/collab/provider';
import { useI18n } from '@/lib/i18n';
import { useOrgContext } from '@/lib/org-context';
import { useRealtime } from '@/lib/realtime/react';
import { Avatar } from '../ui/avatar';
import { useLatest } from './mention-suggestion';
import { baseExtensions, EditorToolbar } from './rich-text-editor';

/*
 * Real-time collaborative document editor: TipTap bound to a Yjs document that is
 * synced over the realtime socket (see lib/collab/provider). Shows who else is here,
 * their cursors and the sync state; viewers get a read-only editor.
 *
 * Mount it with `key={documentId}`: one Y.Doc belongs to one document for the
 * component's lifetime.
 */

// Caret/label colors: white label text on each is at least 5:1.
const CARET_COLORS = [
  '#b45309',
  '#047857',
  '#1d4ed8',
  '#be185d',
  '#6d28d9',
  '#b91c1c',
  '#0f766e',
  '#c2410c',
];
const FALLBACK_COLOR = '#4b5563';

export function caretColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 33 + id.charCodeAt(i)) | 0;
  return CARET_COLORS[Math.abs(h) % CARET_COLORS.length] as string;
}

/** Awareness state comes from other clients: only a plain hex color is accepted. */
export function safeCaretColor(color: unknown): string {
  return typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? color : FALLBACK_COLOR;
}

/**
 * Display name for a remote collaborator. The server verifies the user id in awareness
 * states, but the name is self-reported, so it is taken from the member list instead.
 */
function trustedName(
  names: ReadonlyMap<string, string>,
  user: { id?: unknown; name?: unknown },
): string {
  const id = typeof user.id === 'string' ? user.id : '';
  if (names.size === 0) return typeof user.name === 'string' ? user.name : '?';
  return names.get(id) ?? '?';
}

/** Holds the live provider so React can subscribe to it (created and destroyed in an effect). */
class ProviderSlot {
  private provider: NexusCollabProvider | null = null;
  private readonly listeners = new Set<() => void>();
  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  readonly get = () => this.provider;
  set(provider: NexusCollabProvider | null): void {
    this.provider = provider;
    for (const l of this.listeners) l();
  }
}

interface Collaborator {
  id: string;
  name: string;
  color: string;
}

function useCollaborators(
  provider: NexusCollabProvider | null,
  names: React.RefObject<ReadonlyMap<string, string>>,
): Collaborator[] {
  const [list, setList] = useState<Collaborator[]>([]);
  useEffect(() => {
    if (!provider) return;
    const update = () => {
      const seen = new Set<string>();
      const out: Collaborator[] = [];
      provider.awareness.getStates().forEach((state, clientId) => {
        const user = (state as { user?: { id?: unknown; name?: unknown; color?: unknown } }).user;
        if (typeof user?.id !== 'string' || clientId === provider.doc.clientID) return;
        if (seen.has(user.id)) return;
        seen.add(user.id);
        out.push({
          id: user.id,
          name: trustedName(names.current, user),
          color: safeCaretColor(user.color),
        });
      });
      setList(out);
    };
    update();
    provider.awareness.on('change', update);
    return () => provider.awareness.off('change', update);
  }, [provider, names]);
  return provider ? list : [];
}

const noopSubscribe = () => () => undefined;

export function CollaborativeEditor({
  documentId,
  editable,
  placeholder,
}: {
  documentId: string;
  editable: boolean;
  placeholder: string;
}) {
  const { t } = useI18n();
  const { me } = useOrgContext();
  const client = useRealtime();
  const members = useMembers();
  const mentions = useLatest(
    (members.data ?? []).map((m) => ({ id: m.userId, name: m.name, avatarUrl: m.avatarUrl })),
  );
  const memberNames = useLatest<ReadonlyMap<string, string>>(
    new Map((members.data ?? []).map((m) => [m.userId, m.name])),
  );
  const [ydoc] = useState(() => new Y.Doc());
  const [slot] = useState(() => new ProviderSlot());
  const editableRef = useLatest(editable);

  useEffect(() => {
    if (!client) return;
    const provider = new NexusCollabProvider(ydoc, client, documentId, editableRef.current);
    slot.set(provider);
    return () => {
      slot.set(null);
      provider.destroy();
    };
  }, [client, ydoc, documentId, slot, editableRef]);
  const provider = useSyncExternalStore(slot.subscribe, slot.get, () => null);

  useEffect(() => {
    provider?.setWritable(editable);
  }, [provider, editable]);

  const status = useSyncExternalStore<CollabStatus>(
    provider ? (cb) => provider.onStatus(cb) : noopSubscribe,
    () => provider?.getStatus() ?? 'connecting',
    () => 'connecting',
  );
  const collaborators = useCollaborators(provider, memberNames);

  const editor = useEditor(
    {
      immediatelyRender: false,
      editable,
      extensions: [
        ...baseExtensions({
          placeholder,
          mentions: () => mentions.current,
          emptyMentions: t('common.empty'),
          history: false,
        }),
        Table.configure({ resizable: false }),
        TableRow,
        TableHeader,
        TableCell,
        Collaboration.configure({ document: ydoc, field: 'default' }),
        ...(provider
          ? [
              CollaborationCaret.configure({
                provider,
                user: { id: me.id, name: me.name, color: caretColor(me.id) },
                // Built with textContent and a CSS variable: remote awareness values never
                // reach a style attribute or markup.
                render: (user: { id?: unknown; name?: unknown; color?: unknown }) => {
                  const caret = document.createElement('span');
                  caret.className = 'collaboration-carets__caret';
                  caret.style.setProperty('--caret', safeCaretColor(user.color));
                  const label = document.createElement('div');
                  label.className = 'collaboration-carets__label';
                  label.textContent = trustedName(memberNames.current, user);
                  caret.append(label);
                  return caret;
                },
              }),
            ]
          : []),
      ],
      editorProps: {
        attributes: {
          class: 'prose-nexus min-h-[40vh] text-[15px] outline-none',
          role: 'textbox',
          'aria-multiline': 'true',
          'aria-label': t('docs.content'),
          ...(editable ? {} : { 'aria-readonly': 'true' }),
        },
      },
    },
    [ydoc, provider],
  );

  useEffect(() => {
    if (editor && editor.isEditable !== editable) editor.setEditable(editable, false);
  }, [editor, editable]);

  const statusLabel =
    status === 'synced'
      ? t('docs.synced')
      : status === 'offline'
        ? t('docs.offlineShort')
        : status === 'denied'
          ? t('common.forbidden')
          : t('docs.syncing');

  return (
    <div className="flex flex-col gap-2">
      <div className="sticky top-12 z-10 -mx-2 flex flex-wrap items-center gap-2 bg-canvas/95 px-2 py-1 backdrop-blur">
        {editable ? (
          <EditorToolbar editor={editor} />
        ) : (
          <span className="text-xs text-subtle">{t('docs.readOnly')}</span>
        )}
        <div className="ml-auto flex items-center gap-3">
          {collaborators.length > 0 ? (
            <ul
              className="flex -space-x-1"
              aria-label={t('docs.collaborators', { count: collaborators.length })}
            >
              {collaborators.slice(0, 5).map((c) => (
                <li
                  key={c.id}
                  className="rounded-full ring-2"
                  style={{ ['--tw-ring-color' as string]: c.color }}
                  title={c.name}
                >
                  <Avatar user={{ id: c.id, name: c.name }} size="xs" />
                </li>
              ))}
              {collaborators.length > 5 ? (
                <li className="ml-2 self-center text-xs text-subtle">
                  +{collaborators.length - 5}
                </li>
              ) : null}
            </ul>
          ) : null}
          <span
            role="status"
            className={cn(
              'flex items-center gap-1.5 text-xs',
              status === 'offline' || status === 'denied' ? 'text-warning' : 'text-subtle',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                status === 'synced'
                  ? 'bg-success'
                  : status === 'offline' || status === 'denied'
                    ? 'bg-warning'
                    : 'bg-border-strong',
              )}
            />
            {statusLabel}
          </span>
        </div>
      </div>
      {status === 'offline' && editable ? (
        <p className="rounded-md bg-warning-soft px-3 py-1.5 text-xs text-warning">
          {t('docs.offline')}
        </p>
      ) : null}
      <EditorContent editor={editor} />
    </div>
  );
}
