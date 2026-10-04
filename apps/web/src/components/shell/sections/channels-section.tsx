'use client';

import { useQueryClient } from '@tanstack/react-query';
import { BellOff, CheckCheck, Compass, Hash, Lock, Plus, SquarePen, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId, useState } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import {
  ChannelBrowserDialog,
  CreateChannelDialog,
  NewDirectMessageDialog,
} from '@/components/chat/channel-dialogs';
import { ChatRealtime } from '@/components/chat/chat-realtime';
import {
  channelDisplayName,
  formatCount,
  markChannelRead,
  otherParticipants,
  partitionChannels,
  type Channel,
} from '@/components/chat/logic/channels';
import { usePresence } from '@/components/chat/stores';
import { PresenceDot } from '@/components/conversation';
import { Avatar } from '@/components/ui/avatar';
import { IconButton } from '@/components/ui/button';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/menu';
import { toast } from '@/components/ui/toast';
import { chatApi, chatKeys, useMyChannels } from '@/lib/api/chat';
import { useAuth } from '@/lib/auth/auth-provider';
import { useRegisterCommands } from '@/lib/hooks/use-commands';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';

type DialogKind = 'browse' | 'create' | 'dm' | null;

function ChannelIcon({ channel, myUserId }: { channel: Channel; myUserId: string }) {
  const { org } = useOrg();
  const partner = channel.type === 'dm' ? otherParticipants(channel, myUserId)[0] : undefined;
  const presence = usePresence(org.organizationId, partner?.id);
  if (channel.type === 'dm') {
    return (
      <span className="relative inline-flex shrink-0">
        <Avatar
          name={partner?.name ?? '?'}
          src={partner?.avatarUrl}
          id={partner?.id}
          size={18}
          decorative
        />
        {partner ? <PresenceDot status={presence} /> : null}
      </span>
    );
  }
  const Icon = channel.type === 'group_dm' ? Users : channel.type === 'private' ? Lock : Hash;
  return <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />;
}

function ChannelLink({
  channel,
  myUserId,
  active,
}: {
  channel: Channel;
  myUserId: string;
  active: boolean;
}) {
  const t = useT();
  const { org } = useOrg();
  const muted = channel.membership?.muted ?? false;
  const unread = channel.unreadCount > 0;
  const emphasize = unread && (!muted || channel.mentionCount > 0);
  const direct = channel.type === 'dm' || channel.type === 'group_dm';
  // DMs count every unread message as "for you"; channels badge mentions only.
  const badge = direct ? channel.unreadCount : channel.mentionCount;
  const name = channelDisplayName(channel, myUserId, t('chat.you'));
  return (
    <li>
      <Link
        href={orgUrl(org.slug, orgRoutes.channel(channel.id))}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'flex items-center gap-2 rounded-md px-2 py-1 text-sm',
          active
            ? 'bg-surface-hover text-fg'
            : 'text-fg-muted hover:bg-surface-hover hover:text-fg',
          emphasize && 'font-semibold text-fg',
          muted && !emphasize && 'opacity-70',
        )}
      >
        <ChannelIcon channel={channel} myUserId={myUserId} />
        <span className="min-w-0 flex-1 truncate">
          {channel.type === 'private' ? (
            <span className="sr-only">{t('chat.private')}: </span>
          ) : null}
          {name}
        </span>
        {muted ? (
          <>
            <BellOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sr-only">{t('chat.muted')}</span>
          </>
        ) : null}
        {unread ? (
          <span className="sr-only">
            , {t('chat.sidebar.unread', { count: channel.unreadCount })}
          </span>
        ) : null}
        {channel.mentionCount > 0 ? (
          <span className="sr-only">
            , {t('chat.sidebar.mentions', { count: channel.mentionCount })}
          </span>
        ) : null}
        {badge > 0 ? (
          <span
            aria-hidden="true"
            className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-semibold leading-5 text-accent-fg"
          >
            {formatCount(badge)}
          </span>
        ) : null}
      </Link>
    </li>
  );
}

function SectionHeading({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between pl-2 pr-0.5">
      <h2 id={id} className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">
        {title}
      </h2>
      {children}
    </div>
  );
}

/** Sidebar: joined channels and conversations with unread / mention badges, plus "+" actions. */
export function ChannelsSection() {
  const t = useT();
  const qc = useQueryClient();
  const pathname = usePathname();
  const { org, can } = useOrg();
  const { user } = useAuth();
  const channels = useMyChannels();
  const [dialog, setDialog] = useState<DialogKind>(null);
  const headingId = useId();
  const myUserId = user?.id ?? '';
  const { channels: named, directs } = partitionChannels(channels.data ?? [], myUserId);
  const canCreate =
    can('create', { kind: 'channelCollection', channelType: 'public' }) ||
    can('create', { kind: 'channelCollection', channelType: 'private' });
  const canDm = can('create', { kind: 'channelCollection', channelType: 'dm' });
  const hasUnread = (channels.data ?? []).some((c) => c.unreadCount > 0);

  useRegisterCommands([
    {
      id: 'chat:browse',
      title: t('chat.sidebar.browse'),
      group: t('chat.title'),
      run: () => setDialog('browse'),
    },
    ...(canCreate
      ? [
          {
            id: 'chat:create',
            title: t('chat.sidebar.create'),
            group: t('chat.title'),
            run: () => setDialog('create'),
          },
        ]
      : []),
    ...(canDm
      ? [
          {
            id: 'chat:dm',
            title: t('chat.sidebar.newMessage'),
            group: t('chat.title'),
            run: () => setDialog('dm'),
          },
        ]
      : []),
  ]);

  const markAllRead = async () => {
    try {
      const res = await chatApi.markAllRead(org.organizationId);
      qc.setQueryData<Channel[]>(chatKeys.channels(org.organizationId), (list) =>
        list?.map((c) => (res.channelIds.includes(c.id) ? markChannelRead(c) : c)),
      );
    } catch {
      toast.error(t('chat.actions.failed'));
    }
  };

  const activeId = pathname?.match(/\/chat\/([^/?#]+)/)?.[1] ?? null;
  const chanHeading = `${headingId}-channels`;
  const dmHeading = `${headingId}-dms`;

  return (
    <>
      {user ? <ChatRealtime myUserId={user.id} /> : null}
      <div role="group" aria-labelledby={chanHeading} className="flex flex-col gap-0.5">
        <SectionHeading id={chanHeading} title={t('chat.channels')}>
          <Menu>
            <MenuTrigger asChild>
              <IconButton
                size="icon-sm"
                className="h-6 w-6"
                label={t('chat.sidebar.addChannel')}
                icon={<Plus className="h-3.5 w-3.5" />}
              />
            </MenuTrigger>
            <MenuContent align="end">
              <MenuItem icon={<Compass className="h-4 w-4" />} onSelect={() => setDialog('browse')}>
                {t('chat.sidebar.browse')}
              </MenuItem>
              {canCreate ? (
                <MenuItem icon={<Plus className="h-4 w-4" />} onSelect={() => setDialog('create')}>
                  {t('chat.sidebar.create')}
                </MenuItem>
              ) : null}
              {hasUnread ? (
                <>
                  <MenuSeparator />
                  <MenuItem
                    icon={<CheckCheck className="h-4 w-4" />}
                    onSelect={() => void markAllRead()}
                  >
                    {t('chat.sidebar.markAllRead')}
                  </MenuItem>
                </>
              ) : null}
            </MenuContent>
          </Menu>
        </SectionHeading>
        {named.length === 0 && !channels.isLoading ? (
          <p className="px-2 text-xs text-fg-subtle">{t('chat.sidebar.empty')}</p>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {named.map((c) => (
              <ChannelLink key={c.id} channel={c} myUserId={myUserId} active={c.id === activeId} />
            ))}
          </ul>
        )}
      </div>
      <div role="group" aria-labelledby={dmHeading} className="flex flex-col gap-0.5">
        <SectionHeading id={dmHeading} title={t('chat.directMessages')}>
          {canDm ? (
            <IconButton
              size="icon-sm"
              className="h-6 w-6"
              label={t('chat.sidebar.newMessage')}
              onClick={() => setDialog('dm')}
              icon={<SquarePen className="h-3.5 w-3.5" />}
            />
          ) : null}
        </SectionHeading>
        <ul className="flex flex-col gap-0.5">
          {directs.map((c) => (
            <ChannelLink key={c.id} channel={c} myUserId={myUserId} active={c.id === activeId} />
          ))}
        </ul>
      </div>
      <ChannelBrowserDialog
        open={dialog === 'browse'}
        onOpenChange={(o) => setDialog(o ? 'browse' : null)}
        onCreate={canCreate ? () => setDialog('create') : undefined}
      />
      {canCreate ? (
        <CreateChannelDialog
          open={dialog === 'create'}
          onOpenChange={(o) => setDialog(o ? 'create' : null)}
        />
      ) : null}
      {canDm ? (
        <NewDirectMessageDialog
          open={dialog === 'dm'}
          onOpenChange={(o) => setDialog(o ? 'dm' : null)}
        />
      ) : null}
    </>
  );
}
