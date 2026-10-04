'use client';

import { useQuery } from '@tanstack/react-query';
import { Hash, MessageSquare } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useDeferredValue, useState } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { RelativeTime } from '@/components/conversation';
import { Avatar } from '@/components/ui/avatar';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/misc';
import { chatApi, chatKeys } from '@/lib/api/chat';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { bodyPreview } from './logic/body';
import type { Message } from './logic/messages';
import { Snippet } from './snippet';

type Scope = 'channel' | 'all';

/** Link target of a message: thread replies open their thread with the reply highlighted. */
export function messageHref(
  slug: string,
  m: Pick<Message, 'id' | 'channelId' | 'threadRootId'>,
): string {
  return orgUrl(
    slug,
    orgRoutes.channel(
      m.channelId,
      m.threadRootId ? { threadId: m.threadRootId, messageId: m.id } : { messageId: m.id },
    ),
  );
}

export function SearchDialog({
  open,
  onOpenChange,
  channelId,
  channelLabel,
  resolveName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  channelId: string;
  channelLabel: string;
  resolveName: (id: string) => string | null;
}) {
  const t = useT();
  const router = useRouter();
  const { org } = useOrg();
  const orgId = org.organizationId;
  const [q, setQ] = useState('');
  const [scope, setScope] = useState<Scope>('channel');
  const query = useDeferredValue(q.trim());
  const enabled = open && query.length > 0;

  const inChannel = useQuery({
    queryKey: chatKeys.search(orgId, `channel:${channelId}`, query),
    enabled: enabled && scope === 'channel',
    queryFn: () => chatApi.searchChannel(orgId, channelId, query).then((r) => r.data),
    staleTime: 10_000,
  });
  const everywhere = useQuery({
    queryKey: chatKeys.search(orgId, 'all', query),
    enabled: enabled && scope === 'all',
    queryFn: () => chatApi.searchAll(orgId, query).then((r) => r.data),
    staleTime: 10_000,
  });

  const go = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  const loading =
    scope === 'channel'
      ? inChannel.isFetching && !inChannel.data
      : everywhere.isFetching && !everywhere.data;
  const count =
    scope === 'channel' ? (inChannel.data?.length ?? 0) : (everywhere.data?.length ?? 0);

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('chat.search.title')}
      className="sm:w-[min(640px,calc(100vw-2rem))]"
    >
      <div className="flex flex-col gap-3">
        <Input
          type="search"
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label={t('chat.search.title')}
          placeholder={t('chat.search.placeholder')}
        />
        <fieldset className="flex flex-wrap items-center gap-3 text-sm">
          <legend className="sr-only">{t('chat.search.scope')}</legend>
          {(['channel', 'all'] as const).map((s) => (
            <label key={s} className="inline-flex items-center gap-1.5">
              <input
                type="radio"
                name="chat-search-scope"
                checked={scope === s}
                onChange={() => setScope(s)}
                className="accent-[var(--accent)]"
              />
              {s === 'channel'
                ? `${t('chat.search.scopeChannel')} (${channelLabel})`
                : t('chat.search.scopeAll')}
            </label>
          ))}
        </fieldset>
        <p className="sr-only" aria-live="polite">
          {enabled && !loading ? t('chat.search.results', { count }) : ''}
        </p>
        {!enabled ? (
          <p className="py-4 text-center text-sm text-fg-muted">{t('chat.search.hint')}</p>
        ) : loading ? (
          <Skeleton className="h-32 w-full" />
        ) : count === 0 ? (
          <p className="py-4 text-center text-sm text-fg-muted">{t('chat.search.empty')}</p>
        ) : scope === 'channel' ? (
          <ul className="flex flex-col gap-1" aria-label={t('chat.search.title')}>
            {inChannel.data!.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => go(messageHref(org.slug, m))}
                  className="flex w-full items-start gap-2 rounded-md px-2 py-2 text-left hover:bg-surface-hover"
                >
                  <Avatar
                    name={m.author?.name ?? '?'}
                    src={m.author?.avatarUrl}
                    id={m.authorId ?? undefined}
                    size={24}
                    decorative
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2 text-sm">
                      <span className="font-medium">{m.author?.name ?? t('chat.unknownUser')}</span>
                      <RelativeTime value={m.createdAt} className="text-xs text-fg-subtle" />
                    </span>
                    <span className="block text-sm text-fg-muted">
                      {bodyPreview(m.body ?? '', resolveName, 200)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="flex flex-col gap-1" aria-label={t('chat.search.title')}>
            {everywhere.data!.map((hit) => {
              const meta = hit.meta as {
                channelId?: string;
                channelName?: string | null;
                authorName?: string | null;
                threadRootId?: string | null;
                createdAt?: string;
              };
              // Rebuilt from ids (never navigate to a server-provided string).
              const href = meta.channelId
                ? messageHref(org.slug, {
                    id: hit.id,
                    channelId: meta.channelId,
                    threadRootId: meta.threadRootId ?? null,
                  })
                : null;
              return (
                <li key={hit.id}>
                  <button
                    type="button"
                    disabled={!href}
                    onClick={() => href && go(href)}
                    className={cn(
                      'flex w-full items-start gap-2 rounded-md px-2 py-2 text-left hover:bg-surface-hover disabled:opacity-50',
                    )}
                  >
                    <span aria-hidden="true" className="mt-0.5 text-fg-muted">
                      {meta.channelName ? (
                        <Hash className="h-4 w-4" />
                      ) : (
                        <MessageSquare className="h-4 w-4" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline gap-2 text-sm">
                        <span className="font-medium">{meta.authorName ?? hit.title}</span>
                        {meta.channelName ? (
                          <span className="text-xs text-fg-muted">#{meta.channelName}</span>
                        ) : null}
                        {meta.createdAt ? (
                          <RelativeTime value={meta.createdAt} className="text-xs text-fg-subtle" />
                        ) : null}
                      </span>
                      <span className="block text-sm text-fg-muted">
                        <Snippet html={hit.snippet} fallback={hit.title} />
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Dialog>
  );
}
