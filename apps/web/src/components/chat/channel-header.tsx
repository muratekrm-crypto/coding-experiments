'use client';

import { Hash, Info, Lock, Pin, Search, Users } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { PresenceDot, RelativeTime } from '@/components/conversation';
import { PageHeader } from '@/components/shell/page-header';
import { Avatar } from '@/components/ui/avatar';
import { Button, IconButton } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger, Skeleton } from '@/components/ui/misc';
import { usePins } from '@/lib/api/chat';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { bodyPreview } from './logic/body';
import { channelDisplayName, isDirect, otherParticipants, type Channel } from './logic/channels';
import { messageHref } from './search-dialog';
import { usePresence } from './stores';
import type { DetailsTab } from './channel-details-dialog';

function PinsPopover({
  channel,
  resolveName,
}: {
  channel: Channel;
  resolveName: (id: string) => string | null;
}) {
  const t = useT();
  const { org } = useOrg();
  const [open, setOpen] = useState(false);
  const pins = usePins(channel.id, open);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <IconButton label={t('chat.pins.title')} icon={<Pin className="h-4 w-4" />} />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-2rem))]">
        <h2 className="px-1 pb-2 text-sm font-semibold">{t('chat.pins.title')}</h2>
        {pins.isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : !pins.data?.length ? (
          <p className="px-1 py-3 text-sm text-fg-muted">{t('chat.pins.empty')}</p>
        ) : (
          <ul className="flex max-h-80 flex-col gap-1 overflow-y-auto">
            {pins.data.map((m) => (
              <li key={m.id} className="rounded-md border border-border p-2">
                <div className="flex items-baseline gap-2 text-xs">
                  <span className="font-medium">{m.author?.name ?? t('chat.unknownUser')}</span>
                  <RelativeTime value={m.createdAt} className="text-fg-subtle" />
                </div>
                <p className="line-clamp-3 text-sm text-fg-muted">
                  {bodyPreview(m.body ?? '', resolveName, 280)}
                </p>
                <Link
                  href={messageHref(org.slug, m)}
                  onClick={() => setOpen(false)}
                  className="text-xs font-medium text-accent hover:underline"
                >
                  {t('chat.pins.jump')}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}

function DmPresence({ userId }: { userId: string }) {
  const t = useT();
  const { org } = useOrg();
  const status = usePresence(org.organizationId, userId);
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-fg-muted">
      <span className="relative inline-flex h-2.5 w-2.5">
        <PresenceDot status={status} className="bottom-0 right-0" />
      </span>
      <span aria-hidden="true">{t(`chat.presence.${status}`)}</span>
    </span>
  );
}

export function ChannelHeader({
  channel,
  myUserId,
  resolveName,
  onOpenDetails,
  onOpenSearch,
}: {
  channel: Channel;
  myUserId: string;
  resolveName: (id: string) => string | null;
  onOpenDetails: (tab: DetailsTab) => void;
  onOpenSearch: () => void;
}) {
  const t = useT();
  const direct = isDirect(channel);
  const name = channelDisplayName(channel, myUserId, t('chat.you'));
  const others = otherParticipants(channel, myUserId);
  const partner = channel.type === 'dm' ? others[0] : undefined;
  const icon = direct ? (
    partner ? (
      <Avatar name={partner.name} src={partner.avatarUrl} id={partner.id} size={22} decorative />
    ) : (
      <Users className="h-4 w-4" />
    )
  ) : channel.type === 'private' ? (
    <Lock className="h-4 w-4" />
  ) : (
    <Hash className="h-4 w-4" />
  );

  return (
    <PageHeader
      title={
        <>
          {channel.type === 'private' ? (
            <span className="sr-only">{t('chat.private')}: </span>
          ) : null}
          {name}
        </>
      }
      icon={icon}
      className="flex-nowrap gap-2 px-3 sm:px-4"
      actions={
        <>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onOpenDetails('members')}
            aria-label={t('chat.header.members', { count: channel.memberCount })}
            leftIcon={<Users className="h-4 w-4" aria-hidden="true" />}
          >
            <span aria-hidden="true">{channel.memberCount}</span>
          </Button>
          <PinsPopover channel={channel} resolveName={resolveName} />
          <IconButton
            label={t('chat.header.search')}
            onClick={onOpenSearch}
            icon={<Search className="h-4 w-4" />}
          />
          <IconButton
            label={direct ? t('chat.header.conversationDetails') : t('chat.header.details')}
            onClick={() => onOpenDetails('about')}
            icon={<Info className="h-4 w-4" />}
          />
        </>
      }
    >
      <div className="hidden min-w-0 flex-1 items-center gap-2 sm:flex">
        {partner ? <DmPresence userId={partner.id} /> : null}
        {channel.archivedAt ? (
          <span className="rounded border border-border px-1.5 text-xs text-fg-muted">
            {t('chat.archived')}
          </span>
        ) : null}
        {channel.topic ? (
          <button
            type="button"
            onClick={() => onOpenDetails('about')}
            className="min-w-0 truncate text-left text-sm text-fg-muted hover:text-fg"
            title={channel.topic}
          >
            {channel.topic}
          </button>
        ) : null}
      </div>
    </PageHeader>
  );
}
